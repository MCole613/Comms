import { create } from 'zustand';
import type { OperatorApi } from '@shared/api';
import type { OutputConfigPatch, PresentationCommand } from '@shared/schemas';
import type {
  AppInfo,
  Deck,
  DisplayInfo,
  LogoSettings,
  OutputRole,
  OutputView,
  PresentationSnapshot,
  ServiceSummary,
} from '@shared/types';

/**
 * Renderer-side mirror of main-process state. The store never decides
 * presentation state itself: it sends commands and adopts whatever snapshot
 * the main process broadcasts.
 */
interface OperatorStore {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  notice: string | null;
  state: PresentationSnapshot | null;
  deck: Deck | null;
  services: ServiceSummary[];
  outputs: OutputView[];
  displays: DisplayInfo[];
  info: AppInfo | null;
  init(): () => void;
  command(command: PresentationCommand): Promise<void>;
  updateOutput(role: OutputRole, patch: OutputConfigPatch): Promise<void>;
  identifyDisplays(): Promise<void>;
  saveLogo(logo: LogoSettings): Promise<boolean>;
  dismissNotice(): void;
}

function api(): OperatorApi {
  if (!window.calvary) throw new Error('Operator bridge unavailable');
  return window.calvary;
}

function message(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  // Electron prefixes errors thrown in main with the channel name.
  return text.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

export const useOperatorStore = create<OperatorStore>((set, get) => {
  let deckRequest: string | null = null;

  async function syncDeck(state: PresentationSnapshot) {
    const wanted = state.serviceId;
    if (!wanted) {
      set({ deck: null });
      return;
    }
    if (get().deck?.serviceId === wanted || deckRequest === wanted) return;
    deckRequest = wanted;
    try {
      const deck = await api().library.getDeck(wanted);
      if (get().state?.serviceId === wanted) set({ deck });
    } catch (error) {
      set({ notice: `Could not load service: ${message(error)}` });
    } finally {
      deckRequest = null;
    }
  }

  function adopt(next: PresentationSnapshot) {
    const current = get().state;
    if (current && current.revision > next.revision) return;
    set({ state: next });
    void syncDeck(next);
  }

  return {
    status: 'loading',
    error: null,
    notice: null,
    state: null,
    deck: null,
    services: [],
    outputs: [],
    displays: [],
    info: null,

    init() {
      let bridge: OperatorApi;
      try {
        bridge = api();
      } catch (error) {
        set({ status: 'error', error: message(error) });
        return () => {};
      }
      const unsubscribers = [
        bridge.presentation.onState(adopt),
        bridge.outputs.onChange((outputs) => set({ outputs })),
        bridge.displays.onChange((displays) => set({ displays })),
      ];
      Promise.all([
        bridge.presentation.getState(),
        bridge.library.listServices(),
        bridge.outputs.list(),
        bridge.displays.list(),
        bridge.app.getInfo(),
      ])
        .then(([state, services, outputs, displays, info]) => {
          set({ services, outputs, displays, info, status: 'ready' });
          adopt(state);
        })
        .catch((error: unknown) => {
          bridge.log('error', `Operator init failed: ${message(error)}`);
          set({ status: 'error', error: message(error) });
        });
      return () => unsubscribers.forEach((off) => off());
    },

    async command(command) {
      try {
        adopt(await api().presentation.command(command));
      } catch (error) {
        set({ notice: message(error) });
      }
    },

    async updateOutput(role, patch) {
      try {
        set({ outputs: await api().outputs.update(role, patch) });
      } catch (error) {
        set({ notice: message(error) });
      }
    },

    async identifyDisplays() {
      try {
        await api().displays.identify();
      } catch (error) {
        set({ notice: message(error) });
      }
    },

    async saveLogo(logo) {
      try {
        await api().settings.setLogo(logo);
        return true;
      } catch (error) {
        set({ notice: message(error) });
        return false;
      }
    },

    dismissNotice() {
      set({ notice: null });
    },
  };
});
