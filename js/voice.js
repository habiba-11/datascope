// Shell layer: read-aloud for the story (Part 44c, Round 4). Part 65 (30 Nov
// 2026, Habiba: "the voice is not clear"): a line can have its own voice files
// (js/voice-files.js); Part 66: only Sara's lines do. Any other line, or one
// whose files cannot be loaded, is said by the browser's own voice, with a
// different voice and pitch for Pip, Sara and the class. Its choice and the spoken words are in helpers/voice.js (tested). onStart and onEnd come from the voice itself, so
// a mouth moves only while that line is really being said.
// Part 64a (30 Nov 2026, Habiba: "the voice sometimes doesn't work, sometimes
// it is late"): a line waits for the browser's list of voices, and a voice that
// fails or stays silent is tried again. A line can have parts ("Nine!",
// "Eight!"): onPart(i) is called as the voice reaches each one.
import {
  rankVoices, pickVoice, joinParts, speakingTime, talkTimes, wordTime, VOICE_STYLE, PART_MS,
  VOICES_WAIT, START_WAIT, CANCEL_WAIT, FILES_WAIT, PART_PAUSE,
} from './helpers/voice.js';
import { VOICE_TIMES } from './helpers/voice-times.js';
import { clipsFor, playClips } from './voice-files.js';

let ranked = []; // the best English voices first
let current = 0; // the number of the line being said, so an old line's events are ignored
let timers = [];
let stopClips = null; // stops the voice files being played
let partTimers = []; // when the parts of the line start, if the voice does not say
let mouthTimers = []; // when the mouth opens and closes
// The utterance being said. Chrome can throw away one that nothing points to,
// and then it never says that it has ended. (Read by nobody, on purpose.)
let saying = null;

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
  partTimers.forEach(clearTimeout);
  partTimers = [];
}

// Says `parts` (a text, or a list of texts said one after the other) as `who`
// ('pip', 'sara' or 'kids'). `files`: the ids of the parts' voice files.
// `style`: another way to say it ("excited": VOICE_STYLE). onMouth(true / false):
// the voice is really heard now, or it is quiet (Part 68). `cutTail`: the line is
// over when the voice is quiet (it does not wait for the silence at its end).
export function speak(who, parts, {
  files = [], style = '', cutTail = false, onStart = () => {}, onMouth = () => {}, onPart = () => {}, onEnd = () => {},
} = {}) {
  const texts = [].concat(parts);
  const excited = Boolean(style);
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

  // The mouth moves at these times ([from, to] in ms from now), and only then.
  function moveMouth(times) {
    mouthTimers.forEach(clearTimeout);
    mouthTimers = times.flatMap(([from, to]) => [
      setTimeout(() => onMouth(true), from), setTimeout(() => onMouth(false), to),
    ]);
    if (cutTail && times.length) mouthTimers.push(setTimeout(finish, times.at(-1)[1] + 20));
  }

  function finish() {
    if (isOld()) return;
    clearTimers();
    moveMouth([]);
    onMouth(false);
    texts.forEach((_, i) => startPart(i)); // nothing stays hidden, whatever happened
    saying = null;
    onEnd();
  }

  // No voice at all: the parts still come one by one, and the line still ends.
  function withoutVoice() {
    let at = 0;
    onStart();
    onMouth(true);
    texts.forEach((text, i) => {
      later(() => startPart(i), at);
      at += speakingTime(text);
    });
    later(finish, at);
  }

  // Says the line in ONE go: every sentence has silence at its end, so four
  // short answers said apart were slow (Part 67). Tries 1 and 2 use the speaker's
  // own voice: Pip must always sound like Pip. Only then, for this line alone,
  // a voice stored on the computer (the internet may be off).
  function attempt(number) {
    if (isOld()) return;
    clearTimers();
    const onComputer = ranked.filter((v) => v.localService);
    const voice = pickVoice(number < 3 || !onComputer.length ? ranked : onComputer, who);
    const { spoken, starts } = joinParts(texts, excited);
    let started = false;
    let over = false; // this try has ended or failed: its late events are ignored

    function failed() {
      if (isOld() || over) return;
      over = true;
      synth().cancel();
      clearTimers();
      if (number < 3) later(() => attempt(number + 1), CANCEL_WAIT);
      else withoutVoice();
    }

    function ended() {
      if (over) return;
      over = true;
      finish();
    }

    const line = new SpeechSynthesisUtterance(spoken);
    if (voice) {
      line.voice = voice;
      line.lang = voice.lang;
    }
    Object.assign(line, VOICE_STYLE[style] || VOICE_STYLE[who] || VOICE_STYLE.pip);
    // When this voice is heard in these words, if it was measured.
    const times = VOICE_TIMES[voice?.name]?.[spoken];
    line.volume = 1;
    line.onstart = () => {
      if (isOld() || over) return;
      started = true;
      clearTimers();
      // A safety net: some browsers never say that a line has ended.
      later(ended, speakingTime(spoken) + 2500);
      onStart();
      startPart(0);
      if (times) moveMouth(times);
      else onMouth(true); // not measured: until it ends, or its words are told
      // A voice that does not say which word it is at (Google's): by the clock.
      const partAt = (k) => (times?.length === starts.length ? times[k][0] : k * PART_MS);
      partTimers = starts.slice(1).map((_, k) => setTimeout(() => { if (!isOld()) startPart(k + 1); }, partAt(k + 1)));
    };
    // A voice that says which word it is at: exactly then.
    line.onboundary = (event) => {
      if (isOld() || over) return;
      partTimers.forEach(clearTimeout);
      startPart(starts.findLastIndex((at) => at <= event.charIndex));
      onMouth(true);
      moveMouth([[0, wordTime(spoken.slice(event.charIndex).split(/\s/)[0])]]);
    };
    line.onend = ended;
    // Before the voice started: try again. After: the line is just over.
    line.onerror = () => (started ? ended() : failed());
    saying = line;
    later(failed, START_WAIT); // silent for too long
    synth().resume(); // a browser can be left "paused", and then it says nothing
    synth().speak(line);
  }

  // The line's own files. Says whether they are playing.
  async function withFiles() {
    const sounds = await clipsFor(files, FILES_WAIT);
    if (isOld() || !sounds) return false;
    const stop = await playClips(sounds, PART_PAUSE, {
      onPart: (i) => {
        if (isOld()) return;
        if (i === 0) onStart();
        startPart(i);
        moveMouth(talkTimes(sounds[i].getChannelData(0), sounds[i].sampleRate));
      },
      onEnd: finish,
    });
    if (isOld()) stop?.(); // the child moved on in the meantime
    else stopClips = stop;
    return Boolean(stop);
  }

  function withBrowserVoice() {
    if (isOld()) return;
    if (!synth()) {
      withoutVoice();
      return;
    }
    // Speaking in the same moment as a cancel can lose the new line.
    waitForVoices(() => (wasBusy ? later(() => attempt(1), CANCEL_WAIT) : attempt(1)));
  }

  if (!files.length) withBrowserVoice();
  else withFiles().then((playing) => { if (!playing) withBrowserVoice(); });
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
  mouthTimers.forEach(clearTimeout);
  mouthTimers = [];
  saying = null;
  stopClips?.();
  stopClips = null;
  try {
    synth().cancel();
  } catch {
    // No read-aloud in this browser.
  }
}
