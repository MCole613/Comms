import { describe, expect, it } from 'vitest';
import { initialEngineState, loadDeck, reduce, toSnapshot, type EngineState } from '../../src/shared/presentation';
import type { Deck } from '../../src/shared/types';

const logo = { churchName: 'Calvary', tagline: '', backgroundColor: '#000000' };

function deck(count: number): Deck {
  const slides = Array.from({ length: count }, (_, i) => ({
    id: `s${i}`,
    label: `Slide ${i + 1}`,
    title: `Title ${i + 1}`,
    subtitle: null,
    scriptureReference: null,
    backgroundColor: '#101827',
    notes: null,
    itemId: 'item',
    itemTitle: 'Item',
  }));
  return { serviceId: 'svc', serviceName: 'Sunday', items: [{ id: 'item', title: 'Item', kind: 'custom', firstSlideIndex: 0, slideCount: count }], slides };
}

const loaded = (count = 3, index = 0): EngineState => loadDeck(initialEngineState, deck(count), index);

describe('presentation reducer', () => {
  it('moves forward and back without wrapping', () => {
    let s = loaded(3);
    s = reduce(s, { type: 'next' });
    s = reduce(s, { type: 'next' });
    s = reduce(s, { type: 'next' });
    expect(s.index).toBe(2);
    s = reduce(reduce(reduce(s, { type: 'previous' }), { type: 'previous' }), { type: 'previous' });
    expect(s.index).toBe(0);
  });

  it('selects a slide directly and ignores out-of-range selections', () => {
    const s = reduce(loaded(5), { type: 'goTo', index: 3 });
    expect(s.index).toBe(3);
    expect(reduce(s, { type: 'goTo', index: 99 })).toBe(s);
  });

  it('toggles black, clear and logo and returns to live', () => {
    let s = reduce(loaded(), { type: 'toggleMode', mode: 'black' });
    expect(s.mode).toBe('black');
    s = reduce(s, { type: 'toggleMode', mode: 'black' });
    expect(s.mode).toBe('live');
    s = reduce(s, { type: 'toggleMode', mode: 'logo' });
    s = reduce(s, { type: 'toggleMode', mode: 'clear' });
    expect(s.mode).toBe('clear');
    expect(reduce(s, { type: 'setMode', mode: 'live' }).mode).toBe('live');
  });

  it('leaves "clear" on navigation but holds black and logo', () => {
    const clear = reduce(loaded(), { type: 'setMode', mode: 'clear' });
    expect(reduce(clear, { type: 'next' }).mode).toBe('live');
    const black = reduce(loaded(), { type: 'setMode', mode: 'black' });
    const moved = reduce(black, { type: 'next' });
    expect(moved.mode).toBe('black');
    expect(moved.index).toBe(1);
    expect(reduce(reduce(loaded(), { type: 'setMode', mode: 'logo' }), { type: 'goTo', index: 2 }).mode).toBe('logo');
  });

  it('handles an empty deck safely', () => {
    const s = loadDeck(initialEngineState, deck(0), 4);
    expect(reduce(s, { type: 'next' }).index).toBe(0);
    const snap = toSnapshot(s, logo, 1, 0);
    expect(snap.current).toBeNull();
    expect(snap.currentIndex).toBe(-1);
  });

  it('clamps a restored index that no longer exists', () => {
    expect(loaded(3, 10).index).toBe(2);
  });

  it('builds snapshots with current and next slides', () => {
    const snap = toSnapshot(loaded(3, 1), logo, 7, 123);
    expect(snap).toMatchObject({ revision: 7, currentIndex: 1, slideCount: 3, serviceName: 'Sunday' });
    expect(snap.current?.id).toBe('s1');
    expect(snap.next?.id).toBe('s2');
    expect(toSnapshot(loaded(3, 2), logo, 8, 0).next).toBeNull();
  });
});
