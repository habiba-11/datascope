import { mountShell, exploreCardTabsHTML } from '../app.js';
import { logEvent } from '../helpers/log.js';
import { createAnswerHint } from '../helpers/prompts.js';
import { chanceAnswers } from '../helpers/suggestions.js';
import { finishPhase, isPhaseDone } from '../phase-progress.js';
import { loadContent, loadSharedAnswers } from '../helpers/scenarios.js';
import { getSelectedScenarioId, loadRoomState, saveRoomState } from '../storage/save.js';
import { toPct, theoryText, theoryWords, outcomeRows, trialMessage } from '../helpers/chance.js';
import { certaintyButtonsHTML } from '../helpers/certainty.js';
import { pipSay } from '../pip.js';
import { taskCardHTML, pipLineHTML, miniStepperHTML } from '../task-card.js';
import { setupActionBar } from '../action-bar.js';
import { wireChoiceCards } from '../choices.js';
import { setIconLine, iconLineHTML, iconHTML } from '../icon-text.js';
import {
  deviceHTML, tokenHTML, dieFaceHTML, playDevice, resetDevice, isSpinner, deviceKind, SPINNER_COLOURS,
} from '../chance-devices.js';

// Part 71 (20 Dec 2026, UI/UX experts): the die is flat in this room (one face
// shows), and a die's outcomes show their dots next to the number.
const isDie = (device) => deviceKind(device) === 'dice';
const drawDevice = (device, options = {}) => deviceHTML(device, { flat: true, ...options });
const outcomeMark = (device, o) => (isDie(device) ? dieFaceHTML(Number(o)) : tokenHTML(o));
// "2 dots = 2": the dots on the die are the number.
const dotsLine = (n) => `Count the dots: ${n} ${n === '1' ? 'dot' : 'dots'} = ${n}.`;

// `verb` is the device's own word for one go, used in the messages.
// `sub` and `art` are for its picker card (f12 design, 4 Nov 2026).
// `lands` and `noun` (Part 71): "The dice lands on 2...", "See all the numbers".
const DEVICES = {
  coin: { label: 'Fair coin', sub: '2 sides', art: 'plan-light', verb: 'flips', ing: 'Flipping', lands: 'lands on', noun: 'sides', outcomes: ['Heads', 'Tails'], weights: [1, 1], target: 'Heads' },
  dice: { label: 'Dice', sub: '6 sides: 1 to 6', art: 'conclude-light', verb: 'rolls', ing: 'Rolling', lands: 'lands on', noun: 'numbers', outcomes: ['1', '2', '3', '4', '5', '6'], weights: [1, 1, 1, 1, 1, 1], target: '6' },
  spinner: { label: 'Fair spinner', sub: '4 equal parts', art: 'collect-light', verb: 'spins', ing: 'Spinning', lands: 'stops on', noun: 'colours', outcomes: ['Red', 'Blue', 'Green', 'Yellow'], weights: [1, 1, 1, 1], target: 'Blue' },
  unfairSpinner: { label: 'Unfair spinner', sub: 'one big part', art: 'ask-light', verb: 'spins', ing: 'Spinning', lands: 'stops on', noun: 'colours', outcomes: ['Red', 'Blue', 'Green', 'Yellow'], weights: [4, 1, 1, 1], target: 'Red' },
};

// Chance Lab in the 3-zone layout (UI guide): Explore tabs on the card, a
// mini stepper, and ONE primary button that says what it does ("Spin 500 times").
// Part 71 (20 Dec 2026, UI/UX experts): the old "Test it" step is now two steps.
// "Try once" shows only where it landed (the others only if the child asks).
// "Test many times" says first WHY we test many times, and then shows only the
// outcome we track (the others again only if the child asks).
const STEP_LABELS = ['Pick a game', 'How likely?', 'Try once', 'Test many times'];
const RUN_SIZES = [10, 50, 500];
const SIZE_CAPTIONS = { 10: '10 times: a quick look.', 50: '50 times: a better look.', 500: '500 times: the best look!' };
const RECENT_SHOWN = 12; // the last results, as small tokens

