// Developer tool (13 Dec 2026, Habiba: "add cheering sounds ... be creative"):
// makes My journey's cheer, assets/sounds/cheer.mp3: a pretend class going
// "Wooooo!" together (Habiba, 13 Dec 2026: "no Hooray, a cheer like woooooo").
// Each child is a Kokoro-82M voice (open model, Apache 2.0; synthetic voices,
// no real person), made higher so it sounds young, started a little apart and
// placed left or right, so it sounds like a group, not one voice.
// The child's browser only plays the file; it never runs the model.
//
// Run (same tools as dev/make-voice.mjs):
//   npm install --no-save kokoro-js @breezystack/lamejs
//   node dev/make-cheer.mjs
import { writeFileSync } from 'node:fs';
import { KokoroTTS } from 'kokoro-js';
import { Mp3Encoder } from '@breezystack/lamejs';

const OUT = new URL('../assets/sounds/cheer.mp3', import.meta.url);
const RATE = 24000; // Kokoro's samples per second

// The class: who, what, how high (above 1 = younger), when (s), where (-1 left, 1 right), how loud.
// `speed`: below 1 = a longer "wooo". ("Woooo!" is read as one long "wooo"; with one o more
// the model adds an "oh" at the end, checked from its sounds, so keep 4.)
const CLASS = [
  { voice: 'af_heart', text: 'Woooo!', pitch: 1.35, speed: 0.6, at: 0, pan: -0.2, gain: 1 },
  { voice: 'am_puck', text: 'Woooo!', pitch: 1.45, speed: 0.55, at: 0.1, pan: 0.6, gain: 0.8 },
  { voice: 'af_bella', text: 'Woooo!', pitch: 1.4, speed: 0.65, at: 0.05, pan: 0.3, gain: 0.85 },
  { voice: 'af_nicole', text: 'Woooo!', pitch: 1.5, speed: 0.6, at: 0.22, pan: -0.6, gain: 0.7 },
  { voice: 'am_michael', text: 'Woooo!', pitch: 1.55, speed: 0.6, at: 0.3, pan: 0.1, gain: 0.7 },
  { voice: 'af_sky', text: 'Woooo!', pitch: 1.45, speed: 0.55, at: 0.4, pan: 0.45, gain: 0.6 },
  { voice: 'bf_emma', text: 'Woooo!', pitch: 1.4, speed: 0.65, at: 0.15, pan: -0.4, gain: 0.6 },
];

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });

// One child: the voice read a little slower, then played faster (higher).
async function child({ voice, text, pitch, speed }) {
  const { audio } = await tts.generate(text, { voice, speed: speed / pitch });
  const out = new Float32Array(Math.floor(audio.length / pitch));
  for (let i = 0; i < out.length; i++) {
    const at = i * pitch;
    const a = Math.floor(at);
    out[i] = audio[a] + ((audio[a + 1] ?? 0) - audio[a]) * (at - a);
  }
  return out;
}

// Everyone together, in stereo (left and right).
const voices = [];
for (const kid of CLASS) voices.push({ ...kid, sound: await child(kid) });
const length = Math.max(...voices.map((v) => Math.round(v.at * RATE) + v.sound.length));
const left = new Float32Array(length);
const right = new Float32Array(length);
for (const { sound, at, pan, gain } of voices) {
  const start = Math.round(at * RATE);
  // Equal-power panning: the same loudness wherever the child stands.
  const l = Math.cos(((pan + 1) * Math.PI) / 4) * gain;
  const r = Math.sin(((pan + 1) * Math.PI) / 4) * gain;
  sound.forEach((v, i) => { left[start + i] += v * l; right[start + i] += v * r; });
}

// Never clipped, and a soft fade at the end.
let peak = 0;
for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
const fade = Math.round(RATE * 0.15);
for (let i = 0; i < length; i++) {
  const g = (0.9 / peak) * Math.min(1, (length - i) / fade);
  left[i] *= g;
  right[i] *= g;
}

const ints = (s) => Int16Array.from(s, (v) => Math.round(v * 32767));
const encoder = new Mp3Encoder(2, RATE, 96);
const [L, R] = [ints(left), ints(right)];
const chunks = [];
for (let i = 0; i < length; i += 1152) chunks.push(Buffer.from(encoder.encodeBuffer(L.subarray(i, i + 1152), R.subarray(i, i + 1152))));
chunks.push(Buffer.from(encoder.flush()));
writeFileSync(OUT, Buffer.concat(chunks));
console.log(`cheer.mp3: ${(length / RATE).toFixed(2)} s, ${Math.round(Buffer.concat(chunks).length / 1024)} KB`);
