import { EventEmitter } from 'node:events';
import { screen, type Display } from 'electron';
import { fingerprintDisplay, numberDisplays } from '@shared/placement';
import type { DisplayInfo, Rect } from '@shared/types';
import type { Logger } from '../db/client';

export type DisplayChangeKind = 'added' | 'removed' | 'metrics' | 'simulated';

/** Where display information comes from: the OS, or a simulation for testing. */
export interface DisplaySource {
  readonly name: string;
  read(): Array<Omit<DisplayInfo, 'number'>>;
  subscribe(listener: (kind: DisplayChangeKind) => void): () => void;
}

function toInfo(d: Display, primaryId: number): Omit<DisplayInfo, 'number'> {
  const pixelWidth = Math.round(d.bounds.width * d.scaleFactor);
  const pixelHeight = Math.round(d.bounds.height * d.scaleFactor);
  const label = d.label?.trim() || (d.internal ? 'Built-in Display' : `Display ${d.id}`);
  return {
    id: d.id,
    label,
    bounds: { ...d.bounds },
    workArea: { ...d.workArea },
    scaleFactor: d.scaleFactor,
    rotation: d.rotation,
    isPrimary: d.id === primaryId,
    internal: d.internal,
    pixelWidth,
    pixelHeight,
    fingerprint: fingerprintDisplay({ label, pixelWidth, pixelHeight }),
  };
}

export class ElectronDisplaySource implements DisplaySource {
  readonly name = 'system';

  read() {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d) => toInfo(d, primaryId));
  }

  subscribe(listener: (kind: DisplayChangeKind) => void) {
    const added = () => listener('added');
    const removed = () => listener('removed');
    const metrics = () => listener('metrics');
    screen.on('display-added', added);
    screen.on('display-removed', removed);
    screen.on('display-metrics-changed', metrics);
    return () => {
      screen.off('display-added', added);
      screen.off('display-removed', removed);
      screen.off('display-metrics-changed', metrics);
    };
  }
}

export interface SimulatedDisplay {
  id: number;
  label: string;
  bounds: Rect;
  scaleFactor?: number;
  primary?: boolean;
}

/**
 * Simulated displays for development and automated tests on machines with one
 * monitor. Enabled only through the CALVARY_SIMULATED_DISPLAYS environment
 * variable; see docs/MULTI_DISPLAY_TESTING.md.
 */
export class SimulatedDisplaySource implements DisplaySource {
  readonly name = 'simulated';
  private displays: SimulatedDisplay[];
  private listeners = new Set<(kind: DisplayChangeKind) => void>();

  constructor(initial: SimulatedDisplay[]) {
    this.displays = initial;
  }

  static fromEnv(value: string): SimulatedDisplaySource {
    const parsed = JSON.parse(value) as SimulatedDisplay[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('CALVARY_SIMULATED_DISPLAYS must be a non-empty JSON array');
    }
    return new SimulatedDisplaySource(parsed);
  }

  set(displays: SimulatedDisplay[]): void {
    this.displays = displays;
    for (const l of this.listeners) l('simulated');
  }

  read() {
    const primaryId = (this.displays.find((d) => d.primary) ?? this.displays[0])?.id;
    return this.displays.map((d) => {
      const scaleFactor = d.scaleFactor ?? 1;
      const pixelWidth = Math.round(d.bounds.width * scaleFactor);
      const pixelHeight = Math.round(d.bounds.height * scaleFactor);
      return {
        id: d.id,
        label: d.label,
        bounds: { ...d.bounds },
        workArea: { ...d.bounds },
        scaleFactor,
        rotation: 0,
        isPrimary: d.id === primaryId,
        internal: false,
        pixelWidth,
        pixelHeight,
        fingerprint: fingerprintDisplay({ label: d.label, pixelWidth, pixelHeight }),
      };
    });
  }

  subscribe(listener: (kind: DisplayChangeKind) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

/**
 * Tracks connected displays and emits `changed` with the new list.
 * Connections and disconnections are reported immediately (an output on a
 * removed display must be pulled at once); metric changes, which arrive in
 * bursts while macOS reconfigures, are debounced.
 */
export class DisplayManager extends EventEmitter<{ changed: [DisplayInfo[], DisplayChangeKind] }> {
  private displays: DisplayInfo[] = [];
  private unsubscribe: (() => void) | null = null;
  private debounce: NodeJS.Timeout | null = null;

  constructor(
    readonly source: DisplaySource,
    private readonly logger: Logger,
  ) {
    super();
  }

  start(): void {
    this.displays = this.readSafely();
    this.logger.info(`Display source: ${this.source.name}. Found ${this.displays.length} display(s)`, this.describe());
    this.unsubscribe = this.source.subscribe((kind) => {
      if (kind === 'metrics') {
        if (this.debounce) clearTimeout(this.debounce);
        this.debounce = setTimeout(() => this.refresh(kind), 300);
      } else {
        this.refresh(kind);
      }
    });
  }

  stop(): void {
    this.unsubscribe?.();
    if (this.debounce) clearTimeout(this.debounce);
  }

  list(): DisplayInfo[] {
    return this.displays;
  }

  private refresh(kind: DisplayChangeKind): void {
    const next = this.readSafely();
    const before = JSON.stringify(this.displays);
    this.displays = next;
    if (JSON.stringify(next) === before && kind === 'metrics') return;
    this.logger.info(`Displays changed (${kind}): ${next.length} display(s)`, this.describe());
    this.emit('changed', next, kind);
  }

  private readSafely(): DisplayInfo[] {
    try {
      return numberDisplays(this.source.read());
    } catch (error) {
      // Keep the last known layout rather than dropping every output.
      this.logger.error('Failed to read displays; keeping previous layout', error);
      return this.displays;
    }
  }

  private describe(): string[] {
    return this.displays.map(
      (d) =>
        `#${d.number} id=${d.id} "${d.label}" ${d.bounds.width}x${d.bounds.height}@${d.bounds.x},${d.bounds.y} ` +
        `(${d.pixelWidth}x${d.pixelHeight} px)${d.isPrimary ? ' primary' : ''}`,
    );
  }
}
