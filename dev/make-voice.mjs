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
import { Tensor } from '@huggingface/transformers'; // comes with kokoro-js
import { Mp3Encoder } from '@breezystack/lamejs';
import { storyVoiceLines } from '../js/helpers/story.js';

const ROOT = new URL('../', import.meta.url);
const OUT = new URL('assets/voice/', ROOT);
const RATE = 24000; // Kokoro's samples per second

// Who speaks with which voice (Part 66: Sara; 13 Dec 2026, Habiba: Pip too, so
// he sounds the same on every device; the class keeps the browser's voice).
// `pitch` above 1 makes a voice higher (younger); `speed` below 1 is slower;
// `loud` is how loud the files are (0.15 = Sara's; Habiba: Pip "clear and loud").
// Pip: American, clear, no rasp; Habiba chose Puck from four samples. Then
// (Habiba: "he speaks like a robot") she chose sample D of four: `mix` blends
// the voices (80% Puck, 20% Heart, Sara's voice, for a livelier tune), and
// `bySentence` makes each sentence on its own, so a question sounds like one.
// (A speech recogniser, Whisper, wrote down what it heard in Sara's files.)
// 27 Dec 2026: Sara's "Hmm..." lead has a file too. (Files for the class were
// tried the same day; Habiba wants the class's old browser voices back.)
const CAST = {
  sara: { voice: 'af_heart', speed: 0.95, pitch: 1.05, loud: 0.15 },
  pip: { voice: 'am_puck', mix: { am_puck: 0.8, af_heart: 0.2 }, bySentence: true, speed: 0.93, pitch: 1, loud: 0.2 },
};
const SENTENCE_GAP = 0.45; // seconds of quiet between two sentences (bySentence)
// Who to make now: the names after the command, or everyone in the cast.
const ONLY = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CAST);
// What the model reads: words in CAPITALS in lowercase, so none is spelled out.
const readable = (text) => text.replace(/\b[A-Z]{2,}\b/g, (word) => word.toLowerCase());

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });

// A mixed voice: each voice is a list of numbers (its "style", in
// node_modules/kokoro-js/voices/); the mix is their weighted average.
const pack = (name) => new Float32Array(readFileSync(new URL(`node_modules/kokoro-js/voices/${name}.bin`, ROOT)).buffer.slice(0));
function mixed(mix) {
  const packs = Object.entries(mix).map(([name, weight]) => [pack(name), weight]);
  return packs[0][0].map((_, i) => packs.reduce((sum, [values, weight]) => sum + weight * values[i], 0));
}
// kokoro-js has no mix option, so this copies its own step and gives the model
// the mixed style (when `style` is set) instead of one voice's.
let style = null;
const ownStep = tts.generate_from_ids.bind(tts);
tts.generate_from_ids = async (ids, options) => {
  if (!style) return ownStep(ids, options);
  const at = 256 * Math.min(Math.max(ids.dims.at(-1) - 2, 0), 509); // same choice as kokoro-js
  const { waveform } = await tts.model({
    input_ids: ids,
    style: new Tensor('float32', style.slice(at, at + 256), [1, 256]),
    speed: new Tensor('float32', [options.speed], [1]),
  });
  return { audio: waveform.data, sampling_rate: RATE };
};

// One sentence after the other, with a short quiet gap between.
function joinWithGaps(sounds) {
  const gap = Math.round(RATE * SENTENCE_GAP);
  const out = new Float32Array(sounds.reduce((n, sound) => n + sound.length, 0) + gap * (sounds.length - 1));
  let at = 0;
  for (const sound of sounds) {
    out.set(sound, at);
    at += sound.length + gap;
  }
  return out;
}

// What a speaker says: the whole text, or (bySentence) each sentence on its own.
async function speak(text, who) {
  style = who.mix ? mixed(who.mix) : null;
  if (!who.bySentence) return say(text, who);
  const sentences = text.split(/(?<=[.!?])\s+/);
  const sounds = [];
  for (const sentence of sentences) sounds.push(await say(sentence, who));
  return joinWithGaps(sounds);
}

// The sounds (phonemes) to say for a text, instead of reading it (27 Dec 2026:
// the reader spells "Hmmmm" letter by letter, "aitch em em").
const SAY_AS = {};

// The sound of a text: from its phonemes (SAY_AS, or a text that starts with
// "ph:", e.g. --try sara "ph:hˈəmː…"), or read by the model.
async function sound(text, voice, speed) {
  const phonemes = SAY_AS[text] || (text.startsWith('ph:') ? text.slice(3) : null);
  if (!phonemes) return (await tts.generate(readable(text), { voice, speed })).audio;
  const { input_ids: ids } = tts.tokenizer(phonemes, { truncation: true });
  return (await tts.generate_from_ids(ids, { voice, speed })).audio;
}

// One voice saying one text, higher by `pitch` (read slower, then played faster).
async function say(text, { voice, speed, pitch }) {
  const audio = await sound(text, voice, speed / pitch);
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

// Samples to listen to before choosing (27 Dec 2026); the story's files stay as they are:
//   node dev/make-voice.mjs --try sara "Hmm..." "Mmmm..."   ->  dev/voice-samples/sara-1.mp3, sara-2.mp3
// Then open dev/voice-samples/index.html with Live Server.
if (process.argv[2] === '--try') {
  const [, , , who, ...texts] = process.argv;
  const dir = new URL('dev/voice-samples/', ROOT);
  mkdirSync(dir, { recursive: true });
  for (const [i, text] of texts.entries()) {
    writeFileSync(new URL(`${who}-${i + 1}.mp3`, dir), mp3(level(await speak(text, CAST[who]), CAST[who].loud)));
    console.log(`${who}-${i + 1}.mp3`, text);
  }
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });
const { scenes } = JSON.parse(readFileSync(new URL('data/content/story.json', ROOT), 'utf8'));
const files = {};
const before = JSON.parse(readFileSync(new URL('voice.json', OUT), 'utf8')).files;
let bytes = 0;
// Every file of the story, in the order heard (js/helpers/story.js).
for (const { id, who, text } of storyVoiceLines(scenes)) {
  if (!CAST[who]) continue;
  if (!ONLY.includes(who) && before[id] === text) { files[id] = text; continue; } // kept as it is
  const data = mp3(level(await speak(text, CAST[who]), CAST[who].loud));
  writeFileSync(new URL(`${id}.mp3`, OUT), data);
  files[id] = text;
  bytes += data.length;
  console.log(id, text);
}
writeFileSync(new URL('voice.json', OUT), `${JSON.stringify({ _about: 'Made by dev/make-voice.mjs (Kokoro-82M, Apache 2.0). id = scene-line-part.', files }, null, 2)}\n`);
console.log(`${Object.keys(files).length} files, ${Math.round(bytes / 1024)} KB`);
