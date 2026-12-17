import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { ServiceItemKind } from '@shared/types';
import type { AppDatabase, Logger } from './client';
import { SETTING_KEYS, SettingsRepository } from './repositories/settings';
import { LibraryRepository } from './repositories/library';
import { presentationThemes, serviceItems, services, slides, songs } from './schema';

/**
 * First-run sample library, written to the database (not held in code at
 * runtime). It runs once: if the church later deletes these services they are
 * not recreated. Lyrics and scripture are public domain (hymns before 1929,
 * King James Version).
 */

interface SeedSlide {
  label?: string;
  title: string;
  subtitle?: string;
  reference?: string;
  color?: string;
  notes?: string;
}

interface SeedSong {
  title: string;
  author: string;
  copyright: string;
  slides: SeedSlide[];
}

const NAVY = '#0f1c33';
const PLUM = '#2a1636';
const FOREST = '#0f2a24';
const SLATE = '#1c2330';
const EMBER = '#33190f';

const AMAZING_GRACE: SeedSong = {
  title: 'Amazing Grace',
  author: 'John Newton',
  copyright: 'Public domain',
  slides: [
    { label: 'Verse 1', title: 'Amazing grace! how sweet the sound,\nThat saved a wretch like me!\nI once was lost, but now am found,\nWas blind, but now I see.' },
    { label: 'Verse 2', title: '’Twas grace that taught my heart to fear,\nAnd grace my fears relieved;\nHow precious did that grace appear\nThe hour I first believed!' },
    { label: 'Verse 3', title: 'Through many dangers, toils, and snares,\nI have already come;\n’Tis grace hath brought me safe thus far,\nAnd grace will lead me home.' },
    { label: 'Verse 4', title: 'When we’ve been there ten thousand years,\nBright shining as the sun,\nWe’ve no less days to sing God’s praise\nThan when we’d first begun.' },
  ].map((s) => ({ ...s, color: NAVY })),
};

const HOLY_HOLY_HOLY: SeedSong = {
  title: 'Holy, Holy, Holy',
  author: 'Reginald Heber',
  copyright: 'Public domain',
  slides: [
    { label: 'Verse 1', title: 'Holy, holy, holy! Lord God Almighty!\nEarly in the morning our song shall rise to Thee;\nHoly, holy, holy, merciful and mighty!\nGod in three Persons, blessed Trinity!' },
    { label: 'Verse 2', title: 'Holy, holy, holy! All the saints adore Thee,\nCasting down their golden crowns around the glassy sea;\nCherubim and seraphim falling down before Thee,\nWhich wert, and art, and evermore shalt be.' },
    { label: 'Verse 4', title: 'Holy, holy, holy! Lord God Almighty!\nAll Thy works shall praise Thy name, in earth, and sky, and sea;\nHoly, holy, holy, merciful and mighty!\nGod in three Persons, blessed Trinity!' },
  ].map((s) => ({ ...s, color: PLUM })),
};

interface SeedItem {
  kind: ServiceItemKind;
  title: string;
  song?: SeedSong;
  slides?: SeedSlide[];
}

function nextSunday(from: Date, hour: number): number {
  const d = new Date(from);
  d.setHours(hour, 0, 0, 0);
  const days = (7 - d.getDay()) % 7 || 7;
  d.setDate(d.getDate() + days);
  return d.getTime();
}

function nextWednesday(from: Date, hour: number): number {
  const d = new Date(from);
  d.setHours(hour, 0, 0, 0);
  const days = (3 - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + days);
  return d.getTime();
}

function sundayService(): SeedItem[] {
  return [
    {
      kind: 'announcement',
      title: 'Welcome',
      slides: [
        {
          label: 'Welcome',
          title: 'Welcome to Calvary',
          subtitle: 'We’re glad you’re here. Worship begins in a few minutes.',
          color: SLATE,
          notes: 'Pre-service loop. Go to “Call to Worship” at 10:00.',
        },
      ],
    },
    {
      kind: 'scripture',
      title: 'Call to Worship',
      slides: [
        {
          label: 'Psalm 100',
          title: 'Make a joyful noise unto the LORD, all ye lands.\nServe the LORD with gladness:\ncome before his presence with singing.',
          reference: 'Psalm 100:1–2 (KJV)',
          color: FOREST,
        },
      ],
    },
    { kind: 'song', title: 'Holy, Holy, Holy', song: HOLY_HOLY_HOLY },
    { kind: 'song', title: 'Amazing Grace', song: AMAZING_GRACE },
    {
      kind: 'scripture',
      title: 'Scripture Reading',
      slides: [
        {
          label: 'Psalm 23:1–2',
          title: 'The LORD is my shepherd; I shall not want.\nHe maketh me to lie down in green pastures:\nhe leadeth me beside the still waters.',
          reference: 'Psalm 23:1–2 (KJV)',
          color: FOREST,
        },
        {
          label: 'Psalm 23:3–4',
          title: 'He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.\nYea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me.',
          reference: 'Psalm 23:3–4 (KJV)',
          color: FOREST,
        },
      ],
    },
    {
      kind: 'sermon',
      title: 'Sermon: The Shepherd Who Restores',
      slides: [
        {
          label: 'Title',
          title: 'The Shepherd Who Restores',
          subtitle: 'Psalm 23',
          color: SLATE,
          notes: 'Pastor introduces the series “Songs for the Valley”.',
        },
        {
          label: 'Point 1',
          title: 'He provides what we need',
          subtitle: 'Not everything we want — everything we need.',
          reference: 'Psalm 23:1',
          color: SLATE,
        },
        {
          label: 'Point 2',
          title: 'He leads us to rest',
          subtitle: 'Rest is not a reward for finishing. It is a gift for the journey.',
          reference: 'Psalm 23:2',
          color: SLATE,
        },
        {
          label: 'Point 3',
          title: 'He walks with us through the valley',
          subtitle: '“For thou art with me.”',
          reference: 'Psalm 23:4',
          color: SLATE,
        },
        {
          label: 'Key verse',
          title: 'I am the good shepherd:\nthe good shepherd giveth his life for the sheep.',
          reference: 'John 10:11 (KJV)',
          color: SLATE,
        },
      ],
    },
    {
      kind: 'announcement',
      title: 'Announcements',
      slides: [
        {
          label: 'Community Meal',
          title: 'Community Meal',
          subtitle: 'Wednesday at 6:00 PM in the Fellowship Hall. Everyone is welcome.',
          color: EMBER,
        },
        {
          label: 'Serve Team',
          title: 'Join a Serve Team',
          subtitle: 'Greeters, kids’ ministry and production. Visit the Welcome Center after service.',
          color: EMBER,
        },
      ],
    },
    {
      kind: 'scripture',
      title: 'Benediction',
      slides: [
        {
          label: 'Numbers 6',
          title: 'The LORD bless thee, and keep thee:\nThe LORD make his face shine upon thee,\nand be gracious unto thee.',
          reference: 'Numbers 6:24–25 (KJV)',
          color: NAVY,
        },
      ],
    },
  ];
}

