// What a child can still find (badges and Wardrobe things), shown when a new investigation starts.

// `patches`: backpack() of badges.js; `items`: Pip's Wardrobe things; `openIds`: the ones this child may wear.
// `max`: at most this many of each are shown.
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
