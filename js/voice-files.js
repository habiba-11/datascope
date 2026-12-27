// Shell layer (Part 65, 30 Nov 2026, Habiba): the story's own voice files
// (assets/voice/, made by dev/make-voice.mjs). They start at once and sound the
// same on every computer. js/voice.js plays them, and uses the browser's voice
// only for a line whose files could not be loaded.
// 27 Dec 2026 (Habiba: "sometimes the voice doesn't read"): on the live site a
// file took 2 s, and all of them loaded at once. Now they load in the order of
// the story, a few at a time, a failed one is tried again, and a sound player
// that does not start in time no longer leaves the line silent for ever.

const folder = new URL('../assets/voice/', import.meta.url);
const clips = new Map(); // "scene-line-part" -> a promise of the sound (or null)
const AT_ONCE = 3; // files loading at the same time, so the first lines come first
const TRIES = 2; // a file that fails to load is tried once more
const RESUME_WAIT = 1000; // ms for the sound player to start, else the browser's voice
let context = null;

async function loadOnce(id) {
  try {
    const response = await fetch(new URL(`${id}.mp3`, folder));
    if (!response.ok) return null;
    // An "offline" context only unpacks the file: it needs no tap from the child.
    return await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await response.arrayBuffer());
  } catch {
    return null;
  }
}

async function loadClip(id) {
  for (let i = 0; i < TRIES; i += 1) {
    const sound = await loadOnce(id);
    if (sound) return sound;
  }
  return null;
}

// The files waiting for their turn, in the order of the story.
const queue = [];
let loading = 0;
function loadNext() {
  while (loading < AT_ONCE && queue.length) {
    const { id, done } = queue.shift();
    loading += 1;
    loadClip(id).then((sound) => {
      loading -= 1;
      done(sound);
      loadNext();
    });
  }
}

// Starts loading these files (the start page and the story call it). A file
// asked for again is not loaded twice.
export function loadVoiceFiles(ids) {
  for (const id of ids) {
    if (clips.has(id)) continue;
    clips.set(id, new Promise((done) => queue.push({ id, done })));
  }
  loadNext();
}

// The sounds of these parts, or null if one is missing or takes too long.
export async function clipsFor(ids, waitMs) {
  if (!ids.length || !ids.every((id) => clips.has(id))) return null;
  const tooLong = new Promise((resolve) => { setTimeout(() => resolve([null]), waitMs); });
  const sounds = await Promise.race([Promise.all(ids.map((id) => clips.get(id))), tooLong]);
  return sounds.every(Boolean) ? sounds : null;
}

// Starts the sound player, or says false if it does not start in time (a
// browser can keep it waiting for ever).
async function startPlayer() {
  context = context || new AudioContext();
  if (context.state === 'running') return true;
  const tooLong = new Promise((resolve) => { setTimeout(() => resolve(false), RESUME_WAIT); });
  await Promise.race([context.resume(), tooLong]);
  return context.state === 'running';
}

// Plays sounds one after the other, `gap` seconds apart. Returns a stop
// function, or null if the browser does not let us play.
export async function playClips(sounds, gap, { onPart, onEnd }) {
  try {
    if (!(await startPlayer())) return null;
  } catch {
    return null;
  }
  let stopped = false;
  let source = null;
  let timer = null;
  function play(i) {
    if (stopped) return;
    source = context.createBufferSource();
    source.buffer = sounds[i];
    source.connect(context.destination);
    source.onended = () => {
      if (stopped) return;
      if (i === sounds.length - 1) onEnd();
      else timer = setTimeout(() => play(i + 1), gap * 1000);
    };
    source.start();
    onPart(i);
  }
  play(0);
  return () => {
    stopped = true;
    clearTimeout(timer);
    try { source.stop(); } catch { /* it has not started, or it is over */ }
  };
}
