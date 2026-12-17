import { describe, expect, it } from 'vitest';
import {
  defaultWindowedBounds,
  displayMatching,
  findAssignedDisplay,
  fingerprintDisplay,
  numberDisplays,
  placementChanged,
  planPlacement,
} from '../../src/shared/placement';
import { DEFAULT_OUTPUT_OPTIONS } from '../../src/shared/schemas';
import type { DisplayInfo, OutputConfig, OutputRole } from '../../src/shared/types';

function display(id: number, x: number, label: string, primary = false, w = 1920, h = 1080): DisplayInfo {
  const bounds = { x, y: 0, width: w, height: h };
  return {
    id,
    number: 0,
    label,
    bounds,
    workArea: { ...bounds, y: 25, height: h - 25 },
    scaleFactor: 1,
    rotation: 0,
    isPrimary: primary,
    internal: primary,
    pixelWidth: w,
    pixelHeight: h,
    fingerprint: fingerprintDisplay({ label, pixelWidth: w, pixelHeight: h }),
  };
}

const laptop = display(1, 0, 'Built-in Retina Display', true);
const projector = display(2, 1920, 'Epson Projector');
const tv = display(3, 3840, 'Samsung TV');

function config(role: OutputRole, patch: Partial<OutputConfig> = {}): OutputConfig {
  return {
    role,
    enabled: true,
    displayId: null,
    displayFingerprint: null,
    displayLabel: null,
    fullscreen: role !== 'livestream',
    windowBounds: null,
    options: { ...DEFAULT_OUTPUT_OPTIONS[role] },
    ...patch,
  };
}

describe('planPlacement', () => {
  it('does nothing for a disabled output', () => {
    expect(planPlacement([laptop], config('audience', { enabled: false }), 1).kind).toBe('disabled');
  });

  it('places a full-screen output exactly on its assigned display', () => {
    const plan = planPlacement([laptop, projector], config('audience', { displayId: 2 }), 1);
    expect(plan).toMatchObject({ kind: 'place', fullscreen: true, bounds: projector.bounds });
  });

  it('waits instead of moving when the assigned display is disconnected', () => {
    const plan = planPlacement([laptop, tv], config('audience', { displayId: 2, displayLabel: 'Epson Projector' }), 1);
    expect(plan.kind).toBe('waiting');
    if (plan.kind === 'waiting') expect(plan.reason).toContain('Epson Projector');
  });

  it('finds a reconnected display by fingerprint when its id changed', () => {
    const renumbered = { ...projector, id: 99 };
    const plan = planPlacement(
      [laptop, renumbered],
      config('audience', { displayId: 2, displayFingerprint: projector.fingerprint }),
      1,
    );
    expect(plan).toMatchObject({ kind: 'place', display: { id: 99 } });
  });

  it('does not guess between two identical displays', () => {
    const a = { ...projector, id: 10 };
    const b = { ...projector, id: 11, bounds: { ...projector.bounds, x: 3840 } };
    expect(findAssignedDisplay([a, b], { displayId: 2, displayFingerprint: projector.fingerprint })).toBeNull();
  });

  it('requires audience and stage to be assigned, but opens livestream on the main display', () => {
    expect(planPlacement([laptop, projector], config('audience'), 1).kind).toBe('waiting');
    expect(planPlacement([laptop, projector], config('stage'), 1).kind).toBe('waiting');
    const live = planPlacement([projector, laptop], config('livestream'), 1);
    expect(live).toMatchObject({ kind: 'place', fullscreen: false, display: { id: 1 } });
  });

  it('never covers the operator display with a full-screen output', () => {
    const plan = planPlacement([laptop], config('audience', { displayId: 1 }), 1);
    expect(plan).toMatchObject({ kind: 'place', fullscreen: false });
    if (plan.kind === 'place') expect(plan.warning).toMatch(/operator console/);
  });

  it('uses saved window bounds only when they fit on the display', () => {
    const saved = { x: 100, y: 100, width: 800, height: 450 };
    expect(planPlacement([laptop], config('livestream', { windowBounds: saved }), null)).toMatchObject({ bounds: saved });
    const offscreen = { x: 5000, y: 100, width: 800, height: 450 };
    const plan = planPlacement([laptop], config('livestream', { windowBounds: offscreen }), null);
    expect(plan).toMatchObject({ bounds: defaultWindowedBounds(laptop) });
  });

  it('waits when no displays are reported', () => {
    expect(planPlacement([], config('livestream'), null).kind).toBe('waiting');
  });
});

describe('placement helpers', () => {
  it('produces a 16:9 default window inside the work area', () => {
    const b = defaultWindowedBounds(laptop);
    expect(Math.abs(b.width / b.height - 16 / 9)).toBeLessThan(0.01);
    expect(b.y).toBeGreaterThanOrEqual(laptop.workArea.y);
  });

  it('detects when an open window must move', () => {
    const plan = planPlacement([laptop, projector], config('audience', { displayId: 2 }), 1);
    expect(placementChanged(null, plan)).toBe(true);
    expect(placementChanged({ displayId: 2, fullscreen: true, bounds: projector.bounds }, plan)).toBe(false);
    expect(placementChanged({ displayId: 2, fullscreen: true, bounds: { ...projector.bounds, width: 1280 } }, plan)).toBe(true);
    expect(placementChanged({ displayId: 3, fullscreen: true, bounds: projector.bounds }, plan)).toBe(true);
    expect(placementChanged({ displayId: 2, fullscreen: true, bounds: projector.bounds }, { kind: 'disabled' })).toBe(true);
  });

  it('matches a window to the display it mostly covers', () => {
    expect(displayMatching([laptop, projector], { x: 1800, y: 0, width: 800, height: 600 })?.id).toBe(2);
    expect(displayMatching([laptop, projector], { x: 9000, y: 0, width: 100, height: 100 })?.id).toBe(2);
  });

  it('numbers displays left to right', () => {
    const numbered = numberDisplays([tv, laptop, projector]);
    expect(numbered.map((d) => [d.id, d.number])).toEqual([[1, 1], [2, 2], [3, 3]]);
  });
});
