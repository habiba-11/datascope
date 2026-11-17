// Layer 3: badges reward good REASONING, never speed (architecture row 9, Papers 26, 30).
// Badges are worked out from the reasoning log itself, so the count can never
// disagree with what the child actually did.

// Which reasoning moment (if any) a log entry shows. Returns a key, or null.
// The key makes each moment count once: rating the same spinner twice, or
// solving the same task again, does not earn a second badge.
//
// A suggested answer kept word for word (answerSource 'hint') is not the child
// explaining, so it earns no "you explained" badge; own words and an edited hint
// do. Older entries have no source: nothing could be tapped then, so they count.
// Stars are different: a hint never costs a star (helpers/feedback.js).
const ownWords = (source) => source !== 'hint';

export function badgeKey(entry) {
  switch (entry.type) {
    case 'certainty':
      return entry.reason && ownWords(entry.answerSource) ? `why:${entry.device}` : null;
    case 'revision':
      return entry.changed && entry.reason ? 'changed-mind' : null;
    case 'meaning-task':
      return entry.result === 'correct' || entry.result === 'after-hint' ? `task:${entry.task}` : null;
    case 'reflection':
      // "What does this graph NOT tell you?" with a real answer (not one or two letters).
      return entry.prompt === 'not-tell' && entry.text && entry.text.length >= 10 && ownWords(entry.answerSource)
        ? `not-tell:${entry.scenarioId}`
        : null;
    case 'claim':
      return entry.because && entry.certaintyReason ? `claim:${entry.scenarioId}` : null;
    default:
      return null;
  }
}

// All badge keys a child (by code) has earned in the log.
export function earnedBadges(entries, code) {
  const keys = new Set();
  for (const entry of entries) {
    if (entry.code !== code) continue;
    const key = badgeKey(entry);
    if (key) keys.add(key);
  }
  return keys;
}

// The five kinds of badge. Each one names a kind of good thinking, and says
// where to find it, so the shelf shows children what good reasoning looks like.
// `id` is the start of the badge key ("why:Fair coin" -> "why").
export const BADGE_TYPES = [
  { id: 'why', icon: 'wizard-hat', name: 'Why-Wizard', earnedFor: 'You explained WHY something is likely or unlikely.', where: ':die: Chance Lab: rate a chance and say why.' },
  { id: 'changed-mind', icon: 'repeat', name: 'Mind-Changer', earnedFor: 'You changed your mind because of the evidence.', where: ':numbers: Number Lab: after you check the data, change your guess and say why.' },
  { id: 'task', icon: 'numbers', name: 'Number Cracker', earnedFor: 'You worked out what the data really means.', where: ':numbers: Number Lab: solve a puzzle (using a hint is fine!).' },
  { id: 'not-tell', icon: 'magnifier', name: 'Graph Skeptic', earnedFor: 'You spotted what a graph can NOT tell us.', where: ':chart: Graph Lab: say what the graph can NOT tell us.' },
  { id: 'claim', icon: 'medal', name: 'Data Detective', earnedFor: 'You made a claim with evidence and said how sure you are.', where: ':flag: Evidence Board: finish your Evidence Card.' },
];

// Which kind of badge a key belongs to (or undefined).
export function badgeType(key) {
  return BADGE_TYPES.find((type) => type.id === key.split(':')[0]);
}

// Every kind of badge, with how many times this child earned it (0 = still to find).
export function badgeShelf(keys) {
  return BADGE_TYPES.map((type) => ({
    ...type,
    count: [...keys].filter((key) => badgeType(key) === type).length,
  }));
}

// Explorer levels (Paper 30: levels). They only go up with badges, so a child
// levels up by reasoning, never by speed. Since Part 21b the child's level
// counts badge patches (12, see BADGES below); the thesis `level` column still
// counts reasoning moments. There are 19 moments in all: 4 devices,
// 1 change of mind, 6 Number Lab puzzles (build-mean, find-mias-mistake,
// real-life-mode, real-life-median, why-no-mean, compare-range; which ones a
// child meets depends on the scenario), 4 graphs, 4 claim cards.
export const LEVELS = [
  { min: 0, icon: 'chick', name: 'Rookie Explorer' }, // icon: an illustration name (Part 54g)
  { min: 2, icon: 'magnifier', name: 'Junior Detective' },
  { min: 5, icon: 'medal', name: 'Super Detective' },
  { min: 9, icon: 'trophy', name: 'Master Detective' },
];

// The child's level for a number of badges, plus the next level (null at the top).
export function levelFor(count) {
  const index = LEVELS.findLastIndex((level) => count >= level.min);
  return { ...LEVELS[index], next: LEVELS[index + 1] || null };
}