const taskComplete = { 1: false, 2: false, 3: false, 4: false };
let onceTries = 0; // how many single tries in "Try once"
let lastOnce = null; // the last single try's outcome (shown again after a page change)
let currentTask = 1;
let bar = null;
let hint = null; // the "why" answers: they follow the device the child picked
let whyWords = null;
let runSize = 10; // chosen on the 10 / 50 / 500 dials
let running = false; // the device is moving: the button waits until it stops
let rating = null; // the certainty word picked in step 2
let story = '';
let selectedDevice = null;
// The last trial run for the selected device, so feedback can honestly say
// whether a bigger run came out closer to the theory or not.
let previousRun = null;
// Part 60e: the last test, as shown (so it can be shown again after a page change).
let lastRun = null;
let scenarioId = null;
let restoring = true; // nothing is saved while the room is being rebuilt
// What the child did, for the feedback card at the end (Part 16).
const chanceFacts = { rating: '', target: '', runSizes: [], pct500: null, theoryText: '' };

async function init() {
  // Only the story follows the scenario; the 4 devices stay the same for everyone.
  scenarioId = getSelectedScenarioId();
  const { chanceLab } = await loadContent(scenarioId);
  whyWords = (await loadSharedAnswers()).chanceWhy;

  story = chanceLab.story;
  mountShell({
    step: 'explore',
    accent: 'explore',
    explorePage: 'chance',
    phase: 'chance',
    contentHTML: taskCardHTML({
      tabsHTML: exploreCardTabsHTML(),
      bodyHTML: `
        <div id="stepper"></div>
        ${pipLineHTML(story, ':die: Pick a chance game')}

        <section class="task" data-task="1">
          <div class="device-grid" id="device-grid" aria-label="Chance games">
            ${Object.entries(DEVICES).map(([key, d], i) => `
              <button class="device-card m-pop" style="--i: ${i}" data-key="${key}" type="button">
                <span class="device-art cl-floaty" style="--art: var(--color-${d.art}); --float-delay: ${-i * 0.7}s" aria-hidden="true">${drawDevice(d, { start: 5 })}</span>
                <span class="device-label">${d.label}</span>
                <span class="device-sub">${d.sub}</span>
              </button>`).join('')}
          </div>
          <div class="outcomes-box" id="outcomes-box" hidden>
            <h2 class="outcomes-title">Everything that could happen</h2>
            <div class="outcomes-row">
              <div class="outcomes-spinner cl-floaty" id="outcomes-spinner" aria-hidden="true"></div>
              <div class="outcome-chips" id="outcome-chips"></div>
            </div>
            <p class="outcomes-note" id="outcomes-note" hidden></p>
          </div>
        </section>

        <section class="task" data-task="2" hidden>
          <div class="predict-layout">
            <div class="predict-art cl-floaty" id="predict-art" aria-hidden="true"></div>
            <div>
              <div class="likely-ruler" aria-hidden="true"></div>
              <div class="likely-ends" aria-hidden="true"><span>won't happen</span><span>will happen</span></div>
              <div class="certainty-scale likely-scale" id="certainty-scale" role="group" aria-label="How likely">
                ${certaintyButtonsHTML()}
              </div>
              <label for="predict-reason" class="reason-label">Why do you think so?</label>
              <textarea id="predict-reason" class="reason-input" rows="2" placeholder="Because..."></textarea>
              <div class="hint-list-slot" id="why-hints"></div>
              <p class="feedback" id="predict-feedback" hidden></p>
            </div>
          </div>
        </section>

        <section class="task" data-task="3" hidden>
          <div class="test-layout">
            <div class="lab-table">
              <div class="trial-device cl-floaty" id="once-device" aria-hidden="true"></div>
              <button class="btn btn-main run-btn" id="once-btn" type="button"></button>
            </div>
            <div class="once-side">
              <p class="once-goal" id="once-goal"></p>
              <p class="compare-empty" id="once-empty">Press the green button. Where will it land?</p>
              <div class="once-card" id="once-card" aria-live="polite" hidden></div>
              <button class="btn see-all-btn" id="once-see-all" type="button" aria-expanded="false" aria-controls="once-all" hidden></button>
              <ul class="once-all" id="once-all" hidden></ul>
            </div>
          </div>
        </section>

        <section class="task" data-task="4" hidden>
          <div class="test-layout">
            <div class="lab-table">
              <div class="trial-device cl-floaty" id="trial-device" aria-hidden="true"></div>
              <p class="trial-result" id="trial-result" aria-live="polite"></p>
              <p class="size-question" id="size-question">How many times?</p>
              <div class="size-dials" id="size-dials" role="group" aria-labelledby="size-question">
                ${RUN_SIZES.map((n) => `<button class="size-dial" data-value="${n}" type="button">${n}<small>times</small></button>`).join('')}
              </div>
              <p class="size-caption" id="size-caption"></p>
              <!-- The run button sits under the device (Habiba, 4 Nov 2026), not in the bottom bar. -->
              <button class="btn btn-main run-btn" id="run-btn" type="button"></button>
            </div>
            <div>
              <div class="why-many">
                <h2 class="panel-title">${iconLineHTML(':bulb: Why test many times?')}</h2>
                <ul id="why-many-list"></ul>
              </div>
              <div class="compare-head">
                <h2 class="panel-title">Should happen vs. did happen</h2>
                <span class="compare-key"><i class="key-should"></i>Should</span>
                <span class="compare-key"><i class="key-did"></i>Did</span>
              </div>
              <p class="compare-empty" id="compare-empty">Run a test to see what really happens.</p>
              <div class="outcome-rows" id="outcome-rows"></div>
              <p class="feedback" id="trial-feedback" hidden></p>
              <button class="btn see-all-btn" id="many-see-all" type="button" aria-expanded="false" aria-controls="outcome-rows" hidden></button>
              <div class="recent" id="recent" hidden></div>
            </div>
          </div>
        </section>`,
    }),
  });

  bar = setupActionBar({ back: null, primary: { label: '' } });
  setupDevicePicker();
  setupPredict();
  setupOnce();
  setupTrials();
  setupSeeAll();
  // Part 60e: back in this room? The same step, with the answers still there.
  const saved = loadRoomState('chance-lab', scenarioId);
  if (saved) restore(saved);
  restoring = false;
  showTask(saved ? saved.task : 1);
}

