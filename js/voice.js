// Shell layer: read-aloud for the story (Part 44c, Round 4). The browser's own
// voice says each line (no sound files), with a different voice and pitch for
// Pip, Sara and the class. The choice of voice and the spoken words are in
// helpers/voice.js (tested). onStart and onEnd come from the voice itself, so
// a mouth moves only while that line is really being said.
// Part 64a (30 Nov 2026, Habiba: "the voice sometimes doesn't work, sometimes
// it is late"): a line waits for the browser's list of voices, and a voice that
// fails or stays silent is tried once more with another voice. A line can have
// parts ("Nine!", "Eight!"): onPart(i) is called as the voice starts each one.
import {
  rankVoices, pickVoice, speechText, speakingTime, VOICE_STYLE,
  VOICES_WAIT, START_WAIT, CANCEL_WAIT,
} from './helpers/voice.js';

let ranked = []; // the best English voices first
let current = 0; // the number of the line being said, so an old line's events are ignored
let timers = [];
// The utterances being said. Chrome can throw away one that nothing points to,
// and then it never says that it has ended. (Read by nobody, on purpose.)
let saying = [];
const silent = new Set(); // the names of voices that did not speak: not used again

const synth = () => globalThis.speechSynthesis;

function loadVoices() {
  try {
    ranked = rankVoices(synth().getVoices());
  } catch {
    ranked = [];
  }
}

// The browser lists its voices a moment after the page opens.
if (synth()) {
  loadVoices();
  synth().addEventListener('voiceschanged', loadVoices);
}

const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

// Says `parts` (a text, or a list of texts said one after the other) as `who`
// ('pip', 'sara' or 'kids').
export function speak(who, parts, { onStart = () => {}, onPart = () => {}, onEnd = () => {} } = {}) {
  const texts = [].concat(parts);
  const wasBusy = Boolean(synth() && (synth().speaking || synth().pending));
  stopSpeaking(); // also makes every older line "old"
  const mine = current;
  const isOld = () => mine !== current;

  let shown = -1; // the last part that started
  function startPart(i) {
    if (i <= shown) return;
    shown = i;
    onPart(i);
  }

  function finish() {
    if (isOld()) return;
    clearTimers();
    texts.forEach((_, i) => startPart(i)); // nothing stays hidden, whatever happened
    saying = [];
    onEnd();
  }

  // No voice at all: the parts still come one by one, and the line still ends.
  function withoutVoice() {
    let at = 0;
    onStart();
    texts.forEach((text, i) => {
      later(() => startPart(i), at);
      at += speakingTime(text);
    });
    later(finish, at);
  }

  function attempt(number) {
    if (isOld()) return;
    clearTimers();
    // A voice that stayed silent is not used again, if there is another one.
    const usable = ranked.filter((v) => !silent.has(v.name));
    const voice = pickVoice(usable.length ? usable : ranked, who);
    let started = false;
    let over = false; // this try has ended or failed: its late events are ignored

    function failed() {
      if (isOld() || over) return;
      over = true;
      if (voice) silent.add(voice.name);
      synth().cancel();
      clearTimers();
      if (number === 1) later(() => attempt(2), CANCEL_WAIT);
      else withoutVoice();
    }

    function ended() {
      if (over) return;
      over = true;
      finish();
    }

    saying = texts.map((text, i) => {
      const line = new SpeechSynthesisUtterance(speechText(text));
      if (voice) {
        line.voice = voice;
        line.lang = voice.lang;
      }
      Object.assign(line, VOICE_STYLE[who] || VOICE_STYLE.pip);
      line.volume = 1;
      line.onstart = () => {
        if (isOld() || over) return;
        if (!started) {
          started = true;
          clearTimers();
          // A safety net: some browsers never say that a line has ended.
          later(ended, texts.reduce((total, t) => total + speakingTime(t) + 2500, 0));
          onStart();
        }
        startPart(i);
      };
      line.onend = () => { if (i === texts.length - 1) ended(); };
      // Before the voice started: try again. After: the line is just over.
      line.onerror = () => (started ? ended() : failed());
      return line;
    });
    later(failed, START_WAIT); // silent for too long
    synth().resume(); // a browser can be left "paused", and then it says nothing
    saying.forEach((line) => synth().speak(line));
  }

  if (!synth()) {
    withoutVoice();
    return;
  }
  // Speaking in the same moment as a cancel can lose the new line.
  waitForVoices(() => (wasBusy ? later(() => attempt(1), CANCEL_WAIT) : attempt(1)));
}

// Goes on once the voices are there (or the wait is over: then the browser's
// own voice speaks).
function waitForVoices(then, waited = 0) {
  if (!ranked.length) loadVoices();
  if (ranked.length || waited >= VOICES_WAIT) then();
  else later(() => waitForVoices(then, waited + 50), 50);
}

export function stopSpeaking() {
  current += 1; // the events of the line being stopped are ignored
  clearTimers();
  saying = [];
  try {
    synth().cancel();
  } catch {
    // No read-aloud in this browser.
  }
}
