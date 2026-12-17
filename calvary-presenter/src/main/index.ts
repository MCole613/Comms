import path from 'node:path';
import { app, BrowserWindow, dialog, session } from 'electron';
import { IPC } from '@shared/ipc';
import { displayMatching } from '@shared/placement';
import { RectSchema, type PresentationCommand } from '@shared/schemas';
import type { AppInfo, Rect } from '@shared/types';
import { openDatabase, prebuiltBindingPath, type OpenedDatabase } from './db/client';
import { DisplayConfigRepository } from './db/repositories/displayConfigs';
import { LibraryRepository } from './db/repositories/library';
import { SETTING_KEYS, SettingsRepository } from './db/repositories/settings';
import { seedSampleLibrary } from './db/seed';
import {
  DisplayManager,
  ElectronDisplaySource,
  SimulatedDisplaySource,
  type DisplaySource,
} from './displays/DisplayManager';
import { registerIpc } from './ipc/registerIpc';
import { initLogging, logFilePath } from './logging';
import { buildMenu } from './menu';
import { OutputWindowManager } from './outputs/OutputWindowManager';
import { databaseFile, migrationsFolder, preloadPath, rendererIndexFile, sqlitePrebuildsFolder } from './paths';
import { PresentationEngine } from './presentation/PresentationEngine';

// Test and development overrides. Both are inert unless the variable is set.
if (process.env.CALVARY_USER_DATA_DIR) app.setPath('userData', process.env.CALVARY_USER_DATA_DIR);
const TEST_MODE = process.env.CALVARY_E2E === '1';

const log = initLogging();

interface Runtime {
  database: OpenedDatabase;
  settings: SettingsRepository;
  engine: PresentationEngine;
  displays: DisplayManager;
  outputs: OutputWindowManager;
  disposeIpc: () => void;
}

let runtime: Runtime | null = null;
let operatorWindow: BrowserWindow | null = null;
let quitting = false;

async function loadRenderer(win: BrowserWindow, query: Record<string, string>): Promise<void> {
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    const url = new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    await win.loadURL(url.toString());
  } else {
    await win.loadFile(rendererIndexFile(), { query });
  }
}

function isAppUrl(url: string): boolean {
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) return url.startsWith(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  return url.startsWith('file://');
}

/** Locks down every web contents the app creates. */
function hardenSecurity(): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event, url) => {
      if (!isAppUrl(url)) {
        event.preventDefault();
        log.warn(`Blocked navigation to ${url}`);
      }
    });
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  // Local-first: no spell-check dictionary downloads or other background fetches.
  session.defaultSession.setSpellCheckerEnabled(false);
}

function operatorDisplayId(): number | null {
  if (!runtime || !operatorWindow || operatorWindow.isDestroyed()) return null;
  return displayMatching(runtime.displays.list(), operatorWindow.getBounds())?.id ?? null;
}

function initialOperatorBounds(rt: Runtime): Rect {
  const displays = rt.displays.list();
  const saved = rt.settings.get(SETTING_KEYS.operatorWindowBounds, RectSchema.nullable(), null);
  // Reuse the saved position only if its title bar is still on a connected display.
  const titleBarVisible = (d: { bounds: Rect }) => {
    const px = saved ? saved.x + 100 : NaN;
    const py = saved ? saved.y + 20 : NaN;
    return px >= d.bounds.x && px < d.bounds.x + d.bounds.width && py >= d.bounds.y && py < d.bounds.y + d.bounds.height;
  };
  if (saved && displays.some(titleBarVisible)) return saved;
  const primary = displays.find((d) => d.isPrimary) ?? displays[0];
  const area = primary?.workArea ?? { x: 0, y: 0, width: 1440, height: 900 };
  const width = Math.min(1440, area.width);
  const height = Math.min(900, area.height);
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    width,
    height,
  };
}