const TASK_QUESTIONS = [':die: Pick a chance game', '', '', ':repeat: Test it many times'];
const PIP_LINES = [
  null, // the story
  'Guess first. Then test it!',
  'Try it once. Where will it land?',
  'Pick how many times. Then press the green button!',
];

function showTask(n) {
  document.querySelectorAll('.task').forEach((el) => {
    el.hidden = Number(el.dataset.task) !== n;
  });
  currentTask = n;
  remember();
  document.getElementById('stepper').innerHTML = miniStepperHTML(STEP_LABELS, n - 1);
  let question = TASK_QUESTIONS[n - 1];

  if (n === 2 && selectedDevice) {
    // The device again (spinners with their slice names), so the child can see
    // the slice sizes while deciding.
    document.getElementById('predict-art').innerHTML = drawDevice(selectedDevice, { labels: true, start: 5 });
    question = `How likely is it that the ${selectedDevice.label.toLowerCase()} lands on ${selectedDevice.target}?`;
  }
  if (n === 3 && selectedDevice) question = `:tap: ${runWord(selectedDevice)} it once. What do you get?`;
  if (n === 4 && selectedDevice) showWhyMany(selectedDevice);
  setIconLine(document.querySelector('.task-question'), question);
  pipSay(PIP_LINES[n - 1] || story);
  bar.setBack(n === 1 ? { label: 'Number Lab', href: 'number-lab.html' } : { label: 'Back', onClick: () => showTask(n - 1) });
  bar.setHint(n === 2 ? hint.button : null);
  refreshPrimary();
}

// "flips" -> "Flip": the device's own word, for the run button.
const runWord = (device) => device.verb[0].toUpperCase() + device.verb.slice(1, -1);

