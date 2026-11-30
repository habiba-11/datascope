// Shell layer (Part 64c, 30 Nov 2026, Habiba): before a new investigation, a
// pop-up shows the badges and the Wardrobe things this child has not found
// yet, with how to find them. The rules: helpers/still-to-find.js (tested).
import { openModal } from './modal.js';
import { patchSVG } from './badge-art.js';
import { iconHTML } from './icon-text.js';
import { backpack, earnedPatches } from './helpers/badges.js';
import { availableItems, finishedSteps } from './helpers/wardrobe.js';
import { stillToFind } from './helpers/still-to-find.js';
import { loadWardrobeItems, itemPicture } from './wardrobe.js';
import { readLog, logEvent } from './helpers/log.js';
import { getExplorerCode, getAllProgress } from './storage/save.js';
import { FEATURES } from './config.js';

// One card: the picture, its name (with a lock), and how to find it.
function cardHTML(picture, name, how) {
  return `<li class="find-card">
    <span class="find-picture">${picture}</span>
    <strong class="find-name">${iconHTML('lock')} ${name}<span class="sr-only"> (not found yet)</span></strong>
    <span class="find-how">${how}</span>
  </li>`;
}

function sectionHTML(title, cards, more, where) {
  if (!cards.length) return '';
  return `<h3 class="find-title">${title}</h3>
    <ul class="find-grid">${cards.join('')}</ul>
    ${more ? `<p class="find-more">And ${more} more in ${where}.</p>` : ''}`;
}

// Resolves with true to go on, or false when the child closes it (stays here).
// Nothing left to find: it does not open.
export async function showStillToFind() {
  const code = getExplorerCode();
  const items = FEATURES.wardrobe ? await loadWardrobeItems().catch(() => []) : [];
  const open = availableItems(items, earnedPatches(readLog(), code), finishedSteps(getAllProgress()));
  const { badges, moreBadges, things, moreThings } = stillToFind(backpack(readLog(), code), items, open);
  if (!badges.length && !things.length) return true;

  const body = document.createElement('div');
  body.className = 'find';
  // Our own words and drawings only: nothing a child typed goes in here.
  body.innerHTML = `
    <p class="find-hello">A new question is a new chance to find these!</p>
    ${sectionHTML('Badges to find', badges.map((b) => cardHTML(patchSVG(b, true), b.name, b.how)), moreBadges, 'My badges')}
    ${sectionHTML("Pip's Wardrobe: things to find", things.map((i) => cardHTML(itemPicture(i), i.name, i.hint)), moreThings, "Pip's Wardrobe")}`;
  logEvent('shell', 'still-to-find-seen', { badges: badges.map((b) => b.id), things: things.map((i) => i.id) });
  const choice = await openModal({
    icon: 'map',
    title: 'What can you find next?',
    accent: 'plan',
    className: 'find-modal',
    body,
    buttons: [{ label: 'Pick a question →', value: 'go', main: true }],
  });
  return choice === 'go';
}
