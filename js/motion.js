// Small happy motions, each with its sound. Simple ones are CSS; bigger ones use GSAP
// (js/vendor/gsap.min.js). Reduced motion stops them, and without GSAP the page still works.
import {
  playSound, playFirework, loadRecording, playRecording,
} from './sounds.js';
import { RISE_SECONDS } from './helpers/fireworks.js';
import { launchFirework } from './fireworks.js';
import { blastConfetti } from './confetti.js';
import { pipMoodFor } from './pip.js';
import { iconHTML } from './icon-text.js';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The same timings as the motion tokens in theme.css (seconds).
export const MOTION = { fast: 0.25, medium: 0.45, slow: 0.8, spring: 'back.out(1.7)', out: 'power3.out' };

// GSAP, or null when it may not or cannot run (reduced motion, or not loaded).
function gsapOrNull() {
  return !reduceMotion() && window.gsap ? window.gsap : null;
}

// A hidden tab does not need to animate: pause everything until it is back.
if (typeof document !== 'undefined' && window.gsap) {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) window.gsap.globalTimeline.pause();
    else window.gsap.globalTimeline.resume();
  });
}

// Plays a CSS animation class on an element, even if it is already playing.
export function animate(element, name) {
  if (!element) return;
  element.classList.remove(name);
  void element.offsetWidth; // forces the browser to restart the animation
  element.classList.add(name);
  element.addEventListener('animationend', () => element.classList.remove(name), { once: true });
}

// Pip reacts: 'hop' (a happy hop, wings up) or 'think' (a head tilt, eyes up, "?").
export function pipReacts(name) {
  // Every Pip on the page: the one in the card and big Pip beside it.
  document.querySelectorAll('.pip-mascot').forEach((pip) => animate(pip, name));
  pipMoodFor(name === 'think' ? 'think' : 'cheer');
}

// Tells big Pip (js/pip-stand.js) to say a line for this event, through an event on the window.
function pipLine(event) {
  window.dispatchEvent(new CustomEvent('datascope:pip', { detail: { event } }));
}

// ---------- GSAP helpers ----------

// Elements spring in one after another. `keepStyle`: true when their own inline style
// (e.g. a bar's width) must stay afterwards.
export function stagger(elements, { each = 0.08, from = { y: 16, scale: 0.85 }, keepStyle = false } = {}) {
  const gsap = gsapOrNull();
  if (!gsap || !elements.length) return;
  gsap.from(elements, {
    ...from, opacity: 0, duration: MOTION.medium, ease: MOTION.spring, stagger: each,
    ...(keepStyle ? {} : { clearProps: 'all' }),
  });
}

// A number counts up from 0 to `to` (e.g. the mean 8.4). With reduced motion,
// or without GSAP, the final number is simply shown.
export function countUp(element, to, decimals = 0) {
  const gsap = gsapOrNull();
  const show = (n) => { element.textContent = n.toFixed(decimals); };
  if (!gsap) {
    show(to);
    return;
  }
  const counter = { value: 0 };
  gsap.to(counter, { value: to, duration: MOTION.slow, ease: MOTION.out, onUpdate: () => show(counter.value), onComplete: () => show(to) });
}

// A gentle side-to-side shake (a kind "not yet", never an angry one).
export function shake(element) {
  const gsap = gsapOrNull();
  if (!gsap || !element) return;
  gsap.fromTo(element, { x: 0 }, { keyframes: { x: [-6, 6, -4, 4, 0] }, duration: MOTION.medium, ease: 'none', clearProps: 'x' });
}

// A short "look at me" pulse (e.g. a newly opened button).
export function pulse(element) {
  const gsap = gsapOrNull();
  if (!gsap || !element) return;
  gsap.fromTo(element, { scale: 1 }, { scale: 1.08, duration: MOTION.fast, yoyo: true, repeat: 3, ease: 'sine.inOut', clearProps: 'scale' });
}

// A step opens: it springs in while a lock shakes, turns into a key and an open lock, and floats away.
// Without motion it just appears.
export function unlockStep(element) {
  const gsap = gsapOrNull();
  if (!gsap || !element) return;
  const holder = element.querySelector('.step-icon') || element;
  const lock = document.createElement('span');
  lock.className = 'unlock-badge';
  lock.setAttribute('aria-hidden', 'true');
  lock.innerHTML = iconHTML('lock'); // our icons
  holder.append(lock);

  gsap.timeline({ onComplete: () => lock.remove() })
    // Clear only what the motion set: the step keeps its own inline colour
    // (--step-color). 'all' wiped it, so a new step (e.g. Plan) lost its colour.
    .from(element, { scale: 0.3, opacity: 0, duration: MOTION.medium, ease: MOTION.spring, clearProps: 'scale,opacity,transform' })
    .to(lock, { keyframes: { x: [-4, 4, -3, 3, 0] }, duration: 0.4 })
    .call(() => { lock.innerHTML = iconHTML('key'); })
    .to(lock, { rotation: 90, duration: MOTION.fast })
    .call(() => { lock.innerHTML = iconHTML('lock-open'); })
    .to(lock, { rotation: 0, scale: 1.4, duration: 0.2 })
    .to(lock, { y: -24, opacity: 0, duration: 0.35 })
    .fromTo(holder, { scale: 1 }, { scale: 1.25, duration: 0.18, yoyo: true, repeat: 1, clearProps: 'scale' }, '<');
}

