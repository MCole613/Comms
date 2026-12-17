import type { PresentationCommand } from './schemas';

/**
 * Bare-key presentation shortcuts, shared by the operator renderer and by the
 * main process (for keys pressed while an output window has focus).
 */
export const KEY_BINDINGS: ReadonlyArray<{ keys: string[]; command: PresentationCommand; hint: string }> = [
  { keys: ['ArrowRight', 'ArrowDown', 'PageDown', ' '], command: { type: 'next' }, hint: '→ / Space' },
  { keys: ['ArrowLeft', 'ArrowUp', 'PageUp'], command: { type: 'previous' }, hint: '←' },
  { keys: ['b', 'B', '.'], command: { type: 'toggleMode', mode: 'black' }, hint: 'B' },
  { keys: ['c', 'C', 'F2'], command: { type: 'toggleMode', mode: 'clear' }, hint: 'C' },
  { keys: ['l', 'L', 'F3'], command: { type: 'toggleMode', mode: 'logo' }, hint: 'L' },
  { keys: ['Escape'], command: { type: 'setMode', mode: 'live' }, hint: 'Esc' },
];

export function commandForKey(
  key: string,
  modifiers: { meta?: boolean; control?: boolean; alt?: boolean } = {},
): PresentationCommand | null {
  if (modifiers.meta || modifiers.control || modifiers.alt) return null;
  for (const binding of KEY_BINDINGS) {
    if (binding.keys.includes(key)) return binding.command;
  }
  return null;
}

export function hintFor(command: PresentationCommand): string {
  return (
    KEY_BINDINGS.find((b) => JSON.stringify(b.command) === JSON.stringify(command))?.hint ?? ''
  );
}
