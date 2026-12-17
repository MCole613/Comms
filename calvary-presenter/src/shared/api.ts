import type { OutputConfigPatch, PresentationCommand } from './schemas';
import type {
  AppInfo,
  Deck,
  DisplayInfo,
  LogoSettings,
  OutputConfig,
  OutputRole,
  OutputView,
  PresentationSnapshot,
  ServiceSummary,
} from './types';

export type Unsubscribe = () => void;

/** API exposed to the operator renderer as `window.calvary`. */
export interface OperatorApi {
  presentation: {
    getState(): Promise<PresentationSnapshot>;
    command(command: PresentationCommand): Promise<PresentationSnapshot>;
    onState(listener: (state: PresentationSnapshot) => void): Unsubscribe;
  };
  library: {
    listServices(): Promise<ServiceSummary[]>;
    getDeck(serviceId: string): Promise<Deck>;
  };
  displays: {
    list(): Promise<DisplayInfo[]>;
    identify(): Promise<void>;
    onChange(listener: (displays: DisplayInfo[]) => void): Unsubscribe;
  };
  outputs: {
    list(): Promise<OutputView[]>;
    update(role: OutputRole, patch: OutputConfigPatch): Promise<OutputView[]>;
    onChange(listener: (outputs: OutputView[]) => void): Unsubscribe;
  };
  settings: {
    getLogo(): Promise<LogoSettings>;
    setLogo(logo: LogoSettings): Promise<LogoSettings>;
  };
  app: { getInfo(): Promise<AppInfo> };
  log(level: 'info' | 'warn' | 'error', message: string): void;
}

export interface OutputHello {
  role: OutputRole;
  config: OutputConfig;
  state: PresentationSnapshot;
}

/** Read-only API exposed to audience, stage and livestream windows as `window.calvaryOutput`. */
export interface OutputApi {
  hello(): Promise<OutputHello>;
  onState(listener: (state: PresentationSnapshot) => void): Unsubscribe;
  onConfig(listener: (config: OutputConfig) => void): Unsubscribe;
}
