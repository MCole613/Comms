import { EventEmitter } from 'node:events';
import { app, BrowserWindow, type WebContents } from 'electron';
import { commandForKey } from '@shared/keymap';
import { planPlacement, placementChanged, type PlacementPlan } from '@shared/placement';
import { OutputConfigPatchSchema, type OutputConfigPatch, type PresentationCommand } from '@shared/schemas';
import {
  OUTPUT_ROLES,
  OUTPUT_ROLE_LABELS,
  type DisplayInfo,
  type OutputConfig,
  type OutputRole,
  type OutputStatus,
  type OutputView,
  type PresentationSnapshot,
  type Rect,
} from '@shared/types';
import { IPC } from '@shared/ipc';
import type { Logger } from '../db/client';
import type { DisplayConfigRepository } from '../db/repositories/displayConfigs';
import type { DisplayManager } from '../displays/DisplayManager';

export interface OutputWindowManagerDeps {
  displays: DisplayManager;
  configs: DisplayConfigRepository;
  logger: Logger;
  preloadPath: string;
  /** Loads the renderer bundle with the given query string. */
  loadRenderer(win: BrowserWindow, query: Record<string, string>): Promise<void>;
  getOperatorDisplayId(): number | null;
  onKeyCommand(command: PresentationCommand): void;
  /**
   * Use the OS full-screen mechanism. Disabled with simulated displays, where
   * the "displays" are regions of one real screen.
   */
  useOsFullscreen: boolean;
}

interface ManagedWindow {
  win: BrowserWindow;
  displayId: number;
  fullscreen: boolean;
  bounds: Rect;
  closingInternally: boolean;
}

const CRASH_WINDOW_MS = 60_000;
const MAX_CRASHES = 3;

/**
 * Owns the audience, stage and livestream windows. `reconcile()` compares each
 * role's saved configuration with the connected displays and opens, moves or
 * closes windows to match. It is called on every configuration change and
 * every display change, and is safe to call repeatedly.
 */
export class OutputWindowManager extends EventEmitter<{ changed: [OutputView[]] }> {
  private configs: Record<OutputRole, OutputConfig>;
  private windows = new Map<OutputRole, ManagedWindow>();
  private status = new Map<OutputRole, OutputStatus>();
  private crashes = new Map<OutputRole, number[]>();
  private boundsSaveTimers = new Map<OutputRole, NodeJS.Timeout>();
  private identifyWindows: BrowserWindow[] = [];
  private shuttingDown = false;

  constructor(private readonly deps: OutputWindowManagerDeps) {
    super();
    this.configs = deps.configs.getAll();
    for (const role of OUTPUT_ROLES) this.status.set(role, this.idleStatus(role));
  }

  views(): OutputView[] {
    return OUTPUT_ROLES.map((role) => ({
      config: this.configs[role],
      status: this.status.get(role) ?? this.idleStatus(role),
    }));
  }

  config(role: OutputRole): OutputConfig {
    return this.configs[role];
  }

  roleForWebContents(contents: WebContents): OutputRole | null {
    for (const [role, managed] of this.windows) {
      if (!managed.win.isDestroyed() && managed.win.webContents.id === contents.id) return role;
    }
    return null;
  }

  openCount(): number {
    return [...this.windows.values()].filter((m) => !m.win.isDestroyed()).length;
  }

  update(role: OutputRole, rawPatch: OutputConfigPatch): OutputView[] {
    const patch = OutputConfigPatchSchema.parse(rawPatch);
    const current = this.configs[role];
    const next: OutputConfig = {
      ...current,
      ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
      ...(patch.fullscreen !== undefined ? { fullscreen: patch.fullscreen } : {}),
      options: { ...current.options, ...patch.options },
    };
    if (patch.displayId !== undefined) {
      if (patch.displayId === null) {
        next.displayId = null;
        next.displayFingerprint = null;
        next.displayLabel = null;
      } else {
        const display = this.deps.displays.list().find((d) => d.id === patch.displayId);
        if (!display) throw new Error('That display is no longer connected');
        next.displayId = display.id;
        next.displayFingerprint = display.fingerprint;
        next.displayLabel = display.label;
        if (display.id !== current.displayId) next.windowBounds = null;
      }
    }
    this.configs[role] = next;
    this.deps.configs.save(next);
    this.deps.logger.info(`Output ${role} updated`, JSON.stringify(patch));

    const managed = this.windows.get(role);
    if (managed && !managed.win.isDestroyed() && patch.options) {
      managed.win.webContents.send(IPC.outputConfig, next);
    }
    if (patch.enabled) this.crashes.delete(role);
    this.reconcile(role);
    return this.views();
  }