// Cards flip in, one after another (e.g. earned badges on the shelf).
export function flipIn(elements) {
  const gsap = gsapOrNull();
  if (!gsap || !elements.length) return;
  gsap.from(elements, { rotationY: 180, opacity: 0, duration: MOTION.slow, ease: MOTION.spring, stagger: 0.12, clearProps: 'all' });
}

// A rubber stamp thumps down onto a card (e.g. the finished Evidence Card).
export function stamp(element) {
  const gsap = gsapOrNull();
  if (!gsap || !element) return;
  gsap.from(element, { scale: 3, opacity: 0, rotation: -40, duration: MOTION.medium, ease: 'power4.in' });
}

// ---------- big moments ----------

// Confetti for big moments (a finished phase, a level up, the Evidence Card, My journey).
// It always plays a sound, also with reduced motion (then without the confetti).
export function confetti({ sound = 'confetti' } = {}) {
  playSound(sound);
  if (reduceMotion()) return;
  blastConfetti();
}

// Fireworks behind the cards (js/fireworks.js), only on My journey; each rocket bursts where
// it can be seen. Reduced motion: only the sound, once.
export const BURST_GAP = 0.45; // seconds between two rockets

const BURST_ZONES = [
  { x: [3, 12], y: [18, 55] },
  { x: [88, 97], y: [18, 55] },
  { x: [25, 75], y: [6, 12] },
];
let burstCount = 0;

// One rocket, `delay` seconds from now. `sound`: false when the recording already has its bang.
function rocket(delay, far, sound = true) {
  const zone = BURST_ZONES[burstCount % BURST_ZONES.length];
  const between = ([from, to]) => from + Math.random() * (to - from);
  const seed = burstCount;
  burstCount += 1;
  if (sound) playFirework(delay, far);
  if (!reduceMotion()) launchFirework((between(zone.x) / 100) * innerWidth, (between(zone.y) / 100) * innerHeight, seed, delay);
}

export function fireworks({ bursts = 3 } = {}) {
  if (reduceMotion()) {
    playFirework(0);
    return;
  }
  for (let b = 0; b < bursts; b++) rocket(b * BURST_GAP, false);
}

// The finale on My journey: the fireworks recording on repeat, each rocket timed to burst on a bang
// (assets/sounds/fireworks-bangs.json). Reduced motion: the recording once, no rockets.
export const LOOP_GAP_MS = 2200; // the old loop (only without the recording)
const SHOW = new URL('../assets/sounds/fireworks-bangs.json', import.meta.url);
// The next show starts so its first bang comes this long after the last bang of the one before
// (the recording ends with about 2 s of quiet).
export const SHOW_GAP = 0.6;

// The fireworks are heard only for the first few seconds; the rockets go on without sound.
export const FIREWORKS_SOUND_SECONDS = 3.5;

// How often the show repeats (seconds): from the first bang to the last, plus the gap.
export function showPeriod(bangs) {
  return bangs[bangs.length - 1] - bangs[0] + SHOW_GAP;
}

// The bang times and the recording start loading as soon as My journey starts.
let showLoading = null;
export function prepareFireworks() {
  showLoading = showLoading || (async () => {
    try {
      const show = await (await fetch(SHOW)).json();
      // show.file is from the site's root; this file is in js/, one folder down.
      return (await loadRecording(new URL(`../${show.file}`, import.meta.url))) ? show : null;
    } catch {
      return null;
    }
  })();
  return showLoading;
}

export async function fireworksLoop() {
  const show = await prepareFireworks();
  if (!show) return madeUpLoop();
  if (reduceMotion()) {
    playRecording(0, { seconds: FIREWORKS_SOUND_SECONDS });
    return () => {};
  }
  // The sound starts just late enough for the first rocket to launch at once.
  const lead = Math.max(0, RISE_SECONDS - show.bangs[0]);
  let first = true;
  const playShow = () => {
    if (document.hidden) return;
    if (first) playRecording(lead, { seconds: FIREWORKS_SOUND_SECONDS }); // only the first show is heard
    first = false;
    // Each rocket launches RISE_SECONDS before its bang, so it bursts on it.
    for (const bang of show.bangs) rocket(lead + bang - RISE_SECONDS, true, false);
  };
  playShow();
  const timer = setInterval(playShow, showPeriod(show.bangs) * 1000);
  return () => clearInterval(timer);
}

// Without the recording: one made-up far-off firework about every 2.2 s, heard only at first.
function madeUpLoop() {
  if (reduceMotion()) {
    playFirework(0, true);
    return () => {};
  }
  const started = performance.now();
  const timer = setInterval(() => {
    const heard = performance.now() - started < FIREWORKS_SOUND_SECONDS * 1000;
    if (!document.hidden) rocket(0, true, heard);
  }, LOOP_GAP_MS);
  rocket(0, true);
  return () => clearInterval(timer);
}

// A right answer: a chime, the feedback box bounces, and Pip hops.
export function cheer(feedback) {
  playSound('correct');
  animate(feedback, 'cheer');
  pipReacts('hop');
  pipLine('correct');
}

// A wrong answer: a soft sound, a gentle wobble, and Pip thinks with you.
// Kind on purpose: trying again is part of learning, not a failure.
export function encourage(feedback) {
  playSound('tryAgain');
  animate(feedback, 'wobble');
  pipReacts('think');
  pipLine('tryAgain');
}
