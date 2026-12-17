import { z } from 'zod';
import {
  LIVESTREAM_BACKGROUNDS,
  LIVESTREAM_LAYOUTS,
  OUTPUT_ROLES,
  SCREEN_MODES,
  type OutputOptions,
  type OutputRole,
} from './types';

/** Runtime validation for everything that crosses a process boundary or is read from storage. */

export const OutputRoleSchema = z.enum(OUTPUT_ROLES);
export const ScreenModeSchema = z.enum(SCREEN_MODES);
export const HexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected a #RRGGBB colour');

export const RectSchema = z.object({
  x: z.number().int(),
  y: z.number().int(),
  width: z.number().int().min(100).max(16384),
  height: z.number().int().min(100).max(16384),
});

export const PresentationCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('next') }),
  z.object({ type: z.literal('previous') }),
  z.object({ type: z.literal('goTo'), index: z.number().int().min(0) }),
  z.object({ type: z.literal('setMode'), mode: ScreenModeSchema }),
  /** Toggling a mode that is already active returns to live. */
  z.object({ type: z.literal('toggleMode'), mode: ScreenModeSchema.exclude(['live']) }),
  z.object({ type: z.literal('loadService'), serviceId: z.string().min(1).max(64) }),
]);
export type PresentationCommand = z.infer<typeof PresentationCommandSchema>;

export const OutputOptionsSchema = z.object({
  followBlack: z.boolean(),
  followLogo: z.boolean(),
  showNext: z.boolean(),
  showClock: z.boolean(),
  showNotes: z.boolean(),
  layout: z.enum(LIVESTREAM_LAYOUTS),
  background: z.enum(LIVESTREAM_BACKGROUNDS),
});

export const DEFAULT_OUTPUT_OPTIONS: Record<OutputRole, OutputOptions> = {
  audience: {
    followBlack: true,
    followLogo: true,
    showNext: false,
    showClock: false,
    showNotes: false,
    layout: 'fullSlide',
    background: 'slide',
  },
  stage: {
    // Stage keeps showing the slide so musicians and speakers are never left blind.
    followBlack: false,
    followLogo: false,
    showNext: true,
    showClock: true,
    showNotes: true,
    layout: 'fullSlide',
    background: 'black',
  },
  livestream: {
    followBlack: true,
    followLogo: true,
    showNext: false,
    showClock: false,
    showNotes: false,
    layout: 'lowerThird',
    background: 'chromaGreen',
  },
};

/** What the operator may change. Display identity is resolved by the main process. */
export const OutputConfigPatchSchema = z
  .object({
    enabled: z.boolean(),
    displayId: z.number().int().nullable(),
    fullscreen: z.boolean(),
    options: OutputOptionsSchema.partial(),
  })
  .partial()
  .strict();
export type OutputConfigPatch = z.infer<typeof OutputConfigPatchSchema>;

export const LogoSettingsSchema = z.object({
  churchName: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(200),
  backgroundColor: HexColorSchema,
});

export const LogLevelSchema = z.enum(['info', 'warn', 'error']);
export const RendererLogSchema = z.object({
  level: LogLevelSchema,
  message: z.string().max(4000),
});

/** Persisted presentation position, restored on restart. */
export const LastPositionSchema = z.object({
  serviceId: z.string().nullable(),
  index: z.number().int().min(0),
});