  reconcileAll(): void {
    for (const role of OUTPUT_ROLES) this.reconcile(role);
  }

  reconcile(role: OutputRole): void {
    if (this.shuttingDown) return;
    const config = this.configs[role];
    let plan: PlacementPlan;
    try {
      plan = planPlacement(this.deps.displays.list(), config, this.deps.getOperatorDisplayId());
    } catch (error) {
      this.deps.logger.error(`Placement failed for ${role}`, error);
      this.setStatus(role, { state: 'error', message: 'Could not place this output' });
      return;
    }

    const managed = this.windows.get(role);
    const live = managed && !managed.win.isDestroyed() ? managed : null;

    if (plan.kind !== 'place') {
      if (live) this.destroyWindow(role, live);
      this.setStatus(role, {
        state: plan.kind === 'disabled' ? 'disabled' : 'waiting',
        displayId: null,
        bounds: null,
        fullscreen: false,
        message: plan.kind === 'waiting' ? plan.reason : null,
      });
      return;
    }

    if (live && !placementChanged(live, plan)) {
      this.setStatus(role, {
        state: 'open',
        displayId: plan.display.id,
        fullscreen: plan.fullscreen,
        bounds: live.win.getBounds(),
        message: plan.warning,
      });
      return;
    }
    if (live) this.destroyWindow(role, live);
    this.createWindow(role, plan);
  }

  broadcastState(state: PresentationSnapshot): void {
    for (const managed of this.windows.values()) {
      if (!managed.win.isDestroyed()) managed.win.webContents.send(IPC.presentationState, state);
    }
  }

  /** Shows a large number on each display for three seconds. */
  identify(): void {
    for (const w of this.identifyWindows) if (!w.isDestroyed()) w.destroy();
    this.identifyWindows = [];
    for (const display of this.deps.displays.list()) {
      const width = 420;
      const height = 260;
      const win = new BrowserWindow({
        x: Math.round(display.bounds.x + (display.bounds.width - width) / 2),
        y: Math.round(display.bounds.y + (display.bounds.height - height) / 2),
        width,
        height,
        frame: false,
        resizable: false,
        movable: false,
        focusable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        show: false,
        backgroundColor: '#0b0f17',
        webPreferences: this.webPreferences(),
      });
      win.setAlwaysOnTop(true, 'screen-saver');
      win.once('ready-to-show', () => win.showInactive());
      void this.deps
        .loadRenderer(win, { role: 'identify', number: String(display.number), label: display.label })
        .catch((error) => this.deps.logger.warn('Identify window failed to load', error));
      setTimeout(() => {
        if (!win.isDestroyed()) win.destroy();
      }, 3000);
      this.identifyWindows.push(win);
    }
  }

  shutdown(): void {
    this.shuttingDown = true;
    for (const timer of this.boundsSaveTimers.values()) clearTimeout(timer);
    for (const w of this.identifyWindows) if (!w.isDestroyed()) w.destroy();
    for (const [role, managed] of this.windows) this.destroyWindow(role, managed);
  }

  // ---------------------------------------------------------------------------

  private webPreferences(): Electron.WebPreferences {
    return {
      preload: this.deps.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Outputs keep rendering when covered or captured by OBS.
      backgroundThrottling: false,
      spellcheck: false,
      devTools: !app.isPackaged,
    };
  }