// The run button on the lab table: "Roll 50 times", or "Rolling..." while
// the device moves. It invites a tap (nudge) until the first test is done.
function refreshRunButton() {
  const button = document.getElementById('run-btn');
  if (!selectedDevice) return;
  const tested = chanceFacts.runSizes.length > 0;
  setIconLine(button, running ? `:clock: ${selectedDevice.ing}...` : `:play: ${runWord(selectedDevice)} ${runSize} times`);
  button.disabled = running;
  button.classList.toggle('m-nudge', !running && !tested);
  // "Try once": "Roll once", then "Roll again".
  const once = document.getElementById('once-btn');
  setIconLine(once, running ? `:clock: ${selectedDevice.ing}...` : `:play: ${runWord(selectedDevice)} ${onceTries ? 'again' : 'once'}`);
  once.disabled = running;
  once.classList.toggle('m-nudge', !running && !onceTries);
  document.getElementById('size-caption').textContent = SIZE_CAPTIONS[runSize];
}

// The ONE primary button: what it says depends on the step and what is done.
// On the test step it only finishes; the run button is on the lab table.
function refreshPrimary() {
  refreshRunButton();
  const tested = chanceFacts.runSizes.length > 0;
  const reasonGiven = document.getElementById('predict-reason').value.trim() !== '';
  if (currentTask === 1) {
    bar.setPrimary(selectedDevice
      ? { label: 'Next: How likely? →', ready: true, onClick: () => showTask(2) }
      : { label: '', enabled: false, whyDisabled: ':tap: Pick a game first' });
  } else if (currentTask === 2) {
    if (!rating) bar.setPrimary({ label: '', enabled: false, whyDisabled: ':tap: Pick how likely' });
    else if (!reasonGiven) bar.setPrimary({ label: '', enabled: false, whyDisabled: ':pencil: Say why first' });
    else bar.setPrimary({ label: 'Next: Try once →', ready: true, onClick: () => showTask(3) });
  } else if (currentTask === 3) {
    bar.setPrimary(onceTries && !running
      ? { label: 'Next: Test many times →', ready: true, onClick: () => showTask(4) }
      : { label: '', enabled: false, whyDisabled: running ? `:clock: ${selectedDevice.ing}...` : ':tap: Try it once first' });
  } else if (running || !tested) {
    bar.setPrimary({ label: '', enabled: false, whyDisabled: running ? `:clock: ${selectedDevice.ing}...` : ':tap: Test it first' });
  } else if (isPhaseDone('chance') && taskComplete[4]) {
    bar.setPrimary({ label: ':flag: Next: Evidence Board →', ready: true, onClick: () => { location.href = 'evidence-board.html'; } });
  } else {
    bar.setPrimary({ label: ":check: I'm done testing", ready: true, onClick: () => finishPhase('chance', withYourWork()).then(refreshPrimary) });
  }
}

function markComplete(taskNum) {
  taskComplete[taskNum] = true;
  if (currentTask === taskNum) refreshPrimary();
}

// The facts for the summary card, with the child's "why" for "Your work".
function withYourWork() {
  return {
    ...chanceFacts,
    reason: document.getElementById('predict-reason').value.trim(),
    reasonSource: hint ? hint.answerFields().answerSource : null,
  };
}

function setupDevicePicker() {
  wireChoiceCards(document.getElementById('device-grid'), '.device-card', (card) => {
    // Part 60e (bug): tapping the game already chosen (after Back) wiped the
    // child's test results. The same game keeps everything.
    if (DEVICES[card.dataset.key] === selectedDevice) {
      markComplete(1);
      return;
    }
    const reasonBox = document.getElementById('predict-reason');
    // Another device means another question, so its answers and its "why" start afresh.
    if (DEVICES[card.dataset.key] !== selectedDevice) {
      reasonBox.value = '';
      hint = createAnswerHint('chance-why', 'chance-lab', chanceAnswers(whyWords, DEVICES[card.dataset.key]), reasonBox);
      document.getElementById('why-hints').replaceChildren(hint.list);
    }
    selectedDevice = DEVICES[card.dataset.key];
    previousRun = null;
    lastRun = null;
    onceTries = 0;
    lastOnce = null;
    taskComplete[3] = false;
    taskComplete[4] = false;
    chanceFacts.runSizes = []; // a new device starts a new experiment
    chanceFacts.pct500 = null;

    showOutcomes(selectedDevice);
    drawTrialDevice(selectedDevice);
    document.getElementById('outcomes-box').hidden = false;

    markComplete(1);
  });
}

