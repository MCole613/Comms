import { eq, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { AppDatabase, Logger } from '../client';
import { appSettings } from '../schema';

export const SETTING_KEYS = {
  logo: 'presentation.logo',
  lastPosition: 'presentation.lastPosition',
  operatorWindowBounds: 'window.operatorBounds',
  sampleDataSeeded: 'library.sampleDataSeeded',
} as const;

/** Typed key/value settings. Invalid stored values fall back to defaults and are logged, never deleted. */
export class SettingsRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly logger: Logger,
  ) {}

  get<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
    const row = this.db.select().from(appSettings).where(eq(appSettings.key, key)).get();
    if (!row) return fallback;
    try {
      const parsed = schema.safeParse(JSON.parse(row.value));
      if (parsed.success) return parsed.data;
      this.logger.warn(`Setting "${key}" is invalid; using default`, parsed.error.message);
    } catch (error) {
      this.logger.warn(`Setting "${key}" is not valid JSON; using default`, error);
    }
    return fallback;
  }

  set<T>(key: string, schema: z.ZodType<T>, value: T): T {
    const parsed = schema.parse(value);
    const json = JSON.stringify(parsed);
    this.db
      .insert(appSettings)
      .values({ key, value: json })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: json, updatedAt: sql`(unixepoch() * 1000)` },
      })
      .run();
    return parsed;
  }
}
