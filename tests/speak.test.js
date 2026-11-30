import { test } from 'node:test';
import assert from 'node:assert/strict';

// A pretend browser voice: each voice says what we tell it to ("ok" or "silent").
const behaviour = {};
let queue = [];
const said = [];
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) { this.text = text; }
};
globalThis.speechSynthesis = {
  speaking: false,
  pending: false,
  addEventListener() {},
  getVoices: () => [
    { name: 'Microsoft George', lang: 'en-GB', localService: true },
    { name: 'Microsoft David', lang: 'en-US', localService: true },
  ],
  cancel() { queue = []; },
  resume() {},
  speak(line) {
    queue.push(line);
    if (behaviour[line.voice.name] === 'error') setTimeout(() => line.onerror(), 5);
    else if (queue.length === 1) setTimeout(next, 5);
  },
};
function next() {
  const line = queue[0];
  if (!line || behaviour[line.voice.name] === 'silent') return;
  said.push(`${line.voice.name}: ${line.text}`);
  line.onstart();
  setTimeout(() => {
    if (queue.shift() === line) line.onend();
    next();
  }, 5);
}

const { speak, stopSpeaking } = await import('../js/voice.js');
// Says the parts and gives back what happened, in order.
const run = (parts) => new Promise((resolve) => {
  const events = [];
  speak('pip', parts, {
    onStart: () => events.push('start'),
    onPart: (i) => events.push(`part ${i}`),
    onEnd: () => { events.push('end'); resolve(events); },
  });
});

test('the parts start one after the other, in step with the voice', async () => {
  assert.deepEqual(await run(['Nine!', 'Eight!']), ['start', 'part 0', 'part 1', 'end']);
  assert.equal(said.length, 2);
});

test('a line that was stopped says nothing more, and never ends late', async () => {
  let ended = false;
  speak('pip', 'Hello', { onEnd: () => { ended = true; } });
  stopSpeaking();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(ended, false);
});

test('a voice with an error: the other voice says the line, once', async () => {
  said.length = 0;
  behaviour['Microsoft George'] = 'error'; // Pip's first choice
  behaviour['Microsoft David'] = 'ok';
  assert.deepEqual(await run('Hello there'), ['start', 'part 0', 'end']);
  assert.deepEqual(said, ['Microsoft David: Hello there']);
});

test('every voice silent: the parts still show and the line still ends', async () => {
  behaviour['Microsoft George'] = 'silent';
  behaviour['Microsoft David'] = 'silent';
  assert.deepEqual(await run(['Nine!', 'Eight!']), ['start', 'part 0', 'part 1', 'end']);
});
