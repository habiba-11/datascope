// A button that needs two taps (the first shows `warning`, a second within 4 s runs `action`),
// so nothing is lost by accident.
import { setIconLine } from '../icon-text.js';
export function twoTapButton(button, warning, action) {
  // The label's own parts (an icon and words), restored as they were.
  const normal = [...button.childNodes].map((n) => n.cloneNode(true));
  const restore = () => button.replaceChildren(...normal.map((n) => n.cloneNode(true)));
  let armed = false;
  button.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      setIconLine(button, warning);
      setTimeout(() => {
        armed = false;
        restore();
      }, 4000);
      return;
    }
    armed = false;
    restore();
    action();
  });
}
