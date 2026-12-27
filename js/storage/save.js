// Layer 4: everything the app keeps in the browser goes through this file.

const SCENARIO_KEY = 'datascope:selectedScenarioId';
const CODE_KEY = 'datascope:explorerCode';
const LAST_CODE_KEY = 'datascope:lastCode'; // shown again after Exit
const LOG_KEY = 'datascope:log';
const DEFAULT_SCENARIO_ID = 'sleep-hours';

// Backup copies in memory, used if the browser blocks localStorage (e.g. private mode).
// They last until the page reloads, and let the Node tests run.
const memory = new Map();

function readItem(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return memory.has(key) ? memory.get(key) : null;
  }
}

function writeItem(key, value) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is blocked: the in-memory copy above is used instead.
  }
}

export function getSelectedScenarioId() {
  return readItem(SCENARIO_KEY) || DEFAULT_SCENARIO_ID;
}

// False right after "Start a new investigation" (and for a new child), until a question is picked.
export function hasChosenScenario() {
  return Boolean(readItem(SCENARIO_KEY));
}

export function setSelectedScenarioId(scenarioId) {
  writeItem(SCENARIO_KEY, scenarioId);
}

// The child's anonymous explorer code (e.g. "OWL-07"), or null if none yet.
export function getExplorerCode() {
  return readItem(CODE_KEY);
}

export function setExplorerCode(code) {
  // A different code starts on Pick; the same code coming back keeps its question.
  if (code !== (readItem(CODE_KEY) || readItem(LAST_CODE_KEY))) startNewInvestigation();
  writeItem(CODE_KEY, code);
  writeItem(LAST_CODE_KEY, code);
}

// The last code used on this device. Exit keeps it, so the start page shows it again;
// only "I'm finished" (clearChildData) removes it.
export function getLastCode() {
  return readItem(LAST_CODE_KEY);
}

// "Exit": this device forgets the code (the log itself is kept until sent).
export function clearExplorerCode() {
  memory.delete(CODE_KEY);
  try {
    localStorage.removeItem(CODE_KEY);
  } catch {
    // Storage is blocked: only the in-memory copy existed.
  }
}

// The reasoning log is a list of entries, stored as JSON text.
export function getLogEntries() {
  try {
    return JSON.parse(readItem(LOG_KEY)) || [];
  } catch {
    return []; // damaged text: start a fresh list rather than crash
  }
}

// Replaces the whole log (used to give old entries an id).
export function setLogEntries(entries) {
  writeItem(LOG_KEY, JSON.stringify(entries));
}

export function addLogEntry(entry) {
  const entries = getLogEntries();
  entries.push(entry);
  writeItem(LOG_KEY, JSON.stringify(entries));
}

// Sound effects are ON unless the child turns them off.
const SOUND_KEY = 'datascope:sound';

export function getSoundOn() {
  return readItem(SOUND_KEY) !== 'off';
}

export function setSoundOn(on) {
  writeItem(SOUND_KEY, on ? 'on' : 'off');
}

// The background music has its own switch: ON by default (and quiet).
const MUSIC_KEY = 'datascope:music';

export function getMusicOn() {
  return readItem(MUSIC_KEY) !== 'off';
}

export function setMusicOn(on) {
  writeItem(MUSIC_KEY, on ? 'on' : 'off');
}

// The story's read-aloud has its own switch: ON by default.
const VOICE_KEY = 'datascope:voice';

export function getVoiceOn() {
  return readItem(VOICE_KEY) !== 'off';
}

export function setVoiceOn(on) {
  writeItem(VOICE_KEY, on ? 'on' : 'off');
}

// The ids of log entries already sent to the database, so each is sent once.
// Entries that can never be accepted are added too.
const SENT_KEY = 'datascope:sentIds';

export function getSentIds() {
  try {
    return new Set(JSON.parse(readItem(SENT_KEY)) || []);
  } catch {
    return new Set();
  }
}

export function addSentIds(ids) {
  const all = getSentIds();
  ids.forEach((id) => all.add(id));
  writeItem(SENT_KEY, JSON.stringify([...all]));
}

// Phase intro pop-ups each child has already seen, per code: { "OWL-07": ["ask", "plan"] }.
// Children without a code share "NO-CODE".
const INTROS_KEY = 'datascope:introsSeen';

export function hasSeenIntro(phase) {
  const seen = readObject(INTROS_KEY)[getExplorerCode() || 'NO-CODE'] || [];
  return seen.includes(phase);
}

export function markIntroSeen(phase) {
  const all = readObject(INTROS_KEY);
  const code = getExplorerCode() || 'NO-CODE';
  all[code] = [...new Set([...(all[code] || []), phase])];
  writeItem(INTROS_KEY, JSON.stringify(all));
}

// The start-page story opens by itself once per browser (the child has no code yet).
const TUTORIAL_KEY = 'datascope:tutorialSeen';

export function hasSeenTutorial() {
  return readItem(TUTORIAL_KEY) === 'yes';
}

export function markTutorialSeen() {
  writeItem(TUTORIAL_KEY, 'yes');
}

// Finished phases per child code AND scenario:
// { "OWL-07": { "sleep-hours": ["ask", "plan"], "shoe-sizes": ["ask"] } }.
const PROGRESS_KEY = 'datascope:progress';