function prayerService(): SeedItem[] {
  return [
    {
      kind: 'announcement',
      title: 'Welcome',
      slides: [
        {
          label: 'Welcome',
          title: 'Wednesday Night Prayer',
          subtitle: 'Sanctuary · 7:00 PM',
          color: SLATE,
        },
      ],
    },
    {
      kind: 'scripture',
      title: 'Scripture',
      slides: [
        {
          label: 'Philippians 4:6',
          title: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.',
          reference: 'Philippians 4:6 (KJV)',
          color: FOREST,
        },
      ],
    },
    {
      kind: 'custom',
      title: 'Prayer Focus',
      slides: [
        { label: 'Focus 1', title: 'Our Families', subtitle: 'Homes, marriages and the next generation', color: NAVY },
        { label: 'Focus 2', title: 'Our City', subtitle: 'Schools, first responders and local leaders', color: NAVY },
        { label: 'Focus 3', title: 'Our Missionaries', subtitle: 'Partners serving around the world', color: NAVY },
      ],
    },
  ];
}

export const SeededFlagSchema = z.boolean();

/** Inserts the sample library if this database has never been seeded. Returns true if it seeded. */
export function seedSampleLibrary(db: AppDatabase, logger: Logger, now = new Date()): boolean {
  const settings = new SettingsRepository(db, logger);
  if (settings.get(SETTING_KEYS.sampleDataSeeded, SeededFlagSchema, false)) return false;
  if (new LibraryRepository(db).countServices() > 0) {
    settings.set(SETTING_KEYS.sampleDataSeeded, SeededFlagSchema, true);
    return false;
  }

  db.transaction((tx) => {
    const themeId = randomUUID();
    tx.insert(presentationThemes)
      .values({ id: themeId, name: 'Calvary Default', backgroundColor: NAVY })
      .run();

    const songIds = new Map<SeedSong, string>();
    for (const song of [AMAZING_GRACE, HOLY_HOLY_HOLY]) {
      const id = randomUUID();
      songIds.set(song, id);
      tx.insert(songs)
        .values({ id, title: song.title, author: song.author, copyright: song.copyright, themeId })
        .run();
      song.slides.forEach((s, position) => {
        tx.insert(slides)
          .values({
            id: randomUUID(),
            songId: id,
            position,
            label: s.label ?? null,
            title: s.title,
            subtitle: s.subtitle ?? null,
            scriptureReference: s.reference ?? null,
            backgroundColor: s.color ?? NAVY,
            notes: s.notes ?? null,
          })
          .run();
      });
    }

    const plans: Array<{ name: string; at: number; items: SeedItem[] }> = [
      { name: 'Sunday Morning Worship', at: nextSunday(now, 10), items: sundayService() },
      { name: 'Wednesday Night Prayer', at: nextWednesday(now, 19), items: prayerService() },
    ];
    for (const plan of plans) {
      const serviceId = randomUUID();
      tx.insert(services).values({ id: serviceId, name: plan.name, scheduledAt: plan.at }).run();
      plan.items.forEach((item, position) => {
        const itemId = randomUUID();
        tx.insert(serviceItems)
          .values({
            id: itemId,
            serviceId,
            position,
            kind: item.kind,
            title: item.title,
            songId: item.song ? (songIds.get(item.song) ?? null) : null,
            themeId,
          })
          .run();
        (item.slides ?? []).forEach((s, slidePosition) => {
          tx.insert(slides)
            .values({
              id: randomUUID(),
              serviceItemId: itemId,
              position: slidePosition,
              label: s.label ?? null,
              title: s.title,
              subtitle: s.subtitle ?? null,
              scriptureReference: s.reference ?? null,
              backgroundColor: s.color ?? NAVY,
              notes: s.notes ?? null,
            })
            .run();
        });
      });
    }
  });

  settings.set(SETTING_KEYS.sampleDataSeeded, SeededFlagSchema, true);
  logger.info('Seeded sample service library');
  return true;
}
