// The action bar under the task card: Back on the left, the one green main button on the right.
// mountShell() makes the empty bar; each room fills it with setupActionBar().
import { setIconLine, withoutIcons } from './icon-text.js';

// back: { label, href } or { label, onClick }, or null. hint: a button from prompts.js, or null.
// Returns { setPrimary, setBack }, so the room can change the buttons later.
export function setupActionBar({ back = null, hint = null, primary }) {
  const bar = document.getElementById('action-bar');
  bar.innerHTML = `
    <div class="action-left"></div>
    <div class="action-right"><button class="btn btn-main action-primary" id="action-primary" type="button"></button></div>`;
  const left = bar.querySelector('.action-left');
  const right = bar.querySelector('.action-right');
  const primaryBtn = bar.querySelector('#action-primary');
  let onPrimary = null;
  primaryBtn.addEventListener('click', () => onPrimary && onPrimary());

  function setBack(options) {
    left.innerHTML = '';
    if (!options) return;
    const el = document.createElement(options.href ? 'a' : 'button');
    el.className = 'btn btn-quiet';
    el.textContent = `← ${options.label || 'Back'}`;
    if (options.href) el.href = options.href;
    else {
      el.type = 'button';
      el.addEventListener('click', options.onClick);
    }
    left.append(el);
  }

  // label: what happens next. enabled: false shows `whyDisabled` on the button instead.
  // ready: true gives the button a small hop and a ring, once the task is ready.
  function setPrimary({ label, enabled = true, whyDisabled = '', onClick = null, ready = false }) {
    // The main button shows words only (no icons).
    setIconLine(primaryBtn, withoutIcons(enabled || !whyDisabled ? label : whyDisabled));
    primaryBtn.disabled = !enabled;
    primaryBtn.classList.toggle('m-nudge', enabled && ready);
    onPrimary = onClick;
  }

  // The Hint button of the task on screen (or null for none).
  let hintBtn = null;
  // The Hint button goes right under the question; a page without a hint slot keeps it in the bar.
  function setHint(button) {
    if (hintBtn) hintBtn.remove();
    hintBtn = button;
    if (!button) return;
    button.classList.add('btn-secondary');
    const slot = [...document.querySelectorAll('.hint-list-slot')].find((s) => s.offsetParent !== null);
    if (slot) slot.prepend(button);
    else right.prepend(button);
  }

  setBack(back);
  setHint(hint);
  setPrimary(primary);
  return { setPrimary, setBack, setHint, primaryButton: primaryBtn };
}