// No question chosen yet (a new investigation): nothing is done, so the trail shows only Ask.
export function getDonePhases(scenarioId = readItem(SCENARIO_KEY)) {
  if (!scenarioId) return [];
  const byScenario = readObject(PROGRESS_KEY)[getExplorerCode() || 'NO-CODE'] || {};
  return byScenario[scenarioId] || [];
}

// All of this child's progress, for the file they save for the teacher.
export function getAllProgress() {
  return readObject(PROGRESS_KEY)[getExplorerCode() || 'NO-CODE'] || {};
}

// Returns true if the phase is newly done, false if it was done already.
export function markPhaseDone(phase, scenarioId = getSelectedScenarioId()) {
  const all = readObject(PROGRESS_KEY);
  const code = getExplorerCode() || 'NO-CODE';
  all[code] = all[code] || {};
  const done = all[code][scenarioId] || [];
  if (done.includes(phase)) return false;
  all[code][scenarioId] = [...done, phase];
  writeItem(PROGRESS_KEY, JSON.stringify(all));
  return true;
}

// Pip's Wardrobe per child code, only in this browser (children never read the database).
// { "OWL-07": { "worn": { "head": "party" }, "seen": ["scarf"] } }
const WARDROBE_KEY = 'datascope:wardrobe';

function wardrobeOf(code = getExplorerCode() || 'NO-CODE') {
  return readObject(WARDROBE_KEY)[code] || {};
}

function saveWardrobe(changes) {
  const all = readObject(WARDROBE_KEY);
  const code = getExplorerCode() || 'NO-CODE';
  all[code] = { ...(all[code] || {}), ...changes };
  writeItem(WARDROBE_KEY, JSON.stringify(all));
}

// The saved outfit ({ slot: itemId }), or null when the child never changed it.
export function getOutfit() {
  return wardrobeOf().worn || null;
}

export function setOutfit(outfit) {
  saveWardrobe({ worn: { ...outfit } });
}

// Items the child has already looked at (they lose their "New!").
export function getSeenItems() {
  return wardrobeOf().seen || [];
}

export function markItemsSeen(ids) {
  saveWardrobe({ seen: [...new Set([...getSeenItems(), ...ids])] });
}

// The pop-up that introduces Pip's Wardrobe is shown once per child.
export function hasSeenWardrobeIntro() {
  return wardrobeOf().introSeen === true;
}

export function markWardrobeIntroSeen() {
  saveWardrobe({ introSeen: true });
}

// Teacher's switch: open every room on this device (to preview or test).
// Kept when a child's work is cleared, because it belongs to the teacher.
const PREVIEW_KEY = 'datascope:previewAll';

export function getPreviewAll() {
  return readItem(PREVIEW_KEY) === 'on';
}

export function setPreviewAll(on) {
  writeItem(PREVIEW_KEY, on ? 'on' : 'off');
}

// For shared devices ("I'm finished", the teacher's "Clear this device"): removes this child's data
// from THIS device. Log entries not yet sent stay, so they still reach the database later.
export function clearChildData() {
  const sent = getSentIds();
  const notSent = getLogEntries().filter((entry) => !entry.id || !sent.has(entry.id));
  for (const key of [SCENARIO_KEY, CODE_KEY, LAST_CODE_KEY, LOG_KEY, INTROS_KEY, TUTORIAL_KEY, PROGRESS_KEY, SENT_KEY, WARDROBE_KEY, ROOMS_KEY]) {
    memory.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage is blocked: nothing was stored there anyway.
    }
  }
  if (notSent.length) setLogEntries(notSent);
}

// "Start a new investigation": only the chosen question is forgotten. Progress and room answers
// are kept per question, so picking it again opens every step it reached.
export function startNewInvestigation() {
  memory.delete(SCENARIO_KEY);
  try {
    localStorage.removeItem(SCENARIO_KEY);
  } catch {
    // Storage is blocked: nothing was stored there anyway.
  }
}

// Where the child was in each room and what they answered, per question, only in this browser:
// { code: { scenarioId: { room: state } } }. Restoring never logs anything again.
const ROOMS_KEY = 'datascope:rooms';

export function loadRoomState(room, scenarioId) {
  const mine = readObject(ROOMS_KEY)[getExplorerCode() || 'NO-CODE'] || {};
  const saved = (mine[scenarioId] || {})[room] || mine[room];
  return saved && saved.scenarioId === scenarioId ? saved : null;
}

export function saveRoomState(room, scenarioId, state) {
  const all = readObject(ROOMS_KEY);
  const code = getExplorerCode() || 'NO-CODE';
  const mine = all[code] || {};
  mine[scenarioId] = { ...mine[scenarioId], [room]: { ...state, scenarioId } };
  delete mine[room]; // the old one-question form of this room, now replaced
  all[code] = mine;
  writeItem(ROOMS_KEY, JSON.stringify(all));
}

// A finished question picked again starts from the first screen of every room; every answer stays.
export function rewindRooms(scenarioId) {
  const all = readObject(ROOMS_KEY);
  const rooms = (all[getExplorerCode() || 'NO-CODE'] || {})[scenarioId];
  if (!rooms) return;
  for (const state of Object.values(rooms)) {
    if ('step' in state) state.step = 0;
    if ('task' in state) state.task = 1;
  }
  writeItem(ROOMS_KEY, JSON.stringify(all));
}

function readObject(key) {
  try {
    return JSON.parse(readItem(key)) || {};
  } catch {
    return {};
  }
}