// Lists every outcome. Spinners are also drawn, with each part sized by its
// weight, so the unfair spinner LOOKS unfair (Papers 12, 13: "everything is
// equally likely" is the hardest misconception to fix).
function showOutcomes(device) {
  const spinner = isSpinner(device);
  const total = device.weights.reduce((a, b) => a + b, 0);
  const picture = document.getElementById('outcomes-spinner');
  picture.innerHTML = spinner ? deviceHTML(device, { labels: true }) : '';
  picture.hidden = !spinner;
  document.getElementById('outcome-chips').innerHTML = device.outcomes
    .map((o, i) => `<span class="outcome-chip">${outcomeMark(device, o)}${o}${spinner ? `<small>${device.weights[i]} of ${total} parts</small>` : ''}</span>`)
    .join('');
  // The die: say once, simply, how to read it.
  const note = document.getElementById('outcomes-note');
  note.hidden = !isDie(device);
  note.textContent = 'A dice has 6 sides. Each side has 1 to 6 dots. Count the dots: that is the number.';
}

// The device on both lab tables (Try once, Test many times), big; the
// "did" bars start empty and every "see the others" list starts closed.
function drawTrialDevice(device) {
  resetDevice();
  document.getElementById('once-device').innerHTML = drawDevice(device, { labels: true });
  document.getElementById('once-goal').innerHTML = iconLineHTML(`:target: We are looking for: `)
    + `<span class="once-goal-mark">${outcomeMark(device, device.target)}<b>${device.target}</b></span>`; // our own words only
  document.getElementById('once-card').hidden = true;
  document.getElementById('once-empty').hidden = false;
  setSeeAll('once', false);
  document.getElementById('once-see-all').hidden = true;
  setSeeAll('many', false);
  document.getElementById('many-see-all').hidden = true;
  document.getElementById('trial-device').innerHTML = drawDevice(device, { labels: true });
  document.getElementById('trial-result').textContent = '';
  document.getElementById('recent').innerHTML = '';
  document.getElementById('compare-empty').hidden = false;
  document.getElementById('trial-feedback').hidden = true;
  const none = new Map(device.outcomes.map((o) => [o, 0]));
  const rows = document.getElementById('outcome-rows');
  // Only the goal's card shows at first (Part 71). "See all" puts every card
  // side by side: 3 across for the die (2 rows), 2 across for the others.
  rows.style.setProperty('--cols', device.outcomes.length > 4 ? 3 : 2);
  rows.innerHTML = outcomeRows(device.outcomes, device.weights, none, 1)
    .map((row) => outcomeCardHTML(device, row, false)).join('');
  growBars();
}

function setupPredict() {
  const buttons = document.querySelectorAll('.certainty-btn');
  const reasonInput = document.getElementById('predict-reason');
  const feedback = document.getElementById('predict-feedback');
  // Part 60e: the module's `rating` (was a copy here), so a restored room has it.

  function checkComplete() {
    if (!rating) return;
    if (!reasonInput.value.trim()) {
      setIconLine(feedback, 'Now say why you think so!');
      feedback.hidden = false;
      return;
    }
    setIconLine(feedback, `You think ${selectedDevice.target} is "${rating.toLowerCase()}". Let's test it!`);
    feedback.hidden = false;
    markComplete(2);
  }

  // Logged when a rating is picked (if a reason exists) or when the child
  // leaves the reason box, so a changed mind shows up as a new entry.
  function logCertainty() {
    if (!rating || !reasonInput.value.trim()) return;
    logEvent('chance-lab', 'certainty', {
      device: selectedDevice.label, outcome: selectedDevice.target, rating, reason: reasonInput.value.trim(), ...hint.answerFields(),
    });
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      rating = btn.dataset.word; // the word only, without the small gloss
      chanceFacts.rating = rating;
      refreshPrimary();
      checkComplete();
      logCertainty();
      remember();
    });
  });

  reasonInput.addEventListener('input', () => { checkComplete(); refreshPrimary(); remember(); });
  reasonInput.addEventListener('change', logCertainty);
}

function runTrial(device) {
  const totalWeight = device.weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < device.outcomes.length; i++) {
    r -= device.weights[i];
    if (r <= 0) return device.outcomes[i];
  }
  return device.outcomes[device.outcomes.length - 1];
}

