// Layer 3: the reasoning log, a "diary of thinking moments" (architecture section 7).
// Every entry carries only the anonymous explorer code, never a name.
import { getExplorerCode, addLogEntry, getLogEntries } from '../storage/save.js';

// The kinds of moments we record.
export const EVENT_TYPES = [
  'data-seen',    // which scenario and seed the child's data came from
  'prediction',   // a guess made before seeing the data
  'revision',     // the child changed a guess after seeing the data
  'certainty',    // a certainty rating plus the reason written
  'meaning-task', // a Number Lab meaning task: correct, after a hint, or incorrect
  'trials',       // a Chance Lab run: device, number of trials, what happened
  'hint',         // the child asked for a hint on an open question
  'hint-picked',  // the child tapped or dragged a suggested answer into a box (prompt, suggestionId, how)
  'reflection',   // what a graph tells / does NOT tell
  'claim',        // the final Evidence Board claim
  'teacher-tag',  // a misconception the teacher tagged (teacher view; removed in Part 83, kept so old entries still read)
  'popup-seen',   // a phase's summary was shown (auto: the pop-up by itself; via: 'tab' from About this room)
  'phase-start',  // the child entered a phase not yet done (time per phase = first start to complete)
  'phase-complete', // the child finished a phase (logged once per code + scenario)
  'phase-feedback', // the feedback card shown at the end of a phase, with its stars
  'recap-viewed', // the maths recap pop-up was opened (auto or the Maths recap button), and which cards were looked at
  'findings-viewed', // Evidence Board: the child's "My findings" summary was opened (auto or by tapping)
  'chart-switch', // Graph Lab: the child tried another kind of graph (from, chartType)
  'cards-sorted', // Number Lab: the child put Mia's numbers in order (the card sort); centre = the median
  'badge-earned', // a badge patch was earned and shown (badgeId, phase; backfill: found in an older log)
  'build-varied', // Number Lab: after 8, 8, 8, 8, 8 the child also made different numbers with the same mean
  // Round 4 (pilot feedback, 5 Nov 2026): new events only, no field renamed.
  'mission-seen', // Part 42a: Pip's Mission card was shown after picking a scenario (scenarioId)
  'idle-help-shown', // Part 43e: no tap for 10 s, Pip offered help (screen, hintButton: a Hint button was there)
  'idle-help-taken', // Part 43e: the child tapped Pip's "Yes, help me!" (screen)
  'fixit-choice', // Part 45: Fix 1 "Which question is better?" (scenarioId, picked A or B, correct, tries)
  'bonus-seen', // Part 46: the bonus step "Write your OWN question" was shown (scenarioId)
  'bonus-choice', // Part 46: the child tried the bonus or skipped it (scenarioId, taken: true or false)
  'reallife-sorted', // 8 Nov 2026: Number Lab real life, the child tapped "Put them in order" before finding the centre (scenarioId)
  'tray-intro-seen', // Part 47b: Pip pointed at a helper (phase, helper: hint, recap or findings; auto: first time, or asked again)
  'wardrobe-opened', // Part 58b: Pip's Wardrobe was opened (room 'wardrobe'; just for fun, NOT reasoning data)
  'outfit-changed', // Part 58b: one slot of Pip's outfit changed (slot, itemId; null = taken off; NOT reasoning data)
  'still-to-find-seen', // Part 64c: before a new investigation, what is not found yet was shown (badges, things; NOT reasoning data)
  // Part 71 (UI/UX expert focus group, 20 Dec 2026): new events only, no field renamed.
  'try-once', // Chance Lab "Try once": one single go before the many tests (device, outcome: the one we track, landed, tryNumber)
  'outcomes-explored', // Chance Lab: the child chose to see the other outcomes (device, step: 'once' or 'many')
];

export const TASK_RESULTS = ['correct', 'after-hint', 'incorrect'];

// Codes look like "OWL-07": capital letters, digits and dashes, 3 to 10
// characters, with at least one letter AND one digit. Needing a digit
// stops a child from typing their real name by mistake.
export function normalizeCode(text) {
  return text.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidCode(code) {
  return /^[A-Z0-9-]{3,10}$/.test(code) && /[A-Z]/.test(code) && /\d/.test(code);
}

// Builds one log entry. Throws on mistakes in OUR code (unknown type or
// result), so they show up in testing instead of quietly spoiling the data.
export function makeEntry(code, room, type, details = {}, now = new Date()) {
  if (!EVENT_TYPES.includes(type)) {
    throw new Error(`Unknown log event type: "${type}"`);
  }
  if (type === 'meaning-task' && !TASK_RESULTS.includes(details.result)) {
    throw new Error(`Unknown meaning-task result: "${details.result}"`);
  }
  return { code, time: now.toISOString(), room, type, ...details };
}

// A random id like "3f2b...-...", so each moment can be sent to the online
// database once and never twice (Part 22). crypto.randomUUID only works on
// https or localhost, so there is a fallback that works everywhere.
export function newId() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Records one moment for the current child (with an id, for the online database).
export function logEvent(room, type, details) {
  const entry = { id: newId(), ...makeEntry(getExplorerCode(), room, type, details) };
  addLogEntry(entry);
  // Tell the page something was logged (the shell uses this for badges).
  // Node tests have no window, so we only do this in the browser.
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('datascope:logged', { detail: entry }));
  }
}

export function readLog() {
  return getLogEntries();
}

// The result of a meaning task (architecture section 7):
// solved first time = correct, solved after wrong tries (each one shows a
// hint) = after-hint, left without solving = incorrect.
export function meaningTaskResult(wrongTries, solved) {
  if (!solved) return 'incorrect';
  return wrongTries === 0 ? 'correct' : 'after-hint';
}

// Tasks the child started (at least one wrong try) but has not solved yet.
const unsolvedTasks = new Set();

// Follows one meaning task. Call wrong() after each wrong answer and
// solved() when it is right. The result is logged only once.
// `extra` is logged with it too (e.g. { scenarioId }); solved() can add more
// that is only known at the end (e.g. { allSame }).
export function trackMeaningTask(room, task, extra = {}) {
  let wrongTries = 0;
  let done = false;

  const tracker = {
    wrong() {
      wrongTries += 1;
      unsolvedTasks.add(tracker);
    },
    solved(details = {}) {
      finish(true, details);
    },
    leftUnsolved() {
      finish(false);
    },
  };

  function finish(solved, details = {}) {
    if (done) return;
    done = true;
    unsolvedTasks.delete(tracker);
    logEvent(room, 'meaning-task', { task, ...extra, ...details, result: meaningTaskResult(wrongTries, solved), wrongTries });
  }

  watchForLeaving();
  return tracker;
}

// When the child leaves the page, started-but-unsolved tasks count as incorrect.
let watching = false;
function watchForLeaving() {
  if (watching || typeof window === 'undefined') return; // Node tests have no window
  watching = true;
  window.addEventListener('pagehide', () => {
    [...unsolvedTasks].forEach((tracker) => tracker.leftUnsolved());
  });
}
