// Arrow keys in a group of choice cards (role="radiogroup"): returns the new index, or null.
// Right/Down = next, Left/Up = previous (wrapping round), Home/End = first/last.
export function nextIndex(key, index, count) {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