// One small card per outcome (f12, made compact 4 Nov 2026 so the cards fit
// side by side): "Should 16.7%" over its striped bar, then "Did 20%" over its
// solid bar (the outcome's colour), with the small words under each bar.
// The goal's card has a gold frame AND "we track this".
function outcomeCardHTML(device, row, tested) {
  const name = /^[1-6]$/.test(row.name) ? `Rolling a ${row.name}` : row.name;
  const goal = row.name === device.target;
  const tracked = goal ? '<span class="tracked">we track this</span>' : '';
  const line = (word, pct, big, small, fillClass) => `
    <div class="bar-line">
      <div class="bar-head"><span class="bar-word">${word}</span><span class="bar-value">${big}</span></div>
      <div class="bar-track"><i class="bar-fill ${fillClass}" data-width="${pct}%"></i></div>
      <span class="bar-small">${small}</span>
    </div>`;
  return `
    <div class="outcome-card${goal ? ' goal' : ''}" style="--c: ${SPINNER_COLOURS[row.name] || 'var(--color-explore)'}">
      <div class="outcome-name">${outcomeMark(device, row.name)}${name}${tracked}</div>
      ${line('Should', row.shouldPct, row.shouldBig, row.shouldSmall, 'should')}
      ${tested ? line('Did', row.didPct, row.didBig, row.didSmall, 'did') : line('Did', 0, '–', 'not tested yet', 'did')}
    </div>`;
}

// The bars grow from nothing once they are on the page (no growing with reduced motion: css).
function growBars() {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll('#outcome-rows .bar-fill').forEach((fill) => { fill.style.width = fill.dataset.width; });
  }));
}

// ---------- Part 71 (20 Dec 2026, UI/UX experts): "Try once" ----------
// One go, and only what it landed on: a big result, its chance in words, and
// whether it is the one we are looking for. The other outcomes only appear if
// the child taps "What about the others?".

// "You rolled a 2!", "It landed on Heads!", "It stopped on Red!"
function landedLine(device, outcome) {
  if (isDie(device)) return `You rolled a ${outcome}!`;
  return `It ${device.lands === 'stops on' ? 'stopped' : 'landed'} on ${outcome}!`;
}

// "about 1 time in 6", "about 4 times in 7"
function aboutWords(device, outcome) {
  const weight = device.weights[device.outcomes.indexOf(outcome)];
  const total = device.weights.reduce((a, b) => a + b, 0);
  return `about ${weight} ${weight === 1 ? 'time' : 'times'} in ${total}`;
}

function showOnce(device, outcome) {
  const hit = outcome === device.target;
  const card = document.getElementById('once-card');
  // Our own words only (the outcomes are our own data).
  card.innerHTML = `
    <p class="once-landed">${outcomeMark(device, outcome)}<span>${landedLine(device, outcome)}</span></p>
    ${isDie(device) ? `<p class="once-dots">${dotsLine(outcome)}</p>` : ''}
    <p class="once-chance">The ${device.label.toLowerCase()} ${device.lands} ${outcome} ${aboutWords(device, outcome)}.</p>
    <p class="once-match${hit ? ' hit' : ''}">${iconHTML(hit ? 'check' : 'cross')}<span>${hit ? `Yes! That is ${device.target}!` : `Not ${device.target} this time.`}</span></p>`;
  card.hidden = false;
  document.getElementById('once-empty').hidden = true;
  // The landed one is marked in the "others" list too.
  document.getElementById('once-all').innerHTML = device.outcomes.map((o) => `
    <li class="${o === outcome ? 'landed' : ''}">${outcomeMark(device, o)}<b>${o}</b><span>${aboutWords(device, o)}</span></li>`).join('');
  document.getElementById('once-see-all').hidden = false;
}

function setupOnce() {
  document.getElementById('once-btn').addEventListener('click', () => {
    if (running) return;
    const device = selectedDevice;
    const outcome = runTrial(device);
    running = true;
    refreshPrimary();
    playDevice(document.getElementById('once-device'), device, outcome).then(() => {
      running = false;
      onceTries += 1;
      lastOnce = outcome;
      showOnce(device, outcome);
      // New event (Part 71): one single try, before the many tests.
      logEvent('chance-lab', 'try-once', { device: device.label, outcome: device.target, landed: outcome, tryNumber: onceTries });
      markComplete(3);
      refreshPrimary();
      remember();
    });
  });
}

