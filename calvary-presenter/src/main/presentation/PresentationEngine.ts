import { EventEmitter } from 'node:events';
import { LastPositionSchema, LogoSettingsSchema, type PresentationCommand } from '@shared/schemas';
import {
  initialEngineState,
  isSameState,
  loadDeck,
  reduce,
  toSnapshot,
  type EngineState,
} from '@shared/presentation';
import type { LogoSettings, PresentationSnapshot } from '@shared/types';
import type { Logger } from '../db/client';
import type { LibraryRepository } from '../db/repositories/library';
import { SETTING_KEYS, type SettingsRepository } from '../db/repositories/settings';

export const DEFAULT_LOGO: LogoSettings = {
  churchName: 'Calvary',
  tagline: 'Welcome home',
  backgroundColor: '#0b1220',
};

/**
 * The single authoritative presentation state. Every window renders from the
 * snapshots this emits; nothing else mutates presentation state.
 */
export class PresentationEngine extends EventEmitter<{ state: [PresentationSnapshot] }> {
  private state: EngineState = initialEngineState;
  private revision = 0;
  private logo: LogoSettings;
  private snapshot: PresentationSnapshot;

  constructor(
    private readonly library: LibraryRepository,
    private readonly settings: SettingsRepository,
    private readonly logger: Logger,
  ) {
    super();
    this.logo = settings.get(SETTING_KEYS.logo, LogoSettingsSchema, DEFAULT_LOGO);
    this.snapshot = toSnapshot(this.state, this.logo, 0, Date.now());
  }

  /** Restores the last service and slide, or loads the first service. */
  restore(): void {
    const last = this.settings.get(SETTING_KEYS.lastPosition, LastPositionSchema, {
      serviceId: null,
      index: 0,
    });
    const services = this.library.listServices();
    const serviceId =
      (last.serviceId && services.some((s) => s.id === last.serviceId) ? last.serviceId : null) ??
      services[0]?.id ??
      null;
    if (!serviceId) {
      this.publish();
      return;
    }
    try {
      const deck = this.library.getDeck(serviceId);
      this.state = loadDeck(this.state, deck, serviceId === last.serviceId ? last.index : 0);
    } catch (error) {
      this.logger.error('Could not restore last service', error);
    }
    this.publish();
  }

  getSnapshot(): PresentationSnapshot {
    return this.snapshot;
  }

  execute(command: PresentationCommand): PresentationSnapshot {
    if (command.type === 'loadService') {
      const deck = this.library.getDeck(command.serviceId);
      this.state = loadDeck(this.state, deck, 0);
      this.publish();
      return this.snapshot;
    }
    const next = reduce(this.state, command);
    if (!isSameState(next, this.state)) {
      this.state = next;
      this.publish();
    }
    return this.snapshot;
  }

  setLogo(logo: LogoSettings): LogoSettings {
    this.logo = this.settings.set(SETTING_KEYS.logo, LogoSettingsSchema, logo);
    this.publish();
    return this.logo;
  }

  getLogo(): LogoSettings {
    return this.logo;
  }

  private publish(): void {
    const previous = this.snapshot;
    this.revision += 1;
    this.snapshot = toSnapshot(this.state, this.logo, this.revision, Date.now());
    if (
      previous.serviceId !== this.snapshot.serviceId ||
      previous.currentIndex !== this.snapshot.currentIndex
    ) {
      this.persistPosition();
    }
    this.emit('state', this.snapshot);
  }

  private persistPosition(): void {
    try {
      this.settings.set(SETTING_KEYS.lastPosition, LastPositionSchema, {
        serviceId: this.snapshot.serviceId,
        index: Math.max(0, this.snapshot.currentIndex),
      });
    } catch (error) {
      // Presentation must keep running even if the disk write fails.
      this.logger.error('Failed to save presentation position', error);
    }
  }
}
