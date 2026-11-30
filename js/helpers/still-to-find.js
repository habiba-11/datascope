// Layer 3 (Part 64c, 30 Nov 2026, Habiba): what a child can still find. Shown
// when they start a new investigation, so a new question has a goal. Pure, so
// it is tested in Node (tests/still-to-find.test.js). Only this child's own
// things: no comparing, no hurry.

// `patches`: backpack() of helpers/badges.js (every badge, earned true / false).
// `items`: Pip's Wardrobe things; `openIds`: the ones this child may wear.
// `max`: at most this many of each are shown, so the pop-up stays calm.
export function stillToFind(patches, items, openIds, max = 3) {
  const lockedBadges = patches.filter((b) => !b.earned);
  const badges = lockedBadges.slice(0, max);
  const shownIds = badges.map((b) => b.id);
  // Things another badge opens come first, so the two lists give different ideas.
  const lockedItems = items.filter((i) => !openIds.includes(i.id));
  const sameAsBadge = (i) => i.unlock.type === 'badge' && shownIds.includes(i.unlock.ref);
  const ordered = [...lockedItems.filter((i) => !sameAsBadge(i)), ...lockedItems.filter(sameAsBadge)];
  return {
    badges,
    moreBadges: lockedBadges.length - badges.length,
    things: ordered.slice(0, max),
    moreThings: Math.max(0, ordered.length - max),
  };
}
