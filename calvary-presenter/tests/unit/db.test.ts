import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../../src/main/db/client';
import { DisplayConfigRepository } from '../../src/main/db/repositories/displayConfigs';
import { LibraryRepository } from '../../src/main/db/repositories/library';
import { SETTING_KEYS, SettingsRepository } from '../../src/main/db/repositories/settings';
import { seedSampleLibrary } from '../../src/main/db/seed';
import { services, slides } from '../../src/main/db/schema';
import { LogoSettingsSchema } from '../../src/shared/schemas';
import { MIGRATIONS, memoryDb, silentLogger } from './helpers';

describe('database', () => {
  it('applies migrations and seeds a sample library once', () => {
    const { db, close } = memoryDb();
    expect(seedSampleLibrary(db, silentLogger)).toBe(true);
    expect(seedSampleLibrary(db, silentLogger)).toBe(false);
    const library = new LibraryRepository(db);
    const list = library.listServices();
    expect(list.map((s) => s.name)).toContain('Sunday Morning Worship');
    close();
  });

  it('does not reseed after the user deletes every service', () => {
    const { db, close } = memoryDb();
    seedSampleLibrary(db, silentLogger);
    db.delete(services).run();
    expect(seedSampleLibrary(db, silentLogger)).toBe(false);
    expect(new LibraryRepository(db).countServices()).toBe(0);
    close();
  });

  it('flattens a service into a deck in running order, including song slides', () => {
    const { db, close } = memoryDb();
    seedSampleLibrary(db, silentLogger);
    const library = new LibraryRepository(db);
    const sunday = library.listServices().find((s) => s.name === 'Sunday Morning Worship')!;
    const deck = library.getDeck(sunday.id);
    expect(deck.items[0]!.title).toBe('Welcome');
    const grace = deck.items.find((i) => i.title === 'Amazing Grace')!;
    expect(grace.slideCount).toBe(4);
    expect(deck.slides[grace.firstSlideIndex]!.label).toBe('Verse 1');
    expect(deck.slides.length).toBe(deck.items.reduce((n, i) => n + i.slideCount, 0));
    close();
  });

  it('enforces that a slide has exactly one owner', () => {
    const { db, close } = memoryDb();
    expect(() =>
      db.insert(slides).values({ id: 'x', position: 0, title: 'Orphan' }).run(),
    ).toThrow(/CHECK constraint/);
    close();
  });

  it('round-trips settings and falls back on invalid stored values', () => {
    const { db, sqlite, close } = memoryDb();
    const settings = new SettingsRepository(db, silentLogger);
    const fallback = { churchName: 'Calvary', tagline: '', backgroundColor: '#000000' };
    expect(settings.get(SETTING_KEYS.logo, LogoSettingsSchema, fallback)).toEqual(fallback);
    const saved = settings.set(SETTING_KEYS.logo, LogoSettingsSchema, {
      churchName: 'Calvary Chapel',
      tagline: 'Welcome home',
      backgroundColor: '#112233',
    });
    expect(settings.get(SETTING_KEYS.logo, LogoSettingsSchema, fallback)).toEqual(saved);
    sqlite.prepare("update app_settings set value = '{bad' where key = ?").run(SETTING_KEYS.logo);
    expect(settings.get(SETTING_KEYS.logo, LogoSettingsSchema, fallback)).toEqual(fallback);
    // The invalid value is kept for inspection, not deleted.
    expect(sqlite.prepare('select value from app_settings where key = ?').get(SETTING_KEYS.logo)).toEqual({ value: '{bad' });
    close();
  });

  it('persists display configuration per role', () => {
    const { db, close } = memoryDb();
    const repo = new DisplayConfigRepository(db, silentLogger);
    const all = repo.getAll();
    expect(all.livestream.fullscreen).toBe(false);
    expect(all.stage.options.followBlack).toBe(false);
    repo.save({ ...all.audience, enabled: true, displayId: 42, displayFingerprint: 'Projector|1920x1080', displayLabel: 'Projector' });
    expect(repo.getAll().audience).toMatchObject({ enabled: true, displayId: 42, displayLabel: 'Projector' });
    close();
  });

  it('survives reopening a database file and backs up before pending migrations', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calvary-db-'));
    const file = path.join(dir, 'test.db');
    const first = openDatabase({ filePath: file, migrationsFolder: MIGRATIONS, logger: silentLogger });
    seedSampleLibrary(first.db, silentLogger);
    first.close();

    const second = openDatabase({ filePath: file, migrationsFolder: MIGRATIONS, logger: silentLogger });
    expect(second.backupPath).toBeNull();
    expect(new LibraryRepository(second.db).countServices()).toBe(2);
    // Simulate an older database that is missing the latest migration record.
    second.sqlite.prepare('delete from __drizzle_migrations').run();
    second.close();

    // Re-running the initial migration on existing tables fails, but only after
    // a backup was written. The original file is untouched.
    expect(() => openDatabase({ filePath: file, migrationsFolder: MIGRATIONS, logger: silentLogger })).toThrow();
    const backups = fs.readdirSync(dir).filter((f) => f.includes('before-migration'));
    expect(backups.length).toBe(1);
    const raw = new Database(path.join(dir, backups[0]!), { readonly: true });
    expect(raw.prepare('select count(*) as n from services').get()).toEqual({ n: 2 });
    raw.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('service ordering', () => {
  it('lists the next upcoming service first, then past services, then unscheduled', () => {
    const { db, close } = memoryDb();
    const now = Date.UTC(2026, 11, 17, 12);
    const day = 86_400_000;
    db.insert(services)
      .values([
        { id: 'past-old', name: 'Old', scheduledAt: now - 14 * day },
        { id: 'past-recent', name: 'Last Sunday', scheduledAt: now - 4 * day },
        { id: 'later', name: 'Next Wednesday', scheduledAt: now + 6 * day },
        { id: 'soon', name: 'This Sunday', scheduledAt: now + 3 * day },
        { id: 'none', name: 'Template', scheduledAt: null },
      ])
      .run();
    const ids = new LibraryRepository(db).listServices(now).map((s) => s.id);
    expect(ids).toEqual(['soon', 'later', 'past-recent', 'past-old', 'none']);
    close();
  });
});
