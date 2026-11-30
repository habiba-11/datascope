// Part 64c: what a child can still find, shown before a new investigation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stillToFind } from '../js/helpers/still-to-find.js';
import { BADGES } from '../js/helpers/badges.js';

const { items } = JSON.parse(readFileSync(new URL('../data/content/wardrobe.json', import.meta.url), 'utf8'));
const patches = (earned) => BADGES.map((b) => ({ ...b, earned: earned.includes(b.id) }));

test('only what is not found yet, at most 3 of each, and how many more', () => {
  const found = stillToFind(patches(['question-fixer']), items, ['explorer', 'party']);
  assert.equal(found.badges.length, 3);
  assert.ok(found.badges.every((b) => b.id !== 'question-fixer'));
  assert.equal(found.moreBadges, BADGES.length - 1 - 3);
  assert.equal(found.things.length, 3);
  assert.ok(found.things.every((i) => !['explorer', 'party'].includes(i.id)));
  assert.equal(found.moreThings, items.length - 2 - 3);
});

test('the things shown come from other badges than the ones shown, when there are enough', () => {
  const starters = items.filter((i) => i.unlock.type === 'starter').map((i) => i.id);
  const { badges, things } = stillToFind(patches([]), items, starters);
  for (const t of things) assert.ok(!badges.some((b) => b.id === t.unlock.ref), t.id);
});

test('everything found: nothing to show', () => {
  const found = stillToFind(patches(BADGES.map((b) => b.id)), items, items.map((i) => i.id));
  assert.deepEqual(found, { badges: [], moreBadges: 0, things: [], moreThings: 0 });
});
