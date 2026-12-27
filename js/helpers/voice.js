// Picks the browser voice for each story speaker and prepares the words it says; js/voice.js speaks.

// How each speaker sounds: Pip a little slower and lower, the class higher.
export const VOICE_STYLE = {
  pip: { rate: 0.95, pitch: 0.9 },
  sara: { rate: 1, pitch: 1.15 },
  kids: { rate: 1.05, pitch: 1.3 },
  // a long, high "Hooray!", then quick and happy (higher than this, the voice gets weak)
  hooray: { rate: 0.9, pitch: 1.65 },
  excited: { rate: 1.1, pitch: 1.65 },
};

// A score for one voice ({ name, lang }): higher = clearer.
export function voiceScore({ name, lang }) {
  let score = 0;
  if (/natural|neural|online/i.test(name)) score += 100;
  if (/google (us|uk)/i.test(name)) score += 60;
  if (/samantha|karen|daniel|serena|moira|tessa|ava|allison|zira|jenny|aria|guy|libby|sonia/i.test(name)) score += 40;
  if (/en[-_](US|GB)/i.test(lang)) score += 10;
  if (/espeak|compact/i.test(name)) score -= 50;
  return score;
}

// Only English voices, the clearest first.
export function rankVoices(voices) {
  return voices.filter((v) => /^en/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a));
}

// How long to wait (ms): for the browser's list of voices, for a voice to start before it is
// tried again, and between stopping one line and starting the next.
export const VOICES_WAIT = 1000;
export const START_WAIT = 2500;
export const CANCEL_WAIT = 60;

// How long to wait for a line's own voice files before the browser's voice speaks (ms),
// and the pause between the parts of a line (seconds).
export const FILES_WAIT = 4000;
export const PART_PAUSE = 0.35;

// Known female and male voice names on Windows, Mac, iPad, Chromebook and in Chrome.
const FEMALE = /female|samantha|karen|serena|moira|tessa|ava|allison|zira|jenny|aria|libby|sonia|hazel|susan|catherine|linda|heera|emma|fiona|victoria|kate|michelle|natasha|clara|google us english|google uk english female/i;
const MALE = /\bmale\b|daniel|guy|ryan|alex|fred|david|mark|george|james|richard|ravi|sean|oliver|thomas|arthur|william|christopher|eric|google uk english male/i;

// The voice for a speaker, from the ranked list (or null: no voices at all).
// Sara: the best female voice; Pip: the best male voice; the class: a third one.
export function pickVoice(ranked, who) {
  if (!ranked.length) return null;
  // \bmale\b finds "Male" as a word, so it never matches inside "female".
  const female = ranked.filter((v) => FEMALE.test(v.name) && !/\bmale\b/i.test(v.name));
  const male = ranked.filter((v) => MALE.test(v.name) && !/female/i.test(v.name));
  if (who === 'sara') return female[0] || ranked[0];
  if (who === 'pip') return male[0] || ranked[Math.min(1, ranked.length - 1)];
  return female[1] || ranked[Math.min(2, ranked.length - 1)];
}

// The words as the voice should say them: "..." is a short pause, "!" is read calmly,
// and CAPITALS are lowercase (many voices spell them out letter by letter).
export function speechText(text) {
  return text
    .replace(/\.\.\./g, ',')
    .replace(/!/g, '.')
    .replace(/\b[A-Z]{2,}\b/g, (word) => word.toLowerCase());
}

// The parts of a line are said in one go, with a comma between them.
// `starts`: where each part begins; `excited`: the "!" stays, so the voice cheers.
export function joinParts(texts, excited = false) {
  if (texts.length === 1) return { spoken: excited ? texts[0] : speechText(texts[0]), starts: [0] };
  const words = texts.map((text) => speechText(text).replace(/[.,!?\s]+$/, ''));
  const starts = words.map((_, i) => words.slice(0, i).join(', ').length + (i ? 2 : 0));
  return { spoken: words.join(', '), starts };
}

// Measured (Google and Windows voices): about this long from one short answer
// to the next (ms), for voices that do not say which word they are at.
export const PART_MS = 650;

// When a sound is really heard, as [from, to] in ms (a browser says "ended" late).
// `samples`: a sound, -1 to 1.
export function talkTimes(samples, rate, quiet = 0.02, pause = 130) {
  const step = Math.round(rate / 100); // 10 ms
  const times = [];
  for (let i = 0; i < samples.length; i += step) {
    let loudest = 0;
    for (let k = i; k < Math.min(i + step, samples.length); k++) loudest = Math.max(loudest, Math.abs(samples[k]));
    if (loudest < quiet) continue;
    const from = (i / rate) * 1000;
    const last = times.at(-1);
    if (last && from - last[1] < pause) last[1] = from + 10;
    else times.push([from, from + 10]);
  }
  return times;
}

// About how long a word is heard (ms), for voices that say which word they are at.
export const wordTime = (word) => Math.max(200, 80 + word.replace(/\W/g, '').length * 65);

// How long a line takes to say, roughly (ms): a safety net in case the browser
// never says that the voice has finished.
export function speakingTime(text) {
  return Math.max(1200, text.length * 62);
}
