// Part 65: the story's voice files say exactly the story's words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { lineParts, storyVoiceLines } from '../js/helpers/story.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const { scenes } = read('../data/content/story.json');
const { files } = read('../assets/voice/voice.json');
const folder = new URL('../assets/voice/', import.meta.url);

// 13 Dec 2026: Pip has his own files too (he sounded different on every device).
// 27 Dec 2026: their leads ("Hmm...") too. The class keeps the browser's voice.
test('every part of every line of Sara and Pip, and their leads, has its own file with the same words (else: node dev/make-voice.mjs)', () => {
  const wanted = {};
  for (const scene of scenes) {
    scene.lines.forEach((line, l) => {
      if (!['sara', 'pip'].includes(line.who)) return;
      if (line.lead) wanted[`${scene.id}-${l}-lead`] = line.lead;
      lineParts(line.say || line.text).forEach((text, p) => { wanted[`${scene.id}-${l}-${p}`] = text; });
    });
  }
  assert.deepEqual(files, wanted);
});

test('the list of voice files the story loads is the same as the files made', () => {
  assert.deepEqual(storyVoiceLines(scenes).map(({ id }) => id).sort(), Object.keys(files).sort());
});

test('the files are there, none is left over, and together they stay small (under 1.5 MB)', () => {
  const found = readdirSync(folder).filter((name) => name.endsWith('.mp3'));
  assert.deepEqual(found.map((name) => name.replace('.mp3', '')).sort(), Object.keys(files).sort());
  const sizes = found.map((name) => statSync(new URL(name, folder)).size);
  assert.ok(sizes.every((size) => size > 2000), 'no empty file');
  assert.ok(sizes.reduce((a, b) => a + b, 0) < 1.5 * 1024 * 1024);
});
