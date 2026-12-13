// Developer tool (Part 65, 30 Nov 2026, Habiba: "I don't like the voice, it is
// not clear"): makes the story's voice files. The browser's own voices differ
// on every computer (old and unclear on many), so each line is made ONCE here,
// with Kokoro-82M (an open text-to-speech model, licence Apache 2.0; synthetic
// voices, no real person), and stored in assets/voice/. The child's browser
// only plays the files; it never runs the model.
//
// Run again after changing a word in data/content/story.json
// (tests/voice-files.test.js fails until you do):
//   npm install --no-save kokoro-js @breezystack/lamejs
//   node dev/make-voice.mjs          (everyone)
//   node dev/make-voice.mjs pip      (only Pip's files; the others stay as they are)
// (The first run downloads the model, about 330 MB; it is not in the project.)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { KokoroTTS } from 'kokoro-js';
import { Mp3Encoder } from '@breezystack/lamejs';
import { lineParts } from '../js/helpers/story.js';

const ROOT = new URL('../', import.meta.url);
const OUT = new URL('assets/voice/', ROOT);
const RATE = 24000; // Kokoro's samples per second

// Who speaks with which voice (Part 66: Sara; 13 Dec 2026, Habiba: Pip too, so
// he sounds the same on every device; the class keeps the browser's voice).
// `pitch` above 1 makes a voice higher (younger); `speed` below 1 is slower;
// `loud` is how loud the files are (0.15 = Sara's; Habiba: Pip "clear and loud").
// Pip: American, clear, no rasp; Habiba chose Puck from four samples, "a bit slower".
// (A speech recogniser, Whisper, wrote down what it heard in Sara's files.)
const CAST = {
  sara: { voice: 'af_heart', speed: 0.95, pitch: 1.05, loud: 0.15 },
  pip: { voice: 'am_puck', speed: 0.88, pitch: 1, loud: 0.2 },
};
// Who to make now: the names after the command, or everyone in the cast.
const ONLY = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CAST);
// What the model reads: words in CAPITALS in lowercase, so none is spelled out.
const readable = (text) => text.replace(/\b[A-Z]{2,}\b/g, (word) => word.toLowerCase());

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });

// One voice saying one text, higher by `pitch` (read slower, then played faster).
async function say(text, { voice, speed, pitch }) {
  const { audio } = await tts.generate(readable(text), { voice, speed: speed / pitch });
  const out = new Float32Array(Math.floor(audio.length / pitch));
  for (let i = 0; i < out.length; i++) {
    const at = i * pitch;
    const a = Math.floor(at);
    out[i] = audio[a] + ((audio[a + 1] ?? 0) - audio[a]) * (at - a);
  }
  return trim(out);
}

// Cuts the silence before and after (so the voice starts at once).
function trim(samples) {
  const loud = (v) => Math.abs(v) > 0.01;
  const first = Math.max(0, samples.findIndex(loud) - RATE * 0.02);
  const last = Math.min(samples.length, samples.findLastIndex(loud) + RATE * 0.12);
  return samples.slice(first, last);
}

// Every file of a speaker equally loud (`loud`), never clipped.
function level(samples, loud) {
  const spoken = samples.filter((v) => Math.abs(v) > 0.01);
  const rms = Math.sqrt(spoken.reduce((sum, v) => sum + v * v, 0) / spoken.length);
  const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const gain = Math.min(loud / rms, 0.95 / peak);
  return samples.map((v) => v * gain);
}

function mp3(samples) {
  const encoder = new Mp3Encoder(1, RATE, 64);
  const ints = Int16Array.from(samples, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
  const chunks = [];
  for (let i = 0; i < ints.length; i += 1152) chunks.push(Buffer.from(encoder.encodeBuffer(ints.subarray(i, i + 1152))));
  chunks.push(Buffer.from(encoder.flush()));
  return Buffer.concat(chunks);
}

mkdirSync(OUT, { recursive: true });
const { scenes } = JSON.parse(readFileSync(new URL('data/content/story.json', ROOT), 'utf8'));
const files = {};
const before = JSON.parse(readFileSync(new URL('voice.json', OUT), 'utf8')).files;
let bytes = 0;
for (const scene of scenes) {
  for (const [l, line] of scene.lines.entries()) {
    if (!CAST[line.who]) continue;
    const parts = lineParts(line.say || line.text);
    for (const [p, text] of parts.entries()) {
      const id = `${scene.id}-${l}-${p}`;
      if (!ONLY.includes(line.who) && before[id] === text) { files[id] = text; continue; } // kept as it is
      const data = mp3(level(await say(text, CAST[line.who]), CAST[line.who].loud));
      writeFileSync(new URL(`${id}.mp3`, OUT), data);
      files[id] = text;
      bytes += data.length;
      console.log(id, text);
    }
  }
}
writeFileSync(new URL('voice.json', OUT), `${JSON.stringify({ _about: 'Made by dev/make-voice.mjs (Kokoro-82M, Apache 2.0). id = scene-line-part.', files }, null, 2)}\n`);
console.log(`${Object.keys(files).length} files, ${Math.round(bytes / 1024)} KB`);
