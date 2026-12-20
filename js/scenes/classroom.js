// Part 59a: the Data Hub's place, a classroom (our own SVG, after
// docs/design/datascope-rooms-ui.html). Drawn on a 960 x 600 stage; the
// window and the floor are on the left, where Sara and Pip stand.
// It is a still picture: the only things that move are the dust specks
// (separate small elements, see `ambient` in js/scenes/index.js).
// Left out on purpose: the sun (Round 4 rule), a ticking clock (it looks
// like a timer), the blur filters (slow on school laptops) and the wall
// posters (they sat right behind the step bar's words).
import { floor, STAGE } from './parts.js';

const NAVY = '#17324D';

function windowWithCurtains() {
  const bushes = Array.from({ length: 9 }, (_, i) => `<circle cx="${50 + i * 30}" cy="${214 + (i % 3) * 5}" r="${12 + (i % 3) * 3}" fill="#6DBB88"/>`).join('');
  return `
  <rect x="38" y="62" width="266" height="196" fill="url(#ds-win-sky)"/>
  <g fill="#fff" opacity=".9"><ellipse cx="120" cy="104" rx="35" ry="9"/><circle cx="105" cy="99" r="11"/><circle cx="123" cy="93" r="14"/></g>
  <path d="M38 210 Q100 170 170 200 T304 190 V258 H38Z" fill="#B9E3C8"/>
  <path d="M38 232 Q120 206 200 226 T304 222 V258 H38Z" fill="#8FD0A5"/>${bushes}
  <path d="M38 62 V258 M304 62 V258 M171 62 V258 M38 160 H304" stroke="#fff" stroke-width="9"/>
  <rect x="34" y="58" width="274" height="204" fill="none" stroke="#fff" stroke-width="10"/>
  <rect x="34" y="58" width="274" height="204" fill="none" stroke="${NAVY}" stroke-width="2" opacity=".15"/>
  <path d="M42 66 L120 66 L60 160Z" fill="#fff" opacity=".22"/>
  <rect x="22" y="262" width="298" height="14" rx="3" fill="url(#ds-wood-top)"/>
  <rect x="22" y="274" width="298" height="4" fill="${NAVY}" opacity=".15"/>
  <path d="M30 56 H66 Q74 150 60 262 H30Z" fill="url(#ds-curtain)"/>
  <path d="M276 56 H312 V262 H282 Q268 150 276 56Z" fill="url(#ds-curtain)"/>
  <path d="M66 150 Q80 160 66 172 M276 150 Q262 160 276 172" stroke="#FFC531" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M30 52 H312" stroke="#8C5B2D" stroke-width="7" stroke-linecap="round"/>
  <g transform="translate(236 226)">
    <path d="M0 8 L36 8 L31 36 L5 36Z" fill="#E2735A"/>
    <path d="M5 8 Q-14 -16 4 -26 Q10 -4 18 4Z M18 6 Q10 -30 30 -32 Q30 -6 22 6Z M22 6 Q36 -22 54 -14 Q44 0 24 8Z" fill="#4CC26B" stroke="#2F8A4A" stroke-width="1.4"/>
  </g>`;
}

function whiteboard() {
  const pens = [['#FF7A6B', 470], ['#38B6FF', 500], ['#4CC26B', 530], [NAVY, 560]]
    .map(([colour, x]) => `<rect x="${x}" y="258" width="22" height="8" rx="3" fill="${colour}"/>`).join('');
  return `
  <rect x="396" y="62" width="500" height="206" rx="9" fill="#C4CFDA" stroke="#8A9BAD" stroke-width="2"/>
  <rect x="404" y="70" width="484" height="190" rx="4" fill="url(#ds-board)"/>
  <path d="M420 70 L470 70 L404 190 L404 150Z" fill="#fff" opacity=".6"/>
  <path d="M700 70 L730 70 L630 260 L600 260Z" fill="#fff" opacity=".35"/>
  <rect x="440" y="266" width="420" height="10" rx="3" fill="#B0BEC9" stroke="#8A9BAD" stroke-width="1.5"/>${pens}`;
}

