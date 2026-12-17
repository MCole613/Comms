import path from 'node:path';
import { openDatabase } from '../../src/main/db/client';

export const silentLogger = { info() {}, warn() {}, error() {} };
export const MIGRATIONS = path.resolve(import.meta.dirname, '../../drizzle');

export function memoryDb() {
  return openDatabase({ filePath: ':memory:', migrationsFolder: MIGRATIONS, logger: silentLogger });
}
