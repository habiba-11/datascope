// Part 65: the story's voice files say exactly the story's words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { lineParts } from '../js/helpers/story.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const { scenes } = read('../data/content/story.json');
const { files } = read('../assets/voice/voice.json');
const folder = new URL('../assets/voice/', import.meta.url);

// 13 Dec 2026: Pip has his own files too (he sounded different on every device).
test('every part of every line of Sara and Pip has its own file with the same words (else: node dev/make-voice.mjs)', () => {
  const wanted = {};
  for (const scene of scenes) {
    scene.lines.forEach((line, l) => ['sara', 'pip'].includes(line.who) && lineParts(line.say || line.text).forEach((text, p) => {
      wanted[`${scene.id}-${l}-${p}`] = text;
    }));
  }
  assert.deepEqual(files, wanted);
});

test('the files are there, none is left over, and together they stay small (under 1.5 MB)', () => {
  const found = readdirSync(folder).filter((name) => name.endsWith('.mp3'));
  assert.deepEqual(found.map((name) => name.replace('.mp3', '')).sort(), Object.keys(files).sort());
  const sizes = found.map((name) => statSync(new URL(name, folder)).size);
  assert.ok(sizes.every((size) => size > 2000), 'no empty file');
  assert.ok(sizes.reduce((a, b) => a + b, 0) < 1.5 * 1024 * 1024);
});