function createOperatorWindow(rt: Runtime): BrowserWindow {
  const win = new BrowserWindow({
    ...initialOperatorBounds(rt),
    minWidth: 1100,
    minHeight: 680,
    title: 'Calvary Presenter',
    show: false,
    backgroundColor: '#0a0d12',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: preloadPath('operator'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });

  win.once('ready-to-show', () => {
    win.show();
    // Outputs are placed once we know which display holds the console.
    rt.outputs.reconcileAll();
  });

  win.on('close', (event) => {
    if (!quitting && !TEST_MODE && rt.outputs.openCount() > 0) {
      const choice = dialog.showMessageBoxSync(win, {
        type: 'warning',
        buttons: ['Quit', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        message: 'Outputs are still showing',
        detail: 'Quitting turns off the audience, stage and livestream outputs.',
      });
      if (choice === 1) {
        event.preventDefault();
        return;
      }
    }
    quitting = true;
    try {
      rt.settings.set(SETTING_KEYS.operatorWindowBounds, RectSchema.nullable(), win.getNormalBounds());
    } catch (error) {
      log.warn('Could not save operator window position', error);
    }
    // Close outputs as part of quitting, so their saved "on" state is kept for
    // the next launch (a window the user closes by hand turns its output off).
    rt.outputs.shutdown();
  });
  win.on('closed', () => {
    operatorWindow = null;
    app.quit();
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    log.error(`Operator renderer exited: ${details.reason}. Reloading.`);
    if (!win.isDestroyed()) void loadRenderer(win, { role: 'operator' });
  });

  void loadRenderer(win, { role: 'operator' }).catch((error) =>
    log.error('Operator console failed to load', error),
  );
  return win;
}

function createDisplaySource(): DisplaySource {
  const simulated = process.env.CALVARY_SIMULATED_DISPLAYS;
  if (simulated) {
    log.warn('Using SIMULATED displays from CALVARY_SIMULATED_DISPLAYS');
    return SimulatedDisplaySource.fromEnv(simulated);
  }
  return new ElectronDisplaySource();
}

function startup(): void {
  const databasePath = databaseFile();
  let database: OpenedDatabase;
  try {
    database = openDatabase({
      filePath: databasePath,
      migrationsFolder: migrationsFolder(),
      nativeBindingPath: prebuiltBindingPath(sqlitePrebuildsFolder()),
      logger: log,
    });
    seedSampleLibrary(database.db, log);
  } catch (error) {
    log.error('Database startup failed', error);
    dialog.showErrorBox(
      'Calvary Presenter could not open its library',
      `${error instanceof Error ? error.message : String(error)}\n\nYour data has not been changed. ` +
        `Library file: ${databasePath}\nLog: ${logFilePath()}`,
    );
    app.exit(1);
    return;
  }

  const settings = new SettingsRepository(database.db, log);
  const library = new LibraryRepository(database.db);
  const engine = new PresentationEngine(library, settings, log);
  engine.restore();

  const displays = new DisplayManager(createDisplaySource(), log);
  displays.start();

  const execute = (command: PresentationCommand) => {
    try {
      engine.execute(command);
    } catch (error) {
      log.error('Presentation command failed', error);
    }
  };

  const outputs = new OutputWindowManager({
    displays,
    configs: new DisplayConfigRepository(database.db, log),
    logger: log,
    preloadPath: preloadPath('output'),
    loadRenderer,
    getOperatorDisplayId: operatorDisplayId,
    onKeyCommand: execute,
    useOsFullscreen: displays.source.name === 'system',
  });

  const appInfo = (): AppInfo => ({
    version: app.getVersion(),
    platform: `${process.platform}-${process.arch}`,
    databasePath,
    logPath: logFilePath(),
    testMode: TEST_MODE,
  });

  const disposeIpc = registerIpc({
    engine,
    library,
    displays,
    outputs,
    logger: log,
    isOperator: (contents) => !!operatorWindow && !operatorWindow.isDestroyed() && contents.id === operatorWindow.webContents.id,
    appInfo,
  });

  const rt: Runtime = { database, settings, engine, displays, outputs, disposeIpc };
  runtime = rt;

  const sendToOperator = (channel: string, payload: unknown) => {
    if (operatorWindow && !operatorWindow.isDestroyed()) operatorWindow.webContents.send(channel, payload);
  };

  const rebuildMenu = () =>
    buildMenu({
      execute,
      isOutputEnabled: (role) => outputs.config(role).enabled,
      setOutputEnabled: (role, enabled) => {
        try {
          outputs.update(role, { enabled });
        } catch (error) {
          log.error(`Could not toggle ${role} output`, error);
        }
      },
      showOperator: () => operatorWindow?.show(),
      identifyDisplays: () => outputs.identify(),
      logFolder: () => path.dirname(logFilePath()),
    });

  engine.on('state', (state) => {
    sendToOperator(IPC.presentationState, state);
    outputs.broadcastState(state);
  });
  let lastEnabled = '';
  outputs.on('changed', (views) => {
    sendToOperator(IPC.outputsChanged, views);
    const enabled = views.map((v) => v.config.enabled).join();
    if (enabled !== lastEnabled) {
      lastEnabled = enabled;
      rebuildMenu();
    }
  });
  displays.on('changed', (list) => {
    sendToOperator(IPC.displaysChanged, list);
    outputs.reconcileAll();
  });

  rebuildMenu();
  operatorWindow = createOperatorWindow(rt);

  if (TEST_MODE) installTestHooks(rt);
  log.info(`Calvary Presenter ${app.getVersion()} started (${process.platform}-${process.arch})`);
}

/** Main-process hooks for Playwright. Only installed when CALVARY_E2E=1. */
function installTestHooks(rt: Runtime): void {
  (globalThis as Record<string, unknown>).__calvaryTest = {
    setSimulatedDisplays: (list: unknown) => {
      if (!(rt.displays.source instanceof SimulatedDisplaySource)) throw new Error('Not simulated');
      rt.displays.source.set(list as never);
    },
    outputs: () => rt.outputs.views(),
    displays: () => rt.displays.list(),
    state: () => rt.engine.getSnapshot(),
    operatorDisplayId,
  };
}

function shutdown(): void {
  if (!runtime) return;
  const rt = runtime;
  runtime = null;
  rt.outputs.shutdown();
  rt.displays.stop();
  rt.disposeIpc();
  rt.database.close();
  log.info('Shut down cleanly');
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (operatorWindow) {
      if (operatorWindow.isMinimized()) operatorWindow.restore();
      operatorWindow.focus();
    }
  });

  app.on('before-quit', (event) => {
    if (operatorWindow && !operatorWindow.isDestroyed() && !quitting) {
      // Route Cmd+Q through the operator window's close confirmation.
      event.preventDefault();
      operatorWindow.close();
    }
  });
  app.on('will-quit', shutdown);
  app.on('window-all-closed', () => app.quit());

  app
    .whenReady()
    .then(() => {
      hardenSecurity();
      startup();
    })
    .catch((error) => {
      log.error('Startup failed', error);
      dialog.showErrorBox('Calvary Presenter failed to start', String(error));
      app.exit(1);
    });
}
