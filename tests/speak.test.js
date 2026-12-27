// Tests for js/helpers/voice.js: saying a line in parts, stopping it, and trying again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinParts, talkTimes } from '../js/helpers/voice.js';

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
    if (behaviour[line.voice.name]?.startsWith('error')) {
      if (behaviour[line.voice.name] === 'error once') behaviour[line.voice.name] = 'ok';
      setTimeout(() => line.onerror(), 5);
    }
    else if (queue.length === 1) setTimeout(next, 5);
  },
};
function next() {
  const line = queue[0];
  if (!line || behaviour[line.voice.name] === 'silent') return;
  said.push(`${line.voice.name}: ${line.text}`);
  line.onstart();
  if (line.text.includes(', ')) line.onboundary({ charIndex: 6 });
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

test('the parts are said in one go, and each shows when the voice reaches it', async () => {
  assert.deepEqual(await run(['Nine!', 'Eight!']), ['start', 'part 0', 'part 1', 'end']);
  assert.deepEqual(said, ['Microsoft George: Nine, Eight']);
});

test('a line that was stopped says nothing more, and never ends late', async () => {
  let ended = false;
  speak('pip', 'Hello', { onEnd: () => { ended = true; } });
  stopSpeaking();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(ended, false);
});

test('a voice with an error is tried again: Pip keeps his own voice', async () => {
  said.length = 0;
  behaviour['Microsoft George'] = 'error once'; // Pip's voice
  assert.deepEqual(await run('Hello there'), ['start', 'part 0', 'end']);
  assert.deepEqual(said, ['Microsoft George: Hello there']);
});

test('every voice silent: the parts still show and the line still ends', async () => {
  behaviour['Microsoft George'] = 'error';
  behaviour['Microsoft David'] = 'error';
  assert.deepEqual(await run(['Nine!', 'Eight!']), ['start', 'part 0', 'part 1', 'end']);
});

test('joinParts: where each part begins, and an excited line keeps its "!"', () => {
  assert.deepEqual(joinParts(['Nine!', 'Eight!', 'Only three...']), { spoken: 'Nine, Eight, Only three', starts: [0, 6, 13] });
  assert.equal(joinParts(['Hooray!'], true).spoken, 'Hooray!');
  assert.equal(joinParts(['Good plan!']).spoken, 'Good plan.');
});

test('the mouth: it moves only where there is sound, and it is closed when the line ends', async () => {
  const sound = [...Array(1000).fill(0), ...Array(2000).fill(0.5), ...Array(3000).fill(0), ...Array(1000).fill(-0.5), ...Array(2000).fill(0)];
  assert.deepEqual(talkTimes(sound, 10000), [[100, 300], [600, 700]]);
  behaviour['Microsoft George'] = 'ok';
  behaviour['Microsoft David'] = 'ok';
  const mouth = [];
  await new Promise((resolve) => { speak('pip', 'Hello', { onMouth: (open) => mouth.push(open), onEnd: resolve }); });
  assert.deepEqual(mouth, [true, false]);
});
