/**
 * Shared domain types. This module must stay free of Electron and Node imports:
 * it is used by the main process, both preloads and the renderer.
 */

export const OUTPUT_ROLES = ['audience', 'stage', 'livestream'] as const;
export type OutputRole = (typeof OUTPUT_ROLES)[number];
export type WindowRole = 'operator' | OutputRole;

export const OUTPUT_ROLE_LABELS: Record<OutputRole, string> = {
  audience: 'Audience',
  stage: 'Stage',
  livestream: 'Livestream',
};

/**
 * live  – current slide shown normally
 * black – outputs that follow black show pure black
 * clear – slide text removed, background kept
 * logo  – logo screen shown instead of the slide
 */
export const SCREEN_MODES = ['live', 'black', 'clear', 'logo'] as const;
export type ScreenMode = (typeof SCREEN_MODES)[number];

export interface SlideContent {
  id: string;
  label: string | null;
  title: string;
  subtitle: string | null;
  scriptureReference: string | null;
  backgroundColor: string;
  notes: string | null;
}

/** A slide flattened into the running order of a service. */
export interface DeckSlide extends SlideContent {
  itemId: string;
  itemTitle: string;
}

export interface DeckItem {
  id: string;
  title: string;
  kind: ServiceItemKind;
  firstSlideIndex: number;
  slideCount: number;
}

export interface Deck {
  serviceId: string;
  serviceName: string;
  items: DeckItem[];
  slides: DeckSlide[];
}

export const SERVICE_ITEM_KINDS = ['song', 'scripture', 'sermon', 'announcement', 'custom'] as const;
export type ServiceItemKind = (typeof SERVICE_ITEM_KINDS)[number];

export interface ServiceSummary {
  id: string;
  name: string;
  scheduledAt: number | null;
  itemCount: number;
}

export interface LogoSettings {
  churchName: string;
  tagline: string;
  backgroundColor: string;
}

/** Authoritative state broadcast to every window. */
export interface PresentationSnapshot {
  revision: number;
  serviceId: string | null;
  serviceName: string | null;
  slideCount: number;
  currentIndex: number;
  mode: ScreenMode;
  current: DeckSlide | null;
  next: DeckSlide | null;
  logo: LogoSettings;
  updatedAt: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DisplayInfo {
  id: number;
  /** 1-based number shown by "Identify displays". */
  number: number;
  label: string;
  bounds: Rect;
  workArea: Rect;
  scaleFactor: number;
  rotation: number;
  isPrimary: boolean;
  internal: boolean;
  /** Native pixel size (bounds × scaleFactor). */
  pixelWidth: number;
  pixelHeight: number;
  /** Stable-ish identity used when the OS reassigns display ids. */
  fingerprint: string;
}

export const LIVESTREAM_LAYOUTS = ['lowerThird', 'fullSlide'] as const;
export type LivestreamLayout = (typeof LIVESTREAM_LAYOUTS)[number];
export const LIVESTREAM_BACKGROUNDS = ['chromaGreen', 'black', 'slide'] as const;
export type LivestreamBackground = (typeof LIVESTREAM_BACKGROUNDS)[number];

export interface OutputOptions {
  /** Show black when the operator blacks the screen. */
  followBlack: boolean;
  /** Show the logo screen when the operator selects Logo. */
  followLogo: boolean;
  /** Stage only. */
  showNext: boolean;
  showClock: boolean;
  showNotes: boolean;
  /** Livestream only. */
  layout: LivestreamLayout;
  background: LivestreamBackground;
}

export interface OutputConfig {
  role: OutputRole;
  enabled: boolean;
  displayId: number | null;
  displayFingerprint: string | null;
  displayLabel: string | null;
  fullscreen: boolean;
  windowBounds: Rect | null;
  options: OutputOptions;
}

export type OutputRuntimeState = 'disabled' | 'open' | 'waiting' | 'error';

export interface OutputStatus {
  role: OutputRole;
  state: OutputRuntimeState;
  displayId: number | null;
  fullscreen: boolean;
  bounds: Rect | null;
  message: string | null;
}

export interface OutputView {
  config: OutputConfig;
  status: OutputStatus;
}

export interface AppInfo {
  version: string;
  platform: string;
  databasePath: string;
  logPath: string;
  testMode: boolean;
}
