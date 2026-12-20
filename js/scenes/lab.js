// Part 59d: the Graph Lab's place, a bright lab on mint-green walls (our own
// SVG). A still picture; only a few dust specks move.
// Part 79 (Habiba: the lab looked boring and had nothing to do with graphs):
// the window and the beakers are gone. Now the room is full of graphs:
// a big bar chart on grid paper, a "bar graph" built from towers of cubes on
// the shelf, and a small line graph card hanging in the right margin.
// Left out: a pie chart poster (a round chart on the wall looks like a clock,
// and a clock looks like a timer).
import { floor, shelf, plant, STEP_COLOURS } from './parts.js';

const NAVY = '#17324D';

// A big bar chart on grid paper, pinned where the window was.
function chartPoster() {
  const grid = [];
  for (let x = 24; x < 220; x += 16) grid.push(`<path d="M${x} 12 V112"/>`);
  for (let y = 16; y < 112; y += 16) grid.push(`<path d="M14 ${y} H214"/>`);
  const heights = [44, 76, 58, 90, 30];
  const bars = heights.map((h, i) => `<rect x="${34 + i * 36}" y="${104 - h}" width="24" height="${h}" rx="3" fill="${STEP_COLOURS[i]}" stroke="${NAVY}" stroke-width="2.4"/>`).join('');
  return `<g transform="translate(6 132)">
    <rect width="224" height="124" rx="8" fill="#fff" stroke="${NAVY}" stroke-width="2.4"/>
    <g stroke="#B9DCEB" stroke-width="1.2">${grid.join('')}</g>
    ${bars}
    <path d="M22 10 V104 H216" fill="none" stroke="${NAVY}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M17 16 L22 9 L27 16 M209 99 L216 104 L209 109" fill="none" stroke="${NAVY}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="14" cy="-2" r="5" fill="#FF7A6B" stroke="${NAVY}" stroke-width="1.6"/>
    <circle cx="210" cy="-2" r="5" fill="#38B6FF" stroke="${NAVY}" stroke-width="1.6"/></g>`;
}

// Towers of cubes on the shelf: a bar graph you can touch.
function cubeTowers() {
  return [2, 4, 3, 5, 1].map((count, i) => Array.from({ length: count }, (_, j) => `
    <rect x="${18 + i * 42}" y="${-12 - j * 12}" width="24" height="12" rx="2" fill="${STEP_COLOURS[i]}" stroke="${NAVY}" stroke-width="1.8"/>`).join('')).join('');
}

// A small line graph card hanging on a nail in the narrow right margin.
function lineCard() {
  return `<g transform="translate(939 206) scale(.85)">
    <circle cx="0" cy="-40" r="3" fill="#8C5B2D"/>
    <path d="M0 -40 L-11 -26 M0 -40 L11 -26" stroke="#8C5B2D" stroke-width="1.6"/>
    <rect x="-15" y="-28" width="30" height="40" rx="4" fill="#fff" stroke="${NAVY}" stroke-width="2"/>
    <path d="M-10 -22 V6 H11" fill="none" stroke="${NAVY}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M-7 0 L-2 -8 L3 -4 L9 -16" fill="none" stroke="#4CC26B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="#4CC26B" stroke="${NAVY}" stroke-width="1"><circle cx="-7" cy="0" r="2.4"/><circle cx="-2" cy="-8" r="2.4"/><circle cx="3" cy="-4" r="2.4"/><circle cx="9" cy="-16" r="2.4"/></g></g>`;
}

export function lab() {
  return `
  <rect width="960" height="600" fill="url(#ds-wall-mint)"/>
  <rect y="270" width="960" height="108" fill="#9FD9AE"/>
  <rect y="266" width="960" height="7" fill="#fff" opacity=".8"/>
  ${floor(378, 'ds-floor-mint')}
  ${chartPoster()}
  ${shelf(8, 330, 232, cubeTowers())}
  ${plant(900, 372, 1.1)}
  ${lineCard()}`;
}
