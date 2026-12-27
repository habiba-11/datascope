// Puts one of our illustrations in front of a text, where an emoji used to be.
// The text always goes in as plain text, so a child's words can never become code.
import { illustration, ILLUSTRATIONS, installIllustrationStyles } from './illustrations.js';

// Every page imports this file, so the icons' motion styles are added here, once.
// Icons next to words stay still; animate = true only for rewards, headers, hints and Pip.
installIllustrationStyles();

// Our own texts (never a child's words) may name an icon as :name:, e.g. ":crystal-ball: Predict!".
// Only a real icon name counts.
const TOKEN = /:([a-z]+(?:-[a-z]+)*):/g;

// A page may show only some icons (the teacher view keeps only the warning icon,
// js/teacher/calm-icons.js). null = every icon.
let onlyIcons = null;
export function showOnlyIcons(names) { onlyIcons = names ? new Set(names) : null; }
const shown = (name) => !onlyIcons || onlyIcons.has(name);

// Splits a text into parts: { icon } or { text }. No DOM here, so it is tested.
export function iconParts(text) {
  const parts = [];
  let last = 0;
  for (const m of String(text).matchAll(TOKEN)) {
    if (!ILLUSTRATIONS[m[1]]) continue;
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    if (shown(m[1])) parts.push({ icon: m[1] });
    // A hidden icon takes its space with it.
    last = m.index + m[0].length + (shown(m[1]) ? 0 : (text[m.index + m[0].length] === ' ' ? 1 : 0));
  }
  if (last < String(text).length) parts.push({ text: String(text).slice(last) });
  return parts;
}

// The same text with its :name: tokens as icons, as HTML. `animate`: true only for headers, Pip and hints.
export function iconLineHTML(text, animate = false) {
  return iconParts(text).map((p) => (p.icon ? iconHTML(p.icon, '', animate) : p.text)).join('');
}

// The same, into an element (the words go in as plain text).
export function setIconLine(element, text, animate = false) {
  element.replaceChildren(...iconParts(text).map((p) => (p.icon ? iconNode(p.icon, '', animate) : document.createTextNode(p.text))));
}

// The words alone, without the :name: (e.g. for a log or an aria-label).
export function withoutIcons(text) {
  return iconParts(text).filter((p) => p.text).map((p) => p.text).join('').replace(/\s+/g, ' ').trim();
}

// The icon as HTML, for templates that are already HTML (our own words only).
// `label`: say what the icon means, only when no words next to it say it.
export function iconHTML(name, label = '', animate = false) {
  if (!shown(name)) return '';
  return `<span class="ds-icon">${illustration(name, { size: 24, label, animate })}</span>`;
}

// The icon as a page element.
export function iconNode(name, label = '', animate = false) {
  const span = document.createElement('span');
  span.className = 'ds-icon';
  span.innerHTML = illustration(name, { size: 24, label, animate }); // our own SVG, never child text
  return span;
}

// Plain HTML pages (the start page): every <span data-icon="key"></span>
// inside `root` gets that illustration (decorative: words sit next to it).
export function fillIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((span) => {
    if (!shown(span.dataset.icon)) { span.remove(); return; }
    span.classList.add('ds-icon');
    span.innerHTML = illustration(span.dataset.icon, { size: 24, animate: false });
  });
}

// Fills `element` with an icon and a text (the text stays plain text).
export function setIconText(element, name, text, animate = false) {
  if (!shown(name)) { element.textContent = text; return; }
  element.replaceChildren(iconNode(name, '', animate), document.createTextNode(` ${text}`));
}

// ---------- Motion, kept calm ----------

// A reward moment: the icons in `root` do their happy jump after `delay` ms.
// Reduced motion switches every animation off.
export function cheer(root, delay = 0) {
  if (!root) return;
  setTimeout(() => {
    const icons = root.matches?.('svg.ds-illo') ? [root] : [...root.querySelectorAll('svg.ds-illo')];
    icons.forEach(restLater); // a reward wakes the icon for another 8 seconds
    icons.forEach((svg) => svg.classList.add('cheer'));
    setTimeout(() => icons.forEach((svg) => svg.classList.remove('cheer')), 1200);
  }, delay);
}

// Never more than 12 icons moving on one screen. Icons in an open pop-up come first;
// the rest get "ds-calm" (still).
export const MAX_MOVING = 12;

// Which icons may move: the first `max`, pop-up icons first. No DOM here, so it is tested.
export function pickMoving(icons, max = MAX_MOVING) {
  const inPopUp = icons.filter((i) => i.inPopUp);
  const rest = icons.filter((i) => !i.inPopUp);
  return new Set([...inPopUp, ...rest].slice(0, max));
}

// An icon moves for 8 seconds after it appears, then rests. It moves again under the pointer
// or after a tap, and cheer() wakes it. This saves the laptop's battery.
export const MOVE_MS = 8000;
const restTimers = new WeakMap();
function restLater(svg) {
  clearTimeout(restTimers.get(svg));
  svg.classList.remove('ds-rest');
  restTimers.set(svg, setTimeout(() => svg.classList.add('ds-rest'), MOVE_MS));
}

function calmExtras() {
  const icons = [...document.querySelectorAll('svg.ds-illo:not(.still):not(.ds-rest)')]
    .filter((svg) => svg.getClientRects().length) // hidden icons do not count
    .map((svg) => ({ svg, inPopUp: !!svg.closest('dialog, [role="dialog"]') }));
  const moving = pickMoving(icons);
  icons.forEach((icon) => icon.svg.classList.toggle('ds-calm', !moving.has(icon)));
  // Each icon that starts moving gets its 8 seconds (once; cheer() gives more).
  moving.forEach((icon) => { if (!restTimers.has(icon.svg)) restLater(icon.svg); });
}

// Checked again (once per frame at most) whenever the page adds or removes something.
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
  let queued = false;
  const check = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; calmExtras(); });
  };
  // (Also when a panel is shown or hidden, or a pop-up opens: 'hidden' / 'open'.)
  new MutationObserver(check).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
  check();
}