// What Pip says when a badge is earned: it names the reasoning, not the speed.
export function badgeMessage(entry) {
  switch (entry.type) {
    case 'certainty':
      return 'Great reasoning! You explained WHY. :star:';
    case 'revision':
      return 'You changed your mind because of the evidence. That\'s what scientists do! :star:';
    case 'meaning-task':
      return entry.result === 'after-hint'
        ? 'You used the hint and worked it out! :star:'
        : 'You worked it out! :star:';
    case 'reflection':
      return 'Smart thinking! You spotted what the graph can\'t tell us. :star:';
    case 'claim':
      return 'Claim + evidence + how sure: a real data detective! :star:';
    default:
      return 'Great thinking! :star:';
  }
}

// How far the child is from their level to the next one, 0 to 100 (100 at
// the top level). Drawn as the bar under the badge counter (Part 21b).
export function levelProgress(count) {
  const level = levelFor(count);
  if (!level.next) return 100;
  return Math.round((100 * (count - level.min)) / (level.next.min - level.min));
}

// ---------------------------------------------------------------------------
// Badge patches (Part 21b, docs/design/badges-spec.md). Each patch is earned
// ONCE per child code and shown in the "My Explorer Backpack". The 5 kinds
// above keep their ids (why, changed-mind, task, not-tell, claim); 7 patches
// are new. The "moments" above stay as they are: the thesis columns `badges`
// and `level` (helpers/thesis.js) still count moments.
//
// Every rule looks only at the log, and only at reasoning moves (guessing
// first, explaining, changing your mind, using evidence). Never at speed.
// `color` is a room colour name from css/theme.css; `icon` is in js/icons.js.

// A typed answer that explains: it says "because" (or "so") and is more than a word or two.
export function explains(text) {
  return typeof text === 'string' && text.trim().length >= 10 && /\b(because|so)\b/i.test(text);
}

// An answer typed into a "why" box: the box already asks why (its label says
// "because", "Why do you think so?" or "Why are you that sure?"), so a real
// answer (10+ characters) explains, with or without the word "because".
// (16 Nov 2026, badge audit: children typed only the reason after the printed
// "because", so the change-my-guess, Chance Lab and How sure answers never counted.)
const whyAnswer = (text) => typeof text === 'string' && text.trim().length >= 10;

// How many of the child's answers explain, one per question (typing the same
// answer again does not count twice). The claim card's "because" box counts:
// the card reads "I think ... because ...". Only the child's own or edited words.
// 18 Nov 2026 (Habiba: "this badge doesn't get unlocked even if I did the
// task"): the badge says "Explain 3 answers in your own words", so the Graph
// Lab answers count like every other written answer (10+ characters); before,
// they needed the word "because" or "so". A tapped example kept word for word
// still never counts.
function becauseAnswers(entries) {
  const keys = new Set();
  for (const e of entries) {
    if (e.type === 'reflection' && whyAnswer(e.text) && ownWords(e.answerSource)) keys.add(`reflection:${e.scenarioId}:${e.prompt}`);
    if (e.type === 'certainty' && whyAnswer(e.reason) && ownWords(e.answerSource)) keys.add(`certainty:${e.device}`);
    if (e.type === 'revision' && e.changed && whyAnswer(e.reason) && ownWords(e.answerSource)) keys.add(`revision:${e.scenarioId}`);
    if (e.type === 'claim' && whyAnswer(e.because) && ownWords(e.becauseSource)) keys.add(`claim-because:${e.scenarioId}`);
    if (e.type === 'claim' && whyAnswer(e.certaintyReason) && ownWords(e.certaintyReasonSource)) keys.add(`claim-sure:${e.scenarioId}`);
  }
  return keys.size;
}

const phaseDone = (entries, phase) => entries.some((e) => e.type === 'phase-complete' && e.phase === phase);
const solved = (e) => e.type === 'meaning-task' && (e.result === 'correct' || e.result === 'after-hint');
const hasMoment = (entries, start) => entries.some((e) => (badgeKey(e) || '').startsWith(start));

// Tested the same coin, dice or spinner with two different numbers of tries
// (10, 50 or 500), so the child can compare a smaller and a bigger test.
// (16 Nov 2026, badge audit: it needed exactly 10 AND 500, but Chance Lab is
// finished after one test, so 10 + 50 or 50 + 500 earned nothing.)
function testedSmallAndBig(entries) {
  const sizes = {};
  for (const e of entries) {
    if (e.type !== 'trials') continue;
    if (!sizes[e.device]) sizes[e.device] = new Set();
    sizes[e.device].add(e.trials);
  }
  return Object.values(sizes).some((s) => s.size >= 2);
}

