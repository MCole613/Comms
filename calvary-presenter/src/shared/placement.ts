import type { DisplayInfo, OutputConfig, Rect } from './types';

/**
 * Pure placement planner for output windows.
 *
 * Safety rules (documented in docs/ARCHITECTURE.md):
 * 1. If an output's assigned display is missing, the output WAITS. It is never
 *    moved onto another screen: a full-screen audience slide must not land on
 *    the operator's laptop in the middle of a service.
 * 2. Display ids can change after reboot or reconnection (notably on macOS),
 *    so a display is matched by id first, then by a unique fingerprint
 *    (label + native resolution).
 * 3. A full-screen output is never placed on the display that holds the
 *    operator window; it is shown windowed there with a warning instead.
 */
export type PlacementPlan =
  | { kind: 'disabled' }
  | { kind: 'waiting'; reason: string }
  | {
      kind: 'place';
      display: DisplayInfo;
      bounds: Rect;
      fullscreen: boolean;
      warning: string | null;
    };

export function fingerprintDisplay(d: {
  label: string;
  pixelWidth: number;
  pixelHeight: number;
}): string {
  return `${d.label.trim() || 'Display'}|${d.pixelWidth}x${d.pixelHeight}`;
}

export function findAssignedDisplay(
  displays: readonly DisplayInfo[],
  config: Pick<OutputConfig, 'displayId' | 'displayFingerprint'>,
): DisplayInfo | null {
  if (config.displayId !== null) {
    const byId = displays.find((d) => d.id === config.displayId);
    if (byId) return byId;
  }
  if (config.displayFingerprint) {
    const matches = displays.filter((d) => d.fingerprint === config.displayFingerprint);
    if (matches.length === 1) return matches[0] ?? null;
  }
  return null;
}

function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

/** Default windowed size: 16:9, at most 60% of the work area. */
export function defaultWindowedBounds(display: DisplayInfo): Rect {
  const area = display.workArea;
  const width = Math.max(320, Math.round(Math.min(area.width * 0.6, (area.height * 0.6 * 16) / 9)));
  const height = Math.round((width * 9) / 16);
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    width,
    height,
  };
}

export function planPlacement(
  displays: readonly DisplayInfo[],
  config: OutputConfig,
  operatorDisplayId: number | null,
): PlacementPlan {
  if (!config.enabled) return { kind: 'disabled' };
  if (displays.length === 0) return { kind: 'waiting', reason: 'No displays detected' };

  let display: DisplayInfo | null;
  if (config.displayId === null && !config.displayFingerprint) {
    // Unassigned. The livestream output is a capture window, so it can open on
    // the primary display. Audience and stage must be assigned deliberately.
    if (config.role !== 'livestream') {
      return { kind: 'waiting', reason: 'Choose a display for this output' };
    }
    display = displays.find((d) => d.isPrimary) ?? displays[0] ?? null;
  } else {
    display = findAssignedDisplay(displays, config);
    if (!display) {
      const name = config.displayLabel ? `"${config.displayLabel}"` : 'The assigned display';
      return { kind: 'waiting', reason: `${name} is disconnected. Waiting for it to return.` };
    }
  }
  if (!display) return { kind: 'waiting', reason: 'No displays detected' };

  let fullscreen = config.fullscreen;
  let warning: string | null = null;
  if (fullscreen && display.id === operatorDisplayId) {
    fullscreen = false;
    warning = 'This display shows the operator console, so the output opens as a window.';
  }

  const bounds = fullscreen
    ? { ...display.bounds }
    : config.windowBounds && contains(display.bounds, config.windowBounds)
      ? { ...config.windowBounds }
      : defaultWindowedBounds(display);

  return { kind: 'place', display, bounds, fullscreen, warning };
}

/** True when an open window must be rebuilt to honour a new plan. */
export function placementChanged(
  previous: { displayId: number; fullscreen: boolean; bounds: Rect } | null,
  plan: PlacementPlan,
): boolean {
  if (plan.kind !== 'place') return previous !== null;
  if (!previous) return true;
  if (previous.displayId !== plan.display.id || previous.fullscreen !== plan.fullscreen) return true;
  // Full-screen windows follow display bounds exactly (resolution changes).
  if (plan.fullscreen) {
    const a = previous.bounds;
    const b = plan.bounds;
    return a.x !== b.x || a.y !== b.y || a.width !== b.width || a.height !== b.height;
  }
  return false;
}

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** The display a window mostly sits on (falls back to the nearest one). */
export function displayMatching(displays: readonly DisplayInfo[], rect: Rect): DisplayInfo | null {
  let best: DisplayInfo | null = null;
  let bestArea = 0;
  for (const d of displays) {
    const area = overlapArea(d.bounds, rect);
    if (area > bestArea) {
      best = d;
      bestArea = area;
    }
  }
  if (best) return best;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  let nearest: DisplayInfo | null = null;
  let nearestDistance = Infinity;
  for (const d of displays) {
    const dx = d.bounds.x + d.bounds.width / 2 - cx;
    const dy = d.bounds.y + d.bounds.height / 2 - cy;
    const distance = dx * dx + dy * dy;
    if (distance < nearestDistance) {
      nearest = d;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** Numbers displays left-to-right, top-to-bottom, as shown by "Identify". */
export function numberDisplays<T extends Omit<DisplayInfo, 'number'>>(displays: readonly T[]): Array<T & { number: number }> {
  return [...displays]
    .sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y)
    .map((d, i) => ({ ...d, number: i + 1 }));
}
