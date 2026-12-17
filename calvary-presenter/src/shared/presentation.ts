import type { PresentationCommand } from './schemas';
import type { Deck, DeckSlide, LogoSettings, PresentationSnapshot, ScreenMode } from './types';

/**
 * Pure presentation state machine. The main process owns the only live
 * instance (PresentationEngine); this module just computes transitions so the
 * rules can be unit-tested without Electron.
 *
 * Mode rules
 * - Navigating (next / previous / goTo) leaves "clear" and returns to live,
 *   because the operator is choosing new text to show.
 * - "black" and "logo" are deliberate holds and survive navigation, so the
 *   operator can cue the next slide while the room stays black.
 * - Navigation never wraps past the first or last slide.
 */
export interface EngineState {
  deck: Deck | null;
  index: number;
  mode: ScreenMode;
}

export const initialEngineState: EngineState = { deck: null, index: 0, mode: 'live' };

type NavigationCommand = Exclude<PresentationCommand, { type: 'loadService' }>;

function clampIndex(deck: Deck | null, index: number): number {
  if (!deck || deck.slides.length === 0) return 0;
  return Math.min(Math.max(index, 0), deck.slides.length - 1);
}

function afterNavigation(mode: ScreenMode): ScreenMode {
  return mode === 'clear' ? 'live' : mode;
}

export function reduce(state: EngineState, command: NavigationCommand): EngineState {
  switch (command.type) {
    case 'next': {
      const index = clampIndex(state.deck, state.index + 1);
      return { ...state, index, mode: afterNavigation(state.mode) };
    }
    case 'previous': {
      const index = clampIndex(state.deck, state.index - 1);
      return { ...state, index, mode: afterNavigation(state.mode) };
    }
    case 'goTo': {
      if (!state.deck || command.index >= state.deck.slides.length) return state;
      return { ...state, index: command.index, mode: afterNavigation(state.mode) };
    }
    case 'setMode':
      return state.mode === command.mode ? state : { ...state, mode: command.mode };
    case 'toggleMode':
      return { ...state, mode: state.mode === command.mode ? 'live' : command.mode };
  }
}

export function loadDeck(state: EngineState, deck: Deck, index = 0): EngineState {
  return { ...state, deck, index: clampIndex(deck, index) };
}

export function isSameState(a: EngineState, b: EngineState): boolean {
  return a.deck === b.deck && a.index === b.index && a.mode === b.mode;
}

export function toSnapshot(
  state: EngineState,
  logo: LogoSettings,
  revision: number,
  now: number,
): PresentationSnapshot {
  const slides = state.deck?.slides ?? [];
  const current: DeckSlide | null = slides[state.index] ?? null;
  const next: DeckSlide | null = slides[state.index + 1] ?? null;
  return {
    revision,
    serviceId: state.deck?.serviceId ?? null,
    serviceName: state.deck?.serviceName ?? null,
    slideCount: slides.length,
    currentIndex: current ? state.index : -1,
    mode: state.mode,
    current,
    next,
    logo,
    updatedAt: now,
  };
}
