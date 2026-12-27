// Pip's pointers: the first time a helper (Hint, Maths recap, My findings) appears in a room,
// an arrow points at it with a short "when to use me" line. js/helper-pointer.js shows them.

// Each helper's "when to use me" line. `whenWords` is for the games scenario
// (no numbers there, only the mode).
export const HELPERS = {
  hint: { when: 'Stuck? Tap me for ideas.' },
  recap: { when: 'Forgot mean, median, mode or range? Tap me.', whenWords: 'Forgot what the mode is? Tap me.' },
  findings: { when: 'See what you found so far.' },
};

// Which helper a button is, from its words ("Need a hint?", "Show me examples",
// "Maths recap", "My findings"), or null. Both hint buttons are the 'hint' helper.
export function helperId(text) {
  if (/recap/i.test(text)) return 'recap';
  if (/findings/i.test(text)) return 'findings';
  if (/hint|example/i.test(text)) return 'hint';
  return null;
}

export function whenLine(id, kind = 'number') {
  const helper = HELPERS[id];
  return (kind === 'category' && helper.whenWords) || helper.when;
}

// Where the arrow goes for a button at `rect`: under it pointing up, above it near the bottom,
// or beside it pointing left when there is room on the right. `room`: the space it needs.
export const SIDE_ROOM = 300;

export function pointerSpot(rect, height, room = 120, width = 0) {
  if (width && rect.left + rect.width + SIDE_ROOM <= width) {
    return { x: rect.left + rect.width + 6, y: rect.top + (rect.bottom - rect.top) / 2, dir: 'left' };
  }
  const x = rect.left + rect.width / 2;
  if (rect.bottom + room <= height) return { x, y: rect.bottom + 6, dir: 'up' };
  return { x, y: rect.top - 6, dir: 'down' };
}