export const BADGES = [
  {
    id: 'question-fixer', name: 'Question Fixer', phase: 'Ask', color: 'ask', icon: 'question',
    why: 'You fixed a confusing question. Clear questions get clear answers!',
    how: 'Fix a question that is not clear.',
    // Ask is only done when both fix-it questions pass the checker.
    rule: (entries) => phaseDone(entries, 'ask'),
  },
  {
    id: 'brave-guesser', name: 'Brave Guesser', phase: 'Plan', color: 'plan', icon: 'crystal-ball',
    why: 'You made a guess before looking. Scientists guess first, then check!',
    how: 'Make a guess before you see the data.',
    rule: (entries) => entries.some((e) => e.type === 'prediction'),
  },
  {
    id: 'data-collector', name: 'Data Collector', phase: 'Collect', color: 'collect', icon: 'clipboard',
    why: 'You asked the whole pretend class. More answers, better evidence!',
    how: 'Ask the whole pretend class.',
    // Collect is only done when the survey is complete (both classes for reading).
    rule: (entries) => phaseDone(entries, 'collect'),
  },
  {
    id: 'graph-explorer', name: 'Graph Explorer', phase: 'Explore', color: 'explore', icon: 'chart',
    why: 'You tried two kinds of graphs. Each one shows something new!',
    how: 'Try 2 different graphs.',
    rule: (entries) => entries.some((e) => e.type === 'chart-switch' && e.chartType !== e.from),
  },
  {
    id: 'not-tell', name: 'Graph Skeptic', phase: 'Explore', color: 'explore', icon: 'magnifier',
    why: 'You spotted what a graph can NOT tell us.',
    how: 'Say in your own words what the graph can NOT tell us.',
    rule: (entries) => hasMoment(entries, 'not-tell:'),
  },
  {
    id: 'middle-finder', name: 'Centre Finder', phase: 'Explore', color: 'collect', icon: 'pin',
    why: 'You put the numbers in order to find the centre. That is the median!',
    how: 'Sort the numbers to find the median.',
    // Earned when the cards are really in order (Part 21c card sort), not
    // already when the child says "Mia is wrong".
    // 16 Nov 2026 (badge audit): the Real life sort (Part 56: the child puts
    // the numbers in order, then taps the centre) counts too, not only Mia's cards.
    rule: (entries) => entries.some((e) => e.type === 'cards-sorted' || e.type === 'reallife-sorted'),
  },
  {
    id: 'task', name: 'Number Cracker', phase: 'Explore', color: 'collect', icon: 'numbers',
    why: 'You worked out what the data really means.',
    how: 'Solve a Number Lab puzzle. Using a hint is fine!',
    rule: (entries) => entries.some(solved),
  },
  {
    id: 'chance-tester', name: 'Chance Tester', phase: 'Explore', color: 'conclude', icon: 'die',
    why: 'You saw that more tries get closer to the real chance!',
    how: 'Test the same game twice: a few tries, then more.',
    rule: testedSmallAndBig,
  },
  {
    id: 'why', name: 'Why-Wizard', phase: 'Explore', color: 'conclude', icon: 'wizard-hat',
    why: 'You explained WHY something is likely or unlikely.',
    how: 'Rate a chance and say why, in your own words.',
    rule: (entries) => hasMoment(entries, 'why:'),
  },
  {
    id: 'changed-mind', name: 'Mind Changer', phase: 'Any', color: 'conclude', icon: 'repeat', super: true,
    why: 'You changed your mind because of the data. Real scientists do that!',
    how: 'Change your guess after you see the data.',
    rule: (entries) => hasMoment(entries, 'changed-mind'),
  },
  {
    id: 'because-builder', name: 'Because Builder', phase: 'Any', color: 'plan', icon: 'speech', super: true,
    why: 'You explained your thinking in your own words three times. Great reasoning!',
    how: 'Explain 3 answers in your own words.',
    rule: (entries) => becauseAnswers(entries) >= 3,
  },
  {
    id: 'claim', name: 'Evidence Expert', phase: 'Conclude', color: 'ask', icon: 'medal', super: true,
    why: 'You made a claim, showed proof and said how sure you are!',
    how: 'Finish your Evidence Card.',
    rule: (entries) => entries.some((e) => (badgeKey(e) || '').startsWith('claim:') && e.evidence && e.evidence.length >= 1),
  },
];

export function findBadge(id) {
  return BADGES.find((b) => b.id === id);
}

// The patches this child's log has earned (shown yet or not), in list order.
export function earnedPatches(entries, code) {
  const own = entries.filter((e) => e.code === code);
  return BADGES.filter((b) => b.rule(own)).map((b) => b.id);
}

// The NEW patches: earned by the log, but with no "badge-earned" entry yet.
// Pure (no page), so it is tested in Node (tests/badges.test.js).
export function checkBadges(entries, code) {
  const shown = new Set(
    entries.filter((e) => e.code === code && e.type === 'badge-earned').map((e) => e.badgeId),
  );
  return earnedPatches(entries, code).filter((id) => !shown.has(id));
}

// Every patch for the backpack shelf, each with earned: true / false.
export function backpack(entries, code) {
  const earned = new Set(earnedPatches(entries, code));
  return BADGES.map((b) => ({ ...b, earned: earned.has(b.id) }));
}