// Part 78 (Habiba: the Data Hub looked bare): survey things where the card
// does not hide them. On the window sill a vote box (an answer card going in),
// a clipboard with ticks and a pencil cup; vote jars under the window (Part 79);
// a checklist hanging in the right margin. Only in the room, not the story.
const TICK = (x, y) => `<path d="M${x} ${y} l3 3 l6 -6" fill="none" stroke="#2F8A4A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;

// Three glass vote jars on a little wall shelf, filled to different levels
// with balls in the jar's colour: each ball is one answer (Part 79, Habiba
// did not like the tally chart here).
function voteJars() {
  return [['#FF7A6B', 6], ['#38B6FF', 9], ['#4CC26B', 4]].map(([colour, n], i) => {
    const x = 32 + i * 58;
    const balls = Array.from({ length: n }, (_, k) => `<circle cx="${x + 10 + (k % 3) * 10}" cy="${330 - Math.floor(k / 3) * 9}" r="4.6" fill="${colour}" stroke="${NAVY}" stroke-width="1.2"/>`).join('');
    return `<rect x="${x}" y="294" width="40" height="42" rx="9" fill="#F4FBFF" fill-opacity=".7" stroke="${NAVY}" stroke-width="2"/>${balls}
    <path d="M${x + 7} 302 V326" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <rect x="${x + 4}" y="287" width="32" height="9" rx="3" fill="${colour}" stroke="${NAVY}" stroke-width="1.8"/>`;
  }).join('') + `<rect x="22" y="336" width="190" height="8" rx="3" fill="url(#ds-wood-top)" stroke="#8C5B2D" stroke-width="1.4"/>`;
}

function surveyThings() {
  const checklist = [0, 1, 2].map((i) => `<rect x="-11" y="${-14 + i * 12}" width="8" height="8" rx="1.5" fill="#fff" stroke="${NAVY}" stroke-width="1.4"/>${i < 2 ? TICK(-10, -10 + i * 12) : ''}<path d="M1 ${-10 + i * 12} H12" stroke="#9AA8B6" stroke-width="2" stroke-linecap="round"/>`).join('');
  return `
  <g transform="translate(74 262)">
    <rect x="8" y="-46" width="24" height="30" rx="2" fill="#fff" stroke="${NAVY}" stroke-width="1.6" transform="rotate(-8 20 -30)"/>
    ${TICK(15, -36)}
    <rect x="0" y="-30" width="42" height="30" rx="4" fill="#38B6FF" stroke="${NAVY}" stroke-width="2"/>
    <rect x="8" y="-31" width="26" height="4" rx="2" fill="${NAVY}"/>
    <circle cx="21" cy="-13" r="7" fill="#fff" stroke="${NAVY}" stroke-width="1.4"/>${TICK(17, -14)}</g>
  <g transform="translate(132 262) rotate(-7)">
    <rect x="0" y="-44" width="30" height="42" rx="4" fill="#C98B50" stroke="${NAVY}" stroke-width="1.8"/>
    <rect x="4" y="-38" width="22" height="32" rx="2" fill="#fff"/>
    <rect x="9" y="-47" width="12" height="7" rx="2" fill="#B0BEC9" stroke="${NAVY}" stroke-width="1.4"/>
    ${TICK(7, -31)}${TICK(7, -21)}${TICK(7, -11)}
    <path d="M17 -30 H23 M17 -20 H23 M17 -10 H23" stroke="#9AA8B6" stroke-width="2" stroke-linecap="round"/></g>
  <g transform="translate(176 262)">
    <path d="M3 -14 L6 -40 M10 -14 L12 -44 M16 -14 L19 -38" stroke-width="4" stroke-linecap="round" stroke="#FFC531"/>
    <path d="M10 -14 L12 -44" stroke="#FF7A6B" stroke-width="4" stroke-linecap="round"/>
    <path d="M0 -18 H22 L20 0 H2Z" fill="#A596FF" stroke="${NAVY}" stroke-width="1.8" stroke-linejoin="round"/></g>
  ${voteJars()}
  <g transform="translate(939 210) scale(.85)">
    <circle cx="0" cy="-40" r="3" fill="#8C5B2D"/>
    <path d="M0 -40 L-12 -24 M0 -40 L12 -24" stroke="#8C5B2D" stroke-width="1.6"/>
    <rect x="-17" y="-26" width="34" height="46" rx="4" fill="#C98B50" stroke="${NAVY}" stroke-width="1.8"/>
    <rect x="-13" y="-20" width="26" height="36" rx="2" fill="#fff"/>
    ${checklist}</g>`;
}

// `area`: the edges to draw to (STAGE, or wider in the story).
// `look` (Part 77): the wall and wainscot gradients; the Data Hub uses the
// Collect blue ones, the story keeps the cream classroom.
export function classroom(area = STAGE, look = { wall: 'ds-wall', wains: 'ds-wains', survey: false }) {
  const { x0, x1, y0, y1 } = area;
  const width = x1 - x0;
  return `
  <rect x="${x0}" y="${y0}" width="${width}" height="${y1 - y0}" fill="url(#${look.wall})"/>
  <rect x="${x0}" y="262" width="${width}" height="112" fill="url(#${look.wains})"/>
  <rect x="${x0}" y="258" width="${width}" height="7" fill="#fff" opacity=".85"/>
  ${floor(372, 'ds-floor', area)}
  ${windowWithCurtains()}
  <path d="M60 262 L300 262 L690 520 L330 520Z" fill="url(#ds-beam)" opacity=".5"/>
  ${whiteboard()}
  ${look.survey ? surveyThings() : ''}`;
}
