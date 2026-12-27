// Tests for js/helpers/story.js and data/content/story.json: the start-page story.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  nextPosition, previousPosition, skipPosition, nextLabel, trailStates, stageScale, STEPS, STORY_EFFECTS, EFFECT_NAMES,
  lineParts,
} from '../js/helpers/story.js';
import { allStrings, longestSentence, MAX_SENTENCE_WORDS } from '../js/helpers/readability.js';
import {
  setExplorerCode, hasSeenTutorial, markTutorialSeen, clearChildData,
} from '../js/storage/save.js';

const story = JSON.parse(readFileSync(new URL('../data/content/story.json', import.meta.url), 'utf8'));
const { scenes, buttons } = story;
const STORY_JS = readFileSync(new URL('../js/story.js', import.meta.url), 'utf8');

// "calc", how Sara found the median and the mean, comes after the graph.
test('8 scenes: Ask, Plan, Collect, Explore graph, median and mean, numbers and chance, Conclude, Your mission', () => {
  assert.deepEqual(scenes.map((s) => s.id), ['ask', 'plan', 'collect', 'graph', 'calc', 'numbers', 'conclude', 'mission']);
  assert.deepEqual(scenes.map((s) => s.step), [0, 1, 2, 3, 3, 3, 4, 5]);
  for (const s of scenes) {
    assert.ok(s.chip && s.lines.length >= 2, s.id);
    for (const line of s.lines) assert.ok(['pip', 'sara', 'kids'].includes(line.who), `${s.id}: ${line.who}`);
  }
});

test('every word is in Grade 5 sentences (12 words or fewer)', () => {
  for (const text of allStrings(story)) assert.ok(longestSentence(text) <= MAX_SENTENCE_WORDS, text);
});

test('honest about the pretend class, and never a wrong class size (Habiba, 6 Nov 2026)', () => {
  const mission = scenes.at(-1).lines.map((l) => l.text).join(' ');
  assert.match(mission, /pretend class/);
  assert.doesNotMatch(mission, /\d/);
});

test('Next goes line by line, then scene by scene, and stops at the very end', () => {
  assert.deepEqual(nextPosition(scenes, { scene: 0, line: 0 }), { scene: 0, line: 1 });
  assert.deepEqual(nextPosition(scenes, { scene: 0, line: 2 }), { scene: 1, line: 0 });
  const last = scenes.length - 1; // the mission
  assert.equal(nextPosition(scenes, { scene: last, line: scenes[last].lines.length - 1 }), null);
});

test('Back goes to the line before, across scenes, and stays on the very first line', () => {
  assert.deepEqual(previousPosition(scenes, { scene: 1, line: 0 }), { scene: 0, line: 2 });
  assert.deepEqual(previousPosition(scenes, { scene: 0, line: 0 }), { scene: 0, line: 0 });
});

test('Skip goes to the mission, so a child who skips still sees it', () => {
  assert.deepEqual(skipPosition(scenes), { scene: scenes.length - 1, line: 0 });
});

test('the green button says Next, Next scene, then Start mission', () => {
  assert.equal(nextLabel(scenes, { scene: 0, line: 0 }, buttons), 'Next');
  assert.equal(nextLabel(scenes, { scene: 0, line: 2 }, buttons), 'Next scene');
  const last = scenes.length - 1;
  assert.equal(nextLabel(scenes, { scene: last, line: scenes[last].lines.length - 1 }, buttons), 'Start mission');
});

test('the trail lights up the step of each scene; the mission has every step done', () => {
  assert.deepEqual(trailStates(2).map((s) => s.state), ['done', 'done', 'now', 'todo', 'todo']);
  assert.ok(trailStates(5).every((s) => s.state === 'done'));
  assert.deepEqual(STEPS.map((s) => s.name), ['Ask', 'Plan', 'Collect', 'Explore', 'Conclude']);
});

test('the stage fills the window as big as fits, like the design', () => {
  assert.equal(stageScale(1920, 1200), 2);
  assert.equal(stageScale(1366, 768), 1.28);
  assert.equal(stageScale(480, 600), 0.5);
});

test('no timer: nothing in the story moves on by itself (Round 4, Habiba)', () => {
  assert.doesNotMatch(STORY_JS, /autoplay|setInterval/i);
});

test('the story opens by itself once per browser (it is remembered as seen)', () => {
  clearChildData();
  setExplorerCode('OWL-07');
  assert.equal(hasSeenTutorial(), false);
  markTutorialSeen();
  assert.equal(hasSeenTutorial(), true);
});

test('every scene sound effect belongs to a real line and is a known effect', () => {
  for (const [key, effects] of Object.entries(STORY_EFFECTS)) {
    const [id, line, partOfLine] = key.split(':');
    const scene = scenes.find((s) => s.id === id);
    assert.ok(scene && scene.lines[Number(line)], `${key} is not a line`);
    if (partOfLine) assert.ok(lineParts(scene.lines[Number(line)].text)[Number(partOfLine)], `${key} is not a part`);
    for (const [name, at] of effects) {
      assert.ok(EFFECT_NAMES.includes(name), `${key}: ${name}`);
      assert.ok(at >= 0 && at < 2, `${key}: ${name} at ${at}s`);
    }
  }
});

test('a line can say other words than it shows, and do a sound after (the yawn is not read aloud)', () => {
  const yawn = scenes.find((s) => s.id === 'collect').lines[1];
  assert.doesNotMatch(yawn.say, /yawn/i);
  assert.equal(yawn.after, 'yawn');
  assert.ok(EFFECT_NAMES.includes(yawn.after));
  for (const s of scenes) for (const line of s.lines) if (line.after) assert.ok(EFFECT_NAMES.includes(line.after), line.after);
});

// Each bubble comes when the voice says it.
test('the four classmates answer on one line, in four parts; the voice says as many parts as the screen shows', () => {
  const collect = scenes.find((s) => s.id === 'collect').lines;
  assert.deepEqual(lineParts(collect[1].say), ['Nine!', 'Eight!', 'Ten!', 'Only three...']);
  for (const s of scenes) {
    for (const line of s.lines) assert.equal(lineParts(line.say || line.text).length, lineParts(line.text).length, line.text);
  }
  assert.equal(lineParts('Hmm... do my classmates sleep enough?').length, 1);
});