  private createWindow(role: OutputRole, plan: Extract<PlacementPlan, { kind: 'place' }>): void {
    const { bounds, fullscreen, display } = plan;
    const label = OUTPUT_ROLE_LABELS[role];
    const win = new BrowserWindow({
      ...bounds,
      title: `${label} Output — Calvary Presenter`,
      show: false,
      frame: !fullscreen,
      resizable: !fullscreen,
      movable: !fullscreen,
      minimizable: !fullscreen,
      fullscreenable: fullscreen,
      enableLargerThanScreen: true,
      autoHideMenuBar: true,
      backgroundColor: '#000000',
      webPreferences: this.webPreferences(),
    });
    win.setMenuBarVisibility(false);

    const managed: ManagedWindow = {
      win,
      displayId: display.id,
      fullscreen,
      bounds,
      closingInternally: false,
    };
    this.windows.set(role, managed);

    win.once('ready-to-show', () => {
      if (win.isDestroyed()) return;
      if (fullscreen) {
        win.setBounds(bounds);
        if (this.deps.useOsFullscreen) {
          // macOS: "simple" full screen avoids Spaces animations and covers
          // the menu bar on that display. Elsewhere: regular full screen.
          if (process.platform === 'darwin') win.setSimpleFullScreen(true);
          else win.setFullScreen(true);
        }
      }
      win.showInactive();
    });

    win.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      const command = commandForKey(input.key, input);
      if (command) {
        event.preventDefault();
        this.deps.onKeyCommand(command);
      }
    });

    win.on('close', () => {
      if (!managed.closingInternally && !this.shuttingDown) {
        // The user closed the window (for example Cmd+W): treat it as turning the output off.
        this.deps.logger.info(`Output ${role} closed by user`);
        this.configs[role] = { ...this.configs[role], enabled: false };
        this.deps.configs.save(this.configs[role]);
      }
    });
    win.on('closed', () => {
      if (this.windows.get(role) === managed) this.windows.delete(role);
      if (!managed.closingInternally && !this.shuttingDown) this.reconcile(role);
    });

    if (!fullscreen) {
      const saveBounds = () => this.scheduleBoundsSave(role, managed);
      win.on('moved', saveBounds);
      win.on('resized', saveBounds);
    }

    win.webContents.on('render-process-gone', (_event, details) => {
      this.deps.logger.error(`Output ${role} renderer exited: ${details.reason}`);
      this.handleCrash(role, managed);
    });
    win.on('unresponsive', () => this.deps.logger.warn(`Output ${role} is not responding`));
    win.on('responsive', () => this.deps.logger.info(`Output ${role} is responding again`));

    this.deps
      .loadRenderer(win, { role })
      .catch((error) => {
        this.deps.logger.error(`Output ${role} failed to load`, error);
        this.setStatus(role, { state: 'error', message: 'The output view failed to load' });
      });

    this.deps.logger.info(
      `Opened ${role} output on display ${display.id} ("${display.label}") ` +
        `${fullscreen ? 'full screen' : 'windowed'} at ${JSON.stringify(bounds)}`,
    );
    this.setStatus(role, {
      state: 'open',
      displayId: display.id,
      fullscreen,
      bounds,
      message: plan.warning,
    });
  }

  private destroyWindow(role: OutputRole, managed: ManagedWindow): void {
    managed.closingInternally = true;
    const timer = this.boundsSaveTimers.get(role);
    if (timer) clearTimeout(timer);
    if (!managed.win.isDestroyed()) {
      if (managed.fullscreen && process.platform === 'darwin' && this.deps.useOsFullscreen) {
        try {
          managed.win.setSimpleFullScreen(false);
        } catch {
          /* window may already be going away */
        }
      }
      managed.win.destroy();
    }
    if (this.windows.get(role) === managed) this.windows.delete(role);
  }

  private scheduleBoundsSave(role: OutputRole, managed: ManagedWindow): void {
    const existing = this.boundsSaveTimers.get(role);
    if (existing) clearTimeout(existing);
    this.boundsSaveTimers.set(
      role,
      setTimeout(() => {
        if (managed.win.isDestroyed()) return;
        const bounds = managed.win.getBounds();
        managed.bounds = bounds;
        this.configs[role] = { ...this.configs[role], windowBounds: bounds };
        try {
          this.deps.configs.save(this.configs[role]);
        } catch (error) {
          this.deps.logger.error(`Failed to save ${role} window position`, error);
        }
        this.setStatus(role, { bounds });
      }, 500),
    );
  }

  private handleCrash(role: OutputRole, managed: ManagedWindow): void {
    const now = Date.now();
    const recent = (this.crashes.get(role) ?? []).filter((t) => now - t < CRASH_WINDOW_MS);
    recent.push(now);
    this.crashes.set(role, recent);
    this.destroyWindow(role, managed);
    if (recent.length > MAX_CRASHES) {
      this.setStatus(role, {
        state: 'error',
        message: 'This output stopped repeatedly. Turn it off and on to try again.',
      });
      return;
    }
    setTimeout(() => this.reconcile(role), 1000);
  }

  private idleStatus(role: OutputRole): OutputStatus {
    return { role, state: 'disabled', displayId: null, fullscreen: false, bounds: null, message: null };
  }

  private setStatus(role: OutputRole, patch: Partial<OutputStatus>): void {
    const previous = this.status.get(role) ?? this.idleStatus(role);
    const next = { ...previous, ...patch, role };
    this.status.set(role, next);
    if (JSON.stringify(previous) !== JSON.stringify(next)) this.emit('changed', this.views());
  }
}
