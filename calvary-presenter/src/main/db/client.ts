import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from './schema';

export type AppDatabase = BetterSQLite3Database<typeof schema>;

export interface Logger {
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
}

export interface OpenDatabaseOptions {
  /** File path, or ':memory:' for tests. */
  filePath: string;
  migrationsFolder: string;
  /**
   * Absolute path to better-sqlite3's prebuilt `.node` binary. Required in the
   * bundled Electron app, where the package's own lookup relative to
   * `__dirname` no longer works. Omit under plain Node (unit tests).
   */
  nativeBindingPath?: string;
  logger: Logger;
}

export interface OpenedDatabase {
  sqlite: Database.Database;
  db: AppDatabase;
  backupPath: string | null;
  close(): void;
}

/** Loads a native addon without `require`, which bundlers rewrite. */
function loadAddon(bindingPath: string): object {
  const module = { exports: {} as object };
  process.dlopen(module, bindingPath);
  return module.exports;
}

/** Picks the prebuilt binary that matches this platform and CPU. */
export function prebuiltBindingPath(prebuildsDir: string): string {
  const file = path.join(prebuildsDir, `${process.platform}-${process.arch}.node`);
  if (!fs.existsSync(file)) {
    throw new Error(`No SQLite binary for ${process.platform}-${process.arch} in ${prebuildsDir}`);
  }
  return file;
}

interface JournalFile {
  entries: Array<{ tag: string }>;
}

function countPendingMigrations(sqlite: Database.Database, migrationsFolder: string): number {
  const journalPath = path.join(migrationsFolder, 'meta', '_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8')) as JournalFile;
  const table = sqlite
    .prepare(
      "select name from sqlite_master where type = 'table' and name = '__drizzle_migrations'",
    )
    .get();
  if (!table) return journal.entries.length;
  const row = sqlite.prepare('select count(*) as n from __drizzle_migrations').get() as { n: number };
  return Math.max(0, journal.entries.length - row.n);
}

function hasUserTables(sqlite: Database.Database): boolean {
  const row = sqlite
    .prepare(
      "select count(*) as n from sqlite_master where type = 'table' and name not like 'sqlite_%' and name <> '__drizzle_migrations'",
    )
    .get() as { n: number };
  return row.n > 0;
}

/**
 * Opens the database and applies pending migrations. If an existing database
 * is about to be migrated, a full copy is written next to it first, so a failed
 * or unwanted migration never costs the church its data.
 */
export function openDatabase(options: OpenDatabaseOptions): OpenedDatabase {
  const { filePath, migrationsFolder, logger } = options;
  const inMemory = filePath === ':memory:';
  if (!inMemory) fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const nativeBinding = options.nativeBindingPath ? loadAddon(options.nativeBindingPath) : undefined;
  // better-sqlite3 13 accepts an addon object here; @types still says string.
  const sqlite = new Database(
    filePath,
    nativeBinding ? ({ nativeBinding } as unknown as Database.Options) : {},
  );

  try {
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('busy_timeout = 5000');
    if (!inMemory) {
      sqlite.pragma('journal_mode = WAL');
      sqlite.pragma('synchronous = NORMAL');
      const check = sqlite.pragma('quick_check', { simple: true });
      if (check !== 'ok') {
        // Do not migrate or modify a damaged database; let the caller report it.
        throw new Error(`Database integrity check failed: ${String(check)}`);
      }
    }

    let backupPath: string | null = null;
    const pending = countPendingMigrations(sqlite, migrationsFolder);
    if (pending > 0 && !inMemory && hasUserTables(sqlite)) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      backupPath = `${filePath}.before-migration-${stamp}.bak`;
      sqlite.prepare('vacuum into ?').run(backupPath);
      logger.info(`Backed up database to ${backupPath} before ${pending} migration(s)`);
    }

    const db = drizzle(sqlite, { schema });
    if (pending > 0) {
      migrate(db, { migrationsFolder });
      logger.info(`Applied ${pending} database migration(s)`);
    }

    return {
      sqlite,
      db,
      backupPath,
      close: () => {
        if (sqlite.open) sqlite.close();
      },
    };
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
