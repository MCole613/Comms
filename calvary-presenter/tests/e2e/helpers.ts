import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';

const ROOT = path.resolve(import.meta.dirname, '../..');

/** The packaged end-to-end build produced by `npm run package:e2e`. */
export function packagedExecutable(): string {
  const dir = path.join(ROOT, 'out-e2e', `Calvary Presenter-${process.platform}-${process.arch}`);
  const exe =
    process.platform === 'darwin'
      ? path.join(dir, 'Calvary Presenter.app', 'Contents', 'MacOS', 'Calvary Presenter')
      : process.platform === 'win32'
        ? path.join(dir, 'calvary-presenter.exe')
        : path.join(dir, 'calvary-presenter');
  if (!fs.existsSync(exe)) throw new Error(`Packaged app not found at ${exe}. Run "npm run package:e2e" first.`);
  return exe;
}

export interface SimDisplay {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  primary?: boolean;
}

/** Laptop + projector + stage TV, side by side (Xvfb screen must be ≥ 5760×1080). */
export const THREE_DISPLAYS: SimDisplay[] = [
  { id: 1, label: 'Built-in Retina Display', bounds: { x: 0, y: 0, width: 1920, height: 1080 }, primary: true },
  { id: 2, label: 'Sanctuary Projector', bounds: { x: 1920, y: 0, width: 1920, height: 1080 } },
  { id: 3, label: 'Stage Confidence TV', bounds: { x: 3840, y: 0, width: 1920, height: 1080 } },
];

export function tempUserData(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'calvary-e2e-'));
}

export async function launch(userDataDir: string, displays: SimDisplay[] = THREE_DISPLAYS) {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && k !== 'NODE_OPTIONS') env[k] = v;
  const app = await electron.launch({
    executablePath: packagedExecutable(),
    args: process.platform === 'linux' ? ['--no-sandbox'] : [],
    env: {
      ...env,
      CALVARY_E2E: '1',
      CALVARY_USER_DATA_DIR: userDataDir,
      CALVARY_SIMULATED_DISPLAYS: JSON.stringify(displays),
    },
  });
  const operator = await windowFor(app, 'operator');
  await operator.getByTestId('operator').waitFor();
  return { app, operator };
}

/** Finds (waiting if needed) the renderer page for a window role. */
export async function windowFor(app: ElectronApplication, role: string, timeout = 15_000): Promise<Page> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const page = app.windows().find((w) => !w.isClosed() && new URL(w.url()).searchParams.get('role') === role);
    if (page) return page;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No ${role} window appeared`);
}

export function hasWindow(app: ElectronApplication, role: string): boolean {
  return app.windows().some((w) => !w.isClosed() && new URL(w.url()).searchParams.get('role') === role);
}

/** Native bounds of every visible output window, read from the main process. */
export async function windowBounds(app: ElectronApplication) {
  return app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .filter((w) => !w.isDestroyed())
      .map((w) => ({ url: w.webContents.getURL(), bounds: w.getBounds() }))
      // A window created a moment ago may not have loaded its URL yet.
      .map((w) => ({ role: /[?&]role=([a-z]+)/.exec(w.url)?.[1] ?? 'loading', bounds: w.bounds })),
  );
}

type TestHooks = {
  setSimulatedDisplays(list: SimDisplay[]): void;
  state(): { revision: number; currentIndex: number; mode: string; current: { title: string } | null };
  outputs(): Array<{ config: { role: string; enabled: boolean }; status: { state: string; displayId: number | null; message: string | null } }>;
};

export async function hooks<T>(app: ElectronApplication, fn: (h: TestHooks, arg: unknown) => T, arg?: unknown): Promise<T> {
  return app.evaluate(
    (_electron, [source, a]) => {
      const h = (globalThis as unknown as { __calvaryTest: TestHooks }).__calvaryTest;
      // eslint-disable-next-line no-new-func
      return new Function('h', 'a', `return (${source})(h, a)`)(h, a);
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Picks a display for an output using the operator UI. */
export async function assignDisplay(operator: Page, role: string, displayId: number) {
  await operator.getByTestId(`display-select-${role}`).click();
  await operator.getByTestId(`display-option-${displayId}`).click();
}
