import { sql } from 'drizzle-orm';
import { DEFAULT_OUTPUT_OPTIONS, OutputOptionsSchema, RectSchema } from '@shared/schemas';
import { OUTPUT_ROLES, type OutputConfig, type OutputRole, type Rect } from '@shared/types';
import type { AppDatabase, Logger } from '../client';
import { displayConfigurations } from '../schema';

export function defaultOutputConfig(role: OutputRole): OutputConfig {
  return {
    role,
    enabled: false,
    displayId: null,
    displayFingerprint: null,
    displayLabel: null,
    // The livestream output is a capture window for OBS, not a projector.
    fullscreen: role !== 'livestream',
    windowBounds: null,
    options: { ...DEFAULT_OUTPUT_OPTIONS[role] },
  };
}

export class DisplayConfigRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly logger: Logger,
  ) {}

  /** Returns a config for every role, filling in defaults for roles never saved. */
  getAll(): Record<OutputRole, OutputConfig> {
    const rows = this.db.select().from(displayConfigurations).all();
    const result = {} as Record<OutputRole, OutputConfig>;
    for (const role of OUTPUT_ROLES) {
      const fallback = defaultOutputConfig(role);
      const row = rows.find((r) => r.role === role);
      if (!row) {
        result[role] = fallback;
        continue;
      }
      result[role] = {
        role,
        enabled: row.enabled,
        displayId: row.displayId,
        displayFingerprint: row.displayFingerprint,
        displayLabel: row.displayLabel,
        fullscreen: row.fullscreen,
        windowBounds: this.parseBounds(role, row.windowBounds),
        options: this.parseOptions(role, row.options),
      };
    }
    return result;
  }

  save(config: OutputConfig): void {
    const values = {
      role: config.role,
      enabled: config.enabled,
      displayId: config.displayId,
      displayFingerprint: config.displayFingerprint,
      displayLabel: config.displayLabel,
      fullscreen: config.fullscreen,
      windowBounds: config.windowBounds ? JSON.stringify(config.windowBounds) : null,
      options: JSON.stringify(OutputOptionsSchema.parse(config.options)),
    };
    this.db
      .insert(displayConfigurations)
      .values(values)
      .onConflictDoUpdate({
        target: displayConfigurations.role,
        set: { ...values, updatedAt: sql`(unixepoch() * 1000)` },
      })
      .run();
  }

  private parseBounds(role: OutputRole, json: string | null): Rect | null {
    if (!json) return null;
    try {
      const parsed = RectSchema.safeParse(JSON.parse(json));
      if (parsed.success) return parsed.data;
    } catch {
      /* fall through */
    }
    this.logger.warn(`Ignoring invalid saved window bounds for ${role} output`);
    return null;
  }

  private parseOptions(role: OutputRole, json: string) {
    try {
      // Merge onto defaults so options added in later versions get sensible values.
      const parsed = OutputOptionsSchema.partial().safeParse(JSON.parse(json));
      if (parsed.success) return { ...DEFAULT_OUTPUT_OPTIONS[role], ...parsed.data };
    } catch {
      /* fall through */
    }
    this.logger.warn(`Ignoring invalid saved options for ${role} output`);
    return { ...DEFAULT_OUTPUT_OPTIONS[role] };
  }
}
