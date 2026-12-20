// Part 59c: the Question Studio's place, a warm study (our own SVG, after
// docs/design/datascope-rooms-ui.html): a pinboard with sticky notes and red
// string, bookshelves with a magnifying glass, and a plant. A still picture; only a few
// specks of dust float. The mockup's hanging lamp was left out: it sat in the
// top bar, between the logo and the step bar.
// The notes carry question words only (no "8 h" as in the mockup: it would
// hint at the sleep answer before the child has picked a question).
import { floor, shelf, plant, bookRow } from './parts.js';

const NAVY = '#17324D';
const NOTES = [
  [18, 20, '#FFE27A', -4, '?'],
  [96, 16, '#FF9ACB', 3, 'Why?'],
  [160, 30, '#9ED8FF', -2, 'How?'],
  [30, 84, '#C9F2B5', 4, 'When?'],
  [112, 86, '#FFD0A8', -3, 'Who?'],
];

// The pinboard sits on the left wall, above Sara and Pip.
function pinboard() {
  const notes = NOTES.map(([x, y, colour, turn, word]) => `<g transform="translate(${x} ${y}) rotate(${turn})">
    <rect width="58" height="48" fill="${colour}" stroke="${NAVY}" stroke-opacity=".35" stroke-width="1.6"/>
    <circle cx="29" cy="6" r="4.6" fill="#E94B3C"/>
    <text x="29" y="34" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="700" font-size="${word.length > 4 ? 15 : 17}" fill="${NAVY}">${word}</text></g>`).join('');
  return `<g transform="translate(6 112)">
    <rect width="236" height="150" rx="8" fill="#C99443" stroke="#8C5B2D" stroke-width="3"/>
    <rect x="8" y="8" width="220" height="134" fill="url(#ds-cork)"/>${notes}
    <path d="M60 50 Q90 70 120 40 T190 66" stroke="#E94B3C" stroke-width="2" fill="none" stroke-dasharray="4 3"/></g>`;
}

// Part 69 (30 Nov 2026, Habiba): a detective's magnifying glass leaning on the
// books (it was a globe, which looked like a ball): a brass rim, glass with a
// shine, a brass collar and a wooden handle that stands on the shelf.
const MAGNIFIER = `<g transform="translate(186 0)">
  <ellipse cx="46" cy="0" rx="13" ry="2.4" fill="${NAVY}" opacity=".22"/>
  <g transform="rotate(-38 46 -3)">
    <path d="M42.4 -20 L41 -3.4 Q46 1.4 51 -3.4 L49.6 -20Z" fill="#8C4F24" stroke="#5E3214" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M44.4 -18 L43.4 -5" stroke="#D39A62" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M41.8 -24 H50.2 L49.8 -18 H42.2Z" fill="#E8B53A" stroke="#8A5A12" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M42.4 -21 H49.6" stroke="#FFF1B0" stroke-width="1.2"/>
    <circle cx="46" cy="-38" r="13" fill="#DDF2FF"/>
    <path d="M35 -32 A13 13 0 0 0 57 -32 A16 16 0 0 1 35 -32Z" fill="#9CCBEA" opacity=".8"/>
    <path d="M37.6 -42 A9.4 9.4 0 0 1 46 -47.4" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="36.8" cy="-37.4" r="1.4" fill="#fff"/>
    <circle cx="46" cy="-38" r="14" fill="none" stroke="#8A5A12" stroke-width="5"/>
    <circle cx="46" cy="-38" r="14" fill="none" stroke="#E8B53A" stroke-width="3"/>
    <path d="M33.4 -44 A14 14 0 0 1 46 -52" stroke="#FFF1B0" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  </g></g>`;

export function studio() {
  return `
  <rect width="960" height="600" fill="url(#ds-wall-coral)"/>
  <rect y="270" width="960" height="108" fill="#FFB9AD"/>
  <g stroke="#17324D" stroke-opacity=".12" stroke-width="2">${Array.from({ length: 10 }, (_, i) => `<path d="M${48 + i * 96} 286 V364"/>`).join('')}</g>
  <rect y="266" width="960" height="7" fill="#fff" opacity=".8"/>
  ${floor(378)}
  ${pinboard()}
  ${shelf(8, 318, 250, bookRow(15, 8, 52))}
  ${shelf(8, 364, 250, bookRow(11, 12, 42) + MAGNIFIER)}
  ${plant(900, 372, 1.2)}`;
}
