// Layer 3: Chance Lab's numbers and messages (Part 17c). Pure, tested in Node
// (tests/chance.test.js). Moved here from js/rooms/chance-lab.js.

// Percentages with one decimal place (16.7, 30, 57.1).
export function toPct(part, whole) {
  return Math.round((part / whole) * 1000) / 10;
}

// Theory as saved in the reasoning log: "1 in 6 (about 16.7%)". One decimal, so
// six rounded numbers never look like 102%. Kept as it is for the thesis data.
export function theoryText(weight, totalWeight) {
  return `${weight} in ${totalWeight} (about ${toPct(weight, totalWeight)}%)`;
}

// Theory as a child sees it, with no brackets (Prof's comment 7): "1 out of 6, about 16.7%".
// Part 72 (20 Dec 2026, Habiba): "out of" (was "1 in 6"). The log keeps theoryText.
export function theoryWords(weight, totalWeight) {
  return `${weight} out of ${totalWeight}, about ${toPct(weight, totalWeight)}%`;
}

// The same words from a theory saved in the log (My journey, older entries too).
export function shownTheory(logged) {
  return logged.replace(/^(\d+) in (\d+)/, '$1 out of $2').replace(' (about ', ', about ').replace(')', '');
}

// "1 out of 6": how a child reads a chance or a count (Part 72).
export const outOf = (part, whole) => `${part} out of ${whole}`;

// Did the test come out close to the theory? Close = at most 5 percentage
// points apart (Part 72: the "Close!" line under the two bars).
export function isClose(didPct, shouldPct) {
  return Math.abs(didPct - shouldPct) <= 5;
}

// One row per outcome: what should happen and what did happen, side by side.
// Each number says what it is ("6 of 50", never a bare number in brackets).
export function outcomeRows(outcomes, weights, results, count) {
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  return outcomes.map((name, i) => {
    const times = results.get(name);
    return {
      name,
      shouldPct: toPct(weights[i], totalWeight),
      shouldText: theoryWords(weights[i], totalWeight),
      didPct: toPct(times, count),
      didText: `${outOf(times, count)}, ${toPct(times, count)}%`,
      // The f12 cards: a BIG number and small words under it, no brackets.
      shouldBig: `${toPct(weights[i], totalWeight)}%`,
      shouldSmall: outOf(weights[i], totalWeight),
      didBig: `${toPct(times, count)}%`,
      didSmall: outOf(times, count),
      close: isClose(toPct(times, count), toPct(weights[i], totalWeight)),
    };
  });
}

// Honest feedback in Grade 5 words: it says what this test really showed.
// "Closer" is only claimed if this bigger test really is closer to the theory
// than the last one. `verb` is the device's own word: flips, rolls, spins.
export function trialMessage({ count, verb, target, timesHit, pct, theory, previous, gap }) {
  const times = timesHit === 1 ? 'time' : 'times';
  let message = `${count} ${verb}: ${target} came up ${timesHit} ${times}. That is ${pct}%. It should be ${theory}.`;

  if (previous && count > previous.count) {
    message += gap < previous.gap
      ? ` That's closer than your ${previous.count} ${verb}, which gave ${previous.pct}%.`
      : ` This time it was NOT closer than ${previous.count} ${verb}. Chance can surprise us! Big tests are usually closer.`;
  } else if (count < 500) {
    message += ' Try a bigger test. Will it get closer?';
  } else {
    message += ' Try 500 again. Does it stay close?';
  }
  return message;
}

// Where a spinner's needle should stop so it points into the slice of
// `outcomeIndex` (Part 21c). Slices go clockwise from the top, sized by weight,
// like the conic-gradient picture. `fraction` (0 to 1) picks a spot inside the
// slice, kept away from the edges so the needle never sits on a border line.
// Returns degrees, plus `turns` full turns so it really spins first.
export function needleAngle(weights, outcomeIndex, fraction, turns = 3) {
  const total = weights.reduce((a, b) => a + b, 0);
  const start = weights.slice(0, outcomeIndex).reduce((a, b) => a + b, 0);
  const size = weights[outcomeIndex];
  const inside = 0.15 + 0.7 * fraction; // between 15% and 85% of the slice
  return turns * 360 + ((start + inside * size) / total) * 360;
}