// ---------- Part 71: "Test many times" says why first ----------
// Three short lines in the device's own words ("One roll is just luck.").
function showWhyMany(device) {
  const one = runWord(device).toLowerCase(); // roll, flip, spin
  const many = device.verb; // rolls, flips, spins
  document.getElementById('why-many-list').innerHTML = [
    `:die: One ${one} is just luck.`,
    `:repeat: Many ${many} show what usually happens.`,
    `:target: More ${many} = closer to "should happen".`,
  ].map((line) => `<li>${iconLineHTML(line)}</li>`).join('');
}

// ---------- Part 71: the others only when the child asks ----------
// `which`: 'once' (the list of all outcomes) or 'many' (all the outcome cards).
function setSeeAll(which, open) {
  const button = document.getElementById(`${which}-see-all`);
  button.setAttribute('aria-expanded', String(open));
  if (which === 'once') {
    document.getElementById('once-all').hidden = !open;
    setIconLine(button, open ? ':magnifier: Hide the others' : ':magnifier: What about the others?');
  } else {
    document.getElementById('outcome-rows').classList.toggle('show-all', open);
    document.getElementById('recent').hidden = !open || !lastRun;
    setIconLine(button, open ? `:magnifier: Show only ${selectedDevice?.target ?? ''}` : `:magnifier: See all the ${selectedDevice?.noun ?? ''}`);
  }
}

function setupSeeAll() {
  ['once', 'many'].forEach((which) => {
    document.getElementById(`${which}-see-all`).addEventListener('click', (event) => {
      const open = event.currentTarget.getAttribute('aria-expanded') !== 'true';
      setSeeAll(which, open);
      // New event (Part 71): the child chose to look at the other outcomes.
      if (open) logEvent('chance-lab', 'outcomes-explored', { device: selectedDevice.label, step: which });
    });
  });
}

// What the run button does (set up in setupTrials).
let runTrials = () => {};

function setupTrials() {
  // Picking a size changes what the run button says.
  const dials = document.getElementById('size-dials');
  wireChoiceCards(dials, '.size-dial', (btn) => {
    runSize = Number(btn.dataset.value);
    refreshRunButton();
  });
  document.getElementById('run-btn').addEventListener('click', () => runTrials());
  dials.querySelector('.size-dial[data-value="10"]').click();

  const result = document.getElementById('trial-result');

  runTrials = () => {
    if (running) return;
    const device = selectedDevice;
    const count = runSize;
    const totalWeight = device.weights.reduce((a, b) => a + b, 0);
    const results = new Map(device.outcomes.map((o) => [o, 0]));
    const order = [];
    for (let i = 0; i < count; i++) {
      const outcome = runTrial(device);
      results.set(outcome, results.get(outcome) + 1);
      order.push(outcome);
    }
    const lastOutcome = order[order.length - 1];

    // The device moves first; the results appear when it has stopped.
    running = true;
    refreshPrimary();
    result.textContent = '…';
    playDevice(document.getElementById('trial-device'), device, lastOutcome).then(() => {
      running = false;
      const targetIndex = device.outcomes.indexOf(device.target);
      const timesHit = results.get(device.target);
      const experimentPct = toPct(timesHit, count);
      const gap = Math.abs(timesHit / count - device.weights[targetIndex] / totalWeight);

      const message = trialMessage({
        count, verb: device.verb, target: device.target, timesHit,
        pct: experimentPct, theory: theoryWords(device.weights[targetIndex], totalWeight), previous: previousRun, gap,
      });
      lastRun = {
        count, results: Object.fromEntries(results), recent: order.slice(-RECENT_SHOWN), lastOutcome, message,
      };
      showRun(device, lastRun);
      logEvent('chance-lab', 'trials', {
        device: device.label, outcome: device.target, trials: count, timesHit,
        experimentalPct: experimentPct, theory: theoryText(device.weights[targetIndex], totalWeight),
      });
      previousRun = { count, pct: experimentPct, gap };
      chanceFacts.target = device.target;
      chanceFacts.theoryText = theoryWords(device.weights[targetIndex], totalWeight);
      chanceFacts.runSizes.push(count);
      if (count === 500) chanceFacts.pct500 = experimentPct;

      markComplete(4);
      refreshPrimary();
      remember();
    });
  };
}

