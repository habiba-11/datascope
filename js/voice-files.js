// Shell layer (Part 65, 30 Nov 2026, Habiba): the story's own voice files
// (assets/voice/, made by dev/make-voice.mjs). They start at once and sound the
// same on every computer. js/voice.js plays them, and uses the browser's voice
// only for a line whose files could not be loaded.

const folder = new URL('../assets/voice/', import.meta.url);
const clips = new Map(); // "scene-line-part" -> a promise of the sound (or null)
let context = null;

async function loadClip(id) {
  try {
    const response = await fetch(new URL(`${id}.mp3`, folder));
    if (!response.ok) return null;
    // An "offline" context only unpacks the file: it needs no tap from the child.
    return await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await response.arrayBuffer());
  } catch {
    return null;
  }
}

// Starts loading every file (when the story opens), in the order of the story.
export function loadVoiceFiles(ids) {
  for (const id of ids) if (!clips.has(id)) clips.set(id, loadClip(id));
}

// The sounds of these parts, or null if one is missing or takes too long.
export async function clipsFor(ids, waitMs) {
  if (!ids.length || !ids.every((id) => clips.has(id))) return null;
  const tooLong = new Promise((resolve) => { setTimeout(() => resolve([null]), waitMs); });
  const sounds = await Promise.race([Promise.all(ids.map((id) => clips.get(id))), tooLong]);
  return sounds.every(Boolean) ? sounds : null;
}

// Plays sounds one after the other, `gap` seconds apart. Returns a stop
// function, or null if the browser does not let us play.
export async function playClips(sounds, gap, { onPart, onEnd }) {
  try {
    context = context || new AudioContext();
    if (context.state !== 'running') await context.resume();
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
