// Part 68: the measured times belong to the story's real words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VOICE_TIMES, NOT_MEASURED } from '../js/helpers/voice-times.js';
import { joinParts } from '../js/helpers/voice.js';
import { lineParts } from '../js/helpers/story.js';

const { scenes } = JSON.parse(readFileSync(new URL('../data/content/story.json', import.meta.url), 'utf8'));
const spoken = new Set();
for (const line of scenes.flatMap((s) => s.lines)) {
  if (line.lead) spoken.add(joinParts([line.lead], Boolean(line.leadStyle)).spoken);
  if (line.who !== 'sara') spoken.add(joinParts(lineParts(line.say || line.text), Boolean(line.style)).spoken);
}

test('every line the browser voice says was measured (or is listed as not measured), and nothing else (else: the mouth moves too long)', () => {
  const measured = Object.values(VOICE_TIMES).flatMap((lines) => Object.keys(lines));
  assert.deepEqual([...measured, ...NOT_MEASURED].sort(), [...spoken].sort());
});

test('the times go forward', () => {
  for (const times of Object.values(VOICE_TIMES).flatMap((lines) => Object.values(lines))) {
    const flat = times.flat();
    assert.deepEqual(flat, [...flat].sort((a, b) => a - b));
  }
});
