import { describe, expect, it } from 'vitest';
import { commandForKey } from '../../src/shared/keymap';
import { OutputConfigPatchSchema, PresentationCommandSchema } from '../../src/shared/schemas';

describe('keymap', () => {
  it('maps presentation keys', () => {
    expect(commandForKey('ArrowRight')).toEqual({ type: 'next' });
    expect(commandForKey(' ')).toEqual({ type: 'next' });
    expect(commandForKey('ArrowLeft')).toEqual({ type: 'previous' });
    expect(commandForKey('b')).toEqual({ type: 'toggleMode', mode: 'black' });
    expect(commandForKey('Escape')).toEqual({ type: 'setMode', mode: 'live' });
  });

  it('ignores keys with modifiers so menu shortcuts and editing keep working', () => {
    expect(commandForKey('ArrowRight', { meta: true })).toBeNull();
    expect(commandForKey('c', { control: true })).toBeNull();
    expect(commandForKey('x')).toBeNull();
  });
});

describe('IPC schemas', () => {
  it('accepts valid commands and rejects malformed ones', () => {
    expect(PresentationCommandSchema.parse({ type: 'goTo', index: 3 })).toEqual({ type: 'goTo', index: 3 });
    expect(() => PresentationCommandSchema.parse({ type: 'goTo', index: -1 })).toThrow();
    expect(() => PresentationCommandSchema.parse({ type: 'toggleMode', mode: 'live' })).toThrow();
    expect(() => PresentationCommandSchema.parse({ type: 'deleteEverything' })).toThrow();
  });

  it('rejects unknown output config fields', () => {
    expect(OutputConfigPatchSchema.parse({ enabled: true })).toEqual({ enabled: true });
    expect(() => OutputConfigPatchSchema.parse({ role: 'operator' })).toThrow();
    expect(() => OutputConfigPatchSchema.parse({ options: { layout: 'sideways' } })).toThrow();
  });
});