// The results of a test on the lab table (Part 60e: also used to show the last
// test again when the child comes back).
function showRun(device, run) {
  const { count, recent, lastOutcome } = run;
  const results = new Map(Object.entries(run.results));
  // Part 71: after many goes, say how many were done (not the last one, which
  // made it look like one go again). "Try once" explains the dots.
  document.getElementById('trial-result').textContent = `${count} ${device.verb} done!`;
  // For 10, 50 and 500 trials one decimal place is always exact, so these add up to 100%.
  document.getElementById('outcome-rows').innerHTML = outcomeRows(device.outcomes, device.weights, results, count)
    .map((row) => outcomeCardHTML(device, row, true)).join('');
  growBars();
  document.getElementById('compare-empty').hidden = true;
  // The last results as small tokens, each with its name for screen readers.
  document.getElementById('recent').innerHTML = `<span class="recent-label">Last ${Math.min(count, RECENT_SHOWN)}:</span>${recent
    .map((o, i) => `<span class="recent-token" style="--i: ${i}">${tokenHTML(o)}<span class="sr-only">${o}</span></span>`).join('')}`;
  const feedback = document.getElementById('trial-feedback');
  setIconLine(feedback, run.message);
  feedback.hidden = false;
  // Part 71: the other outcomes stay as the child left them (closed at first).
  const seeAll = document.getElementById('many-see-all');
  seeAll.hidden = false;
  setSeeAll('many', seeAll.getAttribute('aria-expanded') === 'true');
}

// ---------- Part 60e (Habiba, 11 Nov 2026): the room remembers ----------
// The game, the step, "how likely" and why (with its hint answers), and the
// tests so far. Restoring logs nothing.
function remember() {
  if (restoring) return;
  const deviceKey = Object.keys(DEVICES).find((key) => DEVICES[key] === selectedDevice) || null;
  saveRoomState('chance-lab', scenarioId, {
    v: 2, // Part 71: 4 steps (before: 3, the test was step 3)
    onceTries,
    lastOnce,
    task: currentTask,
    done: { ...taskComplete },
    deviceKey,
    rating,
    reason: document.getElementById('predict-reason').value,
    reasonTapped: hint ? hint.tappedAnswers() : [],
    runSize,
    lastRun,
    previousRun,
    facts: chanceFacts,
  });
}

function restore(saved) {
  if (!saved.deviceKey) return;
  // Saved before Part 71: the test (step 3) is now step 4, and it counts as tried once.
  if (!saved.v) {
    saved.done = { ...saved.done, 4: Boolean(saved.done?.[3]) };
    if (saved.task === 3) saved.task = 4;
    if (saved.lastRun) saved.onceTries = 1;
  }
  // Choosing the card the normal way builds the outcomes, the hint and the lab table.
  document.querySelector(`.device-card[data-key="${saved.deviceKey}"]`).click();
  hint.restoreTapped(saved.reasonTapped);
  document.getElementById('predict-reason').value = saved.reason || '';
  rating = saved.rating || null;
  document.querySelectorAll('.certainty-btn').forEach((b) => b.classList.toggle('active', b.dataset.word === rating));
  if (rating && saved.reason) {
    const feedback = document.getElementById('predict-feedback');
    setIconLine(feedback, `You think ${selectedDevice.target} is "${rating.toLowerCase()}". Let's test it!`);
    feedback.hidden = false;
  }
  Object.assign(taskComplete, saved.done);
  Object.assign(chanceFacts, saved.facts);
  previousRun = saved.previousRun || null;
  onceTries = saved.onceTries || 0;
  lastOnce = saved.lastOnce || null;
  if (lastOnce) showOnce(selectedDevice, lastOnce);
  document.querySelector(`.size-dial[data-value="${saved.runSize || 10}"]`).click();
  if (saved.lastRun) {
    lastRun = saved.lastRun;
    showRun(selectedDevice, lastRun);
  }
}

init();
