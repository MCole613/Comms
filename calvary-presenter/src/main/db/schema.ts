import { sql } from 'drizzle-orm';
import { check, index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Phase 1 schema. Ids are UUID strings so records can later be synced or
 * exported without collisions. Timestamps are Unix epoch milliseconds.
 * Changing this file requires `npm run db:generate` to produce a migration.
 */

const timestamps = {
  createdAt: integer('created_at').notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at').notNull().default(sql`(unixepoch() * 1000)`),
};

/** Key/value settings. Values are JSON validated by Zod when read. */
export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull().default(sql`(unixepoch() * 1000)`),
});

/** One row per output role. */
export const displayConfigurations = sqliteTable(
  'display_configurations',
  {
    role: text('role', { enum: ['audience', 'stage', 'livestream'] }).primaryKey(),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
    displayId: integer('display_id'),
    displayFingerprint: text('display_fingerprint'),
    displayLabel: text('display_label'),
    fullscreen: integer('fullscreen', { mode: 'boolean' }).notNull().default(true),
    /** JSON Rect for windowed mode, or null. */
    windowBounds: text('window_bounds'),
    /** JSON OutputOptions. */
    options: text('options').notNull(),
    updatedAt: integer('updated_at').notNull().default(sql`(unixepoch() * 1000)`),
  },
  (t) => [check('display_role_check', sql`${t.role} in ('audience', 'stage', 'livestream')`)],
);

export const mediaAssets = sqliteTable('media_assets', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['image', 'video', 'audio'] }).notNull(),
  /** Path inside the app's managed media library, never an arbitrary user path. */
  filePath: text('file_path').notNull(),
  originalName: text('original_name').notNull(),
  mimeType: text('mime_type').notNull(),
  byteSize: integer('byte_size').notNull(),
  sha256: text('sha256').notNull(),
  width: integer('width'),
  height: integer('height'),
  durationSeconds: real('duration_seconds'),
  ...timestamps,
});

export const presentationThemes = sqliteTable('presentation_themes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  backgroundColor: text('background_color').notNull().default('#101827'),
  backgroundMediaId: text('background_media_id').references(() => mediaAssets.id, {
    onDelete: 'set null',
  }),
  textColor: text('text_color').notNull().default('#ffffff'),
  fontFamily: text('font_family').notNull().default('Inter'),
  titleSize: integer('title_size').notNull().default(96),
  subtitleSize: integer('subtitle_size').notNull().default(48),
  textAlign: text('text_align', { enum: ['left', 'center', 'right'] }).notNull().default('center'),
  ...timestamps,
});

export const songs = sqliteTable('songs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  author: text('author'),
  copyright: text('copyright'),
  ccliNumber: text('ccli_number'),
  themeId: text('theme_id').references(() => presentationThemes.id, { onDelete: 'set null' }),
  ...timestamps,
});

export const services = sqliteTable('services', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  scheduledAt: integer('scheduled_at'),
  notes: text('notes'),
  ...timestamps,
});

export const serviceItems = sqliteTable(
  'service_items',
  {
    id: text('id').primaryKey(),
    serviceId: text('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    kind: text('kind', { enum: ['song', 'scripture', 'sermon', 'announcement', 'custom'] }).notNull(),
    title: text('title').notNull(),
    /** For kind = song: slides come from the song. */
    songId: text('song_id').references(() => songs.id, { onDelete: 'restrict' }),
    themeId: text('theme_id').references(() => presentationThemes.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [uniqueIndex('service_items_order').on(t.serviceId, t.position)],
);

/**
 * A slide belongs to exactly one owner: a song (reusable lyrics) or a single
 * service item (scripture, sermon points, announcements).
 */
export const slides = sqliteTable(
  'slides',
  {
    id: text('id').primaryKey(),
    songId: text('song_id').references(() => songs.id, { onDelete: 'cascade' }),
    serviceItemId: text('service_item_id').references(() => serviceItems.id, {
      onDelete: 'cascade',
    }),
    position: integer('position').notNull(),
    label: text('label'),
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    scriptureReference: text('scripture_reference'),
    backgroundColor: text('background_color').notNull().default('#101827'),
    backgroundMediaId: text('background_media_id').references(() => mediaAssets.id, {
      onDelete: 'set null',
    }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    check(
      'slides_single_owner',
      sql`(${t.songId} is not null and ${t.serviceItemId} is null) or (${t.songId} is null and ${t.serviceItemId} is not null)`,
    ),
    index('slides_song_order').on(t.songId, t.position),
    index('slides_item_order').on(t.serviceItemId, t.position),
  ],
);
