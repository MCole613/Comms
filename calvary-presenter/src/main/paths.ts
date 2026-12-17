import path from 'node:path';
import { app } from 'electron';

/** Locations of bundled resources in development and in a packaged app. */
export function migrationsFolder(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'drizzle')
    : path.join(app.getAppPath(), 'drizzle');
}

export function sqlitePrebuildsFolder(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'prebuilds')
    : path.join(app.getAppPath(), 'node_modules', 'better-sqlite3', 'prebuilds');
}

export function databaseFile(): string {
  return path.join(app.getPath('userData'), 'calvary-presenter.db');
}

/** Bundled preload scripts sit next to index.cjs in .vite/build. */
export function preloadPath(name: 'operator' | 'output'): string {
  return path.join(__dirname, `${name}.cjs`);
}

export function rendererIndexFile(): string {
  return path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`);
}
