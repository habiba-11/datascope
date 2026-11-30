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
//   node dev/make-voice.mjs
// (The first run downloads the model, about 330 MB; it is not in the project.)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { KokoroTTS } from 'kokoro-js';
import { Mp3Encoder } from '@breezystack/lamejs';
import { lineParts } from '../js/helpers/story.js';

const ROOT = new URL('../', import.meta.url);
const OUT = new URL('assets/voice/', ROOT);
const RATE = 24000; // Kokoro's samples per second

// Who speaks with which voice. `pitch` above 1 makes a voice higher (younger).
const CAST = {
  pip: { voice: 'am_michael', speed: 0.95, pitch: 1.06 },
  sara: { voice: 'af_heart', speed: 0.95, pitch: 1.05 },
};
// The four classmates, in the order they answer. "Hooray!" is said by one
// of them: all four at once was not clear. (Each file was checked by a speech
// recogniser: Whisper wrote down what it heard.)
const CLASS = [
  { voice: 'am_puck', speed: 0.85, pitch: 1.22 },
  { voice: 'am_fenrir', speed: 0.9, pitch: 1.08 },
  { voice: 'af_bella', speed: 0.85, pitch: 1.14 },
  { voice: 'af_kore', speed: 0.8, pitch: 1.08 }, // the sleepy one
];

// What the model reads: words in CAPITALS in lowercase, so none is spelled out,
// and "Hmm... do" as "Hm. Do" (it read "Hem").
const readable = (text) => text.replace(/^Hmm... d/, 'Hm. D').replace(/\b[A-Z]{2,}\b/g, (word) => word.toLowerCase());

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

// Every file equally loud, never clipped.
function level(samples) {
  const spoken = samples.filter((v) => Math.abs(v) > 0.01);
  const rms = Math.sqrt(spoken.reduce((sum, v) => sum + v * v, 0) / spoken.length);
  const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const gain = Math.min(0.15 / rms, 0.95 / peak);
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
let bytes = 0;
for (const scene of scenes) {
  for (const [l, line] of scene.lines.entries()) {
    const parts = lineParts(line.say || line.text);
    for (const [p, text] of parts.entries()) {
      const cast = CAST[line.who] || (parts.length > 1 ? CLASS[p] : CLASS[2]);
      const id = `${scene.id}-${l}-${p}`;
      const data = mp3(level(await say(text, cast)));
      writeFileSync(new URL(`${id}.mp3`, OUT), data);
      files[id] = text;
      bytes += data.length;
      console.log(id, text);
    }
  }
}
writeFileSync(new URL('voice.json', OUT), `${JSON.stringify({ _about: 'Made by dev/make-voice.mjs (Kokoro-82M, Apache 2.0). id = scene-line-part.', files }, null, 2)}\n`);
console.log(`${Object.keys(files).length} files, ${Math.round(bytes / 1024)} KB`);
