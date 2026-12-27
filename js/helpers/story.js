// Helper layer: the rules of the start-page story (Part 44, Round 4). It
// replaces the old film (Part 34): Sara solves a mystery in 7 scenes, then it
// is the child's turn. Nothing moves on by itself: the child taps Next or Back
// (Habiba: no timer). Pure, tested in Node (tests/story.test.js); the screens
// are in js/story.js, the words in data/content/story.json.

// The 5-step trail at the top, lit up by each scene's `step` (5 = the mission:
// every step done).
export const STEPS = [
  { name: 'Ask', colour: 'ask' },
  { name: 'Plan', colour: 'plan' },
  { name: 'Collect', colour: 'collect' },
  { name: 'Explore', colour: 'explore' },
  { name: 'Conclude', colour: 'conclude' },
];

// The story is drawn at this size, then scaled to fit the screen.
export const STAGE_WIDTH = 960;
export const STAGE_HEIGHT = 600;

// Where the story is: { scene, line } (both counted from 0).
// The next line, or the first line of the next scene, or null at the very end.
export function nextPosition(scenes, { scene, line }) {
  if (line < scenes[scene].lines.length - 1) return { scene, line: line + 1 };
  if (scene < scenes.length - 1) return { scene: scene + 1, line: 0 };
  return null;
}

// The line before (Back), or the same place on the very first line.
export function previousPosition(scenes, { scene, line }) {
  if (line > 0) return { scene, line: line - 1 };
  if (scene > 0) return { scene: scene - 1, line: scenes[scene - 1].lines.length - 1 };
  return { scene, line };
}

// "Skip story" goes to the mission (the last scene), so the child still sees it.
export function skipPosition(scenes) {
  return { scene: scenes.length - 1, line: 0 };
}

// What the green button says: Next, Next scene, or (at the very end) Start mission.
export function nextLabel(scenes, position, buttons) {
  const lastLine = position.line === scenes[position.scene].lines.length - 1;
  if (lastLine && position.scene === scenes.length - 1) return buttons.end;
  return lastLine ? buttons.nextScene : buttons.next;
}

// Each step of the trail for this scene: 'done', 'now' or 'todo'.
export function trailStates(step) {
  return STEPS.map((s, i) => {
    let state = 'todo';
    if (i < step) state = 'done';
    else if (i === step) state = 'now';
    return { ...s, state };
  });
}

// The scene sound effects of the approved design, per "scene:line": each is
// [effect, seconds after the line starts, (for a pop) its note in Hz].
// js/story-sounds.js plays them. A new scene also gets its whoosh (js/story.js).
// A line in story.json can also have "say" (what the voice says, if not the
// text) and "after" (an effect once the voice has finished, e.g. a real yawn
// instead of reading the word "yawn": Habiba, 6 Nov 2026).
export const STORY_EFFECTS = {
  'ask:1': [['pop', 0.5, 700]], // the thought bubble pops in
  'plan:0': [['ticks', 0.4], ['pop', 0.9, 640]], // Sara writes, the guess card pops in
  // Part 64a: a third number = with that part of the line (see lineParts).
  'collect:1:0': [['pop', 0, 620]], // "Nine!"
  'collect:1:1': [['pop', 0, 740]], // "Eight!"
  'collect:1:2': [['pop', 0, 860]], // "Ten!"
  'collect:1:3': [['pop', 0, 520]], // "Only 3..." (then the yawn: this line's "after")
  'collect:2': [['ding', 0]],
  'graph:0': [['grow', 0.5]], // the bars grow
  'graph:1': [['pop', 0.1, 520]],
  'numbers:0': [['pop', 0.9, 600], ['pop', 1.1, 760]], // the centre number and the mean
  'numbers:1': [['ding', 0]],
  'numbers:2': [['pop', 0.3, 640]], // the how-sure bar
  'numbers:3': [['pop', 0.3, 760]], // the die appears (it rolls after line 4: its "after")
  'conclude:0': [['ding', 0]],
  'conclude:1': [['pop', 0.1, 840]],
  'conclude:2': [['stamp', 0], ['fanfare', 0.1], ['clap', 0.2]], // Checked!, hooray
  'mission:0': [['chime', 0]],
  'mission:1': [['pop', 0.2, 700]],
  'mission:2': [['ding', 0]],
};
export const EFFECT_NAMES = ['pop', 'ticks', 'yawn', 'ding', 'grow', 'roll', 'stamp', 'fanfare', 'clap', 'chime'];

// Part 64a (30 Nov 2026, Habiba): a line where the classmates answer, "Nine!
// ... Eight! ...", has parts (Part 65: all four on one line). Each part's bubble, words, pop and moving mouth
// come when the voice starts that part. Other lines have one part.
export const PART_GAP = ' ... ';
export function lineParts(text) {
  return text.split(PART_GAP);
}

// Who has voice files: Sara (Part 66) and Pip (13 Dec 2026). The class keeps
// the browser's voice (27 Dec 2026, Habiba: she wants the class's old voices).
export const FILE_SPEAKERS = ['sara', 'pip'];

// The voice files of line `l` of a scene (Part 65): one per part, "ask-1-0",
// and a "lead" ("Hmm...") has its own: "ask-1-lead" (27 Dec 2026). Empty lists
// for a speaker without files.
export function lineVoiceIds(scene, l) {
  const { who, text, say = text, lead } = scene.lines[l];
  if (!FILE_SPEAKERS.includes(who)) return { lead: [], words: [] };
  return {
    lead: lead ? [`${scene.id}-${l}-lead`] : [],
    words: lineParts(say).map((_, p) => `${scene.id}-${l}-${p}`),
  };
}

// Every voice file of the story (Sara and Pip), in the order they are heard:
// { id, who, text, part } (part: the number of the part, or 'lead').
export function storyVoiceLines(scenes) {
  return scenes.flatMap((scene) => scene.lines.flatMap((line, l) => {
    const { lead, words } = lineVoiceIds(scene, l);
    const texts = lineParts(line.say || line.text);
    return [
      ...lead.map((id) => ({ id, who: line.who, text: line.lead, part: 'lead' })),
      ...words.map((id, p) => ({ id, who: line.who, text: texts[p], part: p })),
    ];
  }));
}

// With read-aloud off, the parts come one after the other (seconds).
export const QUIET_PART_SECONDS = 0.9;

// How much to scale the stage so it fills the window, as big as fits, like the
// approved design (Habiba, 6 Nov 2026: it must look like the design's screens).
export function stageScale(availableWidth, availableHeight) {
  return Math.min(availableWidth / STAGE_WIDTH, availableHeight / STAGE_HEIGHT);
}
