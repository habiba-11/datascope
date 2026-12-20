// Part 59f: the Evidence Board's place (our own SVG). Changed in Part 74
// (20 Dec 2026, Habiba: "it looks like the Ask room"): the corkboard, the wood
// panel and the plant were the same as in Question Studio. Now it is the room
// where an investigation ENDS: a framed Evidence Card with a red "Checked!"
// stamp (like the child's own card), a trophy shelf (a cup, two medals, a
// rubber stamp) and a purple banner, on purple walls (the rug is under Pip,
// css/scenes.css). A still picture; a few dust specks move.
import { floor, shelf } from './parts.js';

const NAVY = '#17324D';
const PURPLE = '#A596FF';
const GOLD = '#FFC531';
const RED = '#E94B3C';

// A framed Evidence Card on the left wall: a purple header, 3 numbered lines
// (claim, proof, how sure) and the red "Checked!" stamp.
function evidenceCard() {
  const rows = [0, 1, 2].map((i) => `
    <circle cx="30" cy="${62 + i * 30}" r="9" fill="${NAVY}"/>
    <text x="30" y="${67 + i * 30}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="700" font-size="13" fill="#fff">${i + 1}</text>
    <rect x="46" y="${55 + i * 30}" width="${i === 1 ? 110 : 150}" height="14" rx="7" fill="#E6E0FF"/>`).join('');
  return `<g transform="translate(6 108)">
    <rect width="240" height="160" rx="10" fill="#E0A21B" stroke="#8C5B2D" stroke-width="3"/>
    <rect x="10" y="10" width="220" height="140" rx="6" fill="#FFFDF6"/>
    <path d="M10 16 Q10 10 16 10 H224 Q230 10 230 16 V40 H10Z" fill="${PURPLE}"/>
    <text x="22" y="32" font-family="Baloo 2, sans-serif" font-weight="700" font-size="17" fill="${NAVY}">My Evidence Card</text>
    ${rows}
    <g transform="translate(178 122) rotate(-12)">
      <rect x="-44" y="-15" width="88" height="30" rx="8" fill="#fff" stroke="${RED}" stroke-width="3"/>
      <text y="6" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="700" font-size="16" fill="${RED}">Checked!</text>
    </g>
    <g transform="translate(234 58)">
      <path d="M-4 10 L-10 34 L0 28 L6 36 L8 12Z" fill="${RED}" stroke="${NAVY}" stroke-width="1.6"/>
      <circle r="13" fill="${GOLD}" stroke="${NAVY}" stroke-width="2.4"/>
      <circle r="6" fill="#FFE27A"/>
    </g></g>`;
}

// A gold cup with two handles, standing on y = 0.
const TROPHY = `<g transform="translate(46 0)">
  <rect x="-18" y="-10" width="36" height="10" rx="2" fill="#8C5B2D" stroke="${NAVY}" stroke-width="2"/>
  <rect x="-6" y="-24" width="12" height="14" fill="#E0A21B" stroke="${NAVY}" stroke-width="2"/>
  <path d="M-22 -66 H22 Q22 -30 0 -24 Q-22 -30 -22 -66Z" fill="${GOLD}" stroke="${NAVY}" stroke-width="2.4"/>
  <path d="M-22 -60 Q-36 -58 -32 -46 Q-28 -38 -18 -40 M22 -60 Q36 -58 32 -46 Q28 -38 18 -40" fill="none" stroke="${NAVY}" stroke-width="2.4"/>
  <path d="M-12 -58 Q-12 -40 -4 -34" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
  <text y="-44" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="700" font-size="14" fill="${NAVY}">1</text></g>`;

// A medal on its ribbon, leaning on the wall behind the shelf.
const medal = (x, ribbon) => `<g transform="translate(${x} 0)">
  <path d="M-8 -54 L-2 -22 L8 -22 L2 -54Z" fill="${ribbon}" stroke="${NAVY}" stroke-width="1.6"/>
  <path d="M8 -54 L2 -22 L-8 -22 L-2 -54Z" fill="${ribbon}" stroke="${NAVY}" stroke-width="1.6" opacity=".8"/>
  <circle cy="-14" r="13" fill="${GOLD}" stroke="${NAVY}" stroke-width="2.4"/>
  <path d="M0 -21 L2 -16 L7 -16 L3 -13 L5 -8 L0 -11 L-5 -8 L-3 -13 L-7 -16 L-2 -16Z" fill="#fff"/></g>`;

// A rubber stamp (the one that stamps "Checked!").
const STAMP = `<g transform="translate(188 0)">
  <rect x="-20" y="-12" width="40" height="12" rx="3" fill="${RED}" stroke="${NAVY}" stroke-width="2"/>
  <rect x="-6" y="-30" width="12" height="18" fill="#C99443" stroke="${NAVY}" stroke-width="2"/>
  <ellipse cy="-36" rx="14" ry="9" fill="${PURPLE}" stroke="${NAVY}" stroke-width="2.4"/></g>`;

// A tall purple banner (the Conclude colour), hanging from a gold rod in the
// narrow right margin (Part 79: slimmer, in the middle of the gap between the card and the window edge). Part 78 (Habiba: the flag and star were unclear): a
// magnifier (we looked for evidence) and a big tick (we proved it).
function banner() {
  return `<g transform="translate(939 200) scale(.8)">
    <rect x="-17" y="-6" width="34" height="8" rx="4" fill="${GOLD}" stroke="${NAVY}" stroke-width="2"/>
    <path d="M-15 2 H15 V150 L0 136 L-15 150Z" fill="${PURPLE}" stroke="${NAVY}" stroke-width="2.4" stroke-linejoin="round"/>
    <g transform="translate(0 36)">
      <circle r="12" fill="#fff" stroke="${NAVY}" stroke-width="2"/>
      <circle cx="-2" cy="-2" r="5" fill="#D3EEFF" stroke="${NAVY}" stroke-width="2.2"/>
      <path d="M2 2 L7 7" stroke="${NAVY}" stroke-width="3" stroke-linecap="round"/></g>
    <g transform="translate(0 86)">
      <circle r="12" fill="${GOLD}" stroke="${NAVY}" stroke-width="2"/>
      <path d="M-6 0 L-2 5 L7 -5" fill="none" stroke="${NAVY}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
}

export function office() {
  return `
  <rect width="960" height="600" fill="url(#ds-wall-purple)"/>
  <rect y="270" width="960" height="108" fill="#C9BEFF"/>
  <g stroke="${NAVY}" stroke-opacity=".12" stroke-width="2">${Array.from({ length: 10 }, (_, i) => `<path d="M${48 + i * 96} 286 V364"/>`).join('')}</g>
  <rect y="266" width="960" height="7" fill="#fff" opacity=".8"/>
  ${floor(378)}
  ${evidenceCard()}
  ${shelf(14, 352, 220, `${TROPHY}${medal(104, '#38B6FF')}${medal(140, '#4CC26B')}${STAMP}`)}
  ${banner()}`;
}
