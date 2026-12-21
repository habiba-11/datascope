import { mountShell, setCurrentStep, refreshStepBar } from '../app.js';
import { checkQuestion, firstTip, questionChecklist, nextCheck } from '../helpers/checker.js';
import { choiceExplanation, TRY_AGAIN } from '../helpers/fixit-words.js';
import { logEvent, readLog } from '../helpers/log.js';
import { createHint } from '../helpers/prompts.js';
import {
  PICKABLE_SCENARIOS, loadRecipe, loadContent, loadSharedAnswers,
} from '../helpers/scenarios.js';
import {
  setSelectedScenarioId, getSelectedScenarioId, hasChosenScenario, getExplorerCode, loadRoomState, saveRoomState,
  rewindRooms,
} from '../storage/save.js';
import { finishedScenarios } from '../helpers/progress.js';
import { cheer, encourage } from '../motion.js';
import { pipSay } from '../pip.js';
import { enterPhase, finishPhase, isPhaseDone } from '../phase-progress.js';
import { taskCardHTML, pipLineHTML, miniStepperHTML } from '../task-card.js';
import { setupActionBar } from '../action-bar.js';
import { wireChoiceCards } from '../choices.js';
import { showMissionCard } from '../mission.js';
import { setIconText, setIconLine } from '../icon-text.js';
import { illustration } from '../illustrations.js';

// Question Studio in the 3-zone layout (UI guide). One room, two phases:
// Ask (pick a question, fix two flawed questions) and Plan (predict first; Part 50:
// a PREDICTION here, an ESTIMATE of the mean in Number Lab).
// Each screen is one step of the mini stepper, with ONE primary button.
const STEPS = [
  { label: 'Pick', phase: 'ask', question: 'What do you want to find out?', pip: 'Pick one. Our pretend class will answer it.' },
  // Round 4, Part 45 (Habiba): Fix 1 is a choice (A or B), Fix 2 is typing with
  // a checklist that turns green and ONE tip at a time.
  { label: 'Fix 1', phase: 'ask', question: ':question: Which question is better?', pip: 'Only one is a good survey question. Tap it!' },
  { label: 'Fix 2', phase: 'ask', question: ':tools: Make it better!', pip: 'This question is not good yet. Make it better!' },
  // Part 46 (Round 4): the bonus is its own optional step, so children notice it.
  { label: ':star: Bonus', phase: 'ask', question: ':star: Bonus: your own question', pip: 'Want a challenge? Write your OWN question!' },
  { label: 'Predict', phase: 'plan', question: ':crystal-ball: Predict first!', pip: 'Scientists predict first, then check.' },
];
// Part 54c: our texts name their icons as :name: (js/icon-text.js).
// The card header: words only (Habiba, 11 Nov 2026; the step bar shows the step).
const STRIP = { ask: 'Ask · Question Studio', plan: 'Plan · Question Studio' };

let step = 0;
let bar = null;
let selectedScenario = null; // { id, recipe, content }
// Which scenario the fix-its and the guess were last built for, so they rebuild if the child picks another one.
let fixitScenarioId = null;
let predictScenarioId = null;
let guessSaved = false;
// The scenario whose Mission card was shown on this visit (Part 42a), so it
// opens again only if the child goes back and picks another one.
let missionScenarioId = null;
// Whether each fix-it question is clear right now.
const clearState = { 'fixit-1': false, 'fixit-2': false };
// The Hint button of each fix-it (it sits in the action bar while that fix-it is on screen).
const hintButtons = {};
// Part 60e: Fix 1 already answered right (shown again, without a log, on return).
let fix1Solved = false;
let showFix1Solved = () => {};
let restoring = true; // nothing is saved while the room is being rebuilt

async function init() {
  // The numbers come from the recipe; the child-facing words from the content file.
  const scenarios = await Promise.all(
    PICKABLE_SCENARIOS.map(async (id) => ({ id, recipe: await loadRecipe(id), content: await loadContent(id) }))
  );

  // Questions this child already finished get a "✓ Done before" label: a
  // nudge to try a new one (they can still pick it again).
  const doneBefore = finishedScenarios(readLog(), getExplorerCode());
  // Part 45: one good question on another topic, shown beside Fix 2 as a model.
  const { goodQuestion } = await loadSharedAnswers();

  mountShell({
    step: 'ask',
    accent: 'ask',
    phase: 'ask',
    contentHTML: taskCardHTML({
      title: STRIP.ask,
      bodyHTML: `
        <div id="stepper"></div>
        ${pipLineHTML(STEPS[0].pip, STEPS[0].question)}

        <section class="task" data-step="0">
          <div class="scenario-grid" id="scenario-grid">
            ${scenarios.map((s, i) => `
              <button class="scenario-card m-pop" style="--i: ${i}" data-id="${s.id}" type="button">
                <span class="scenario-emoji" aria-hidden="true">${illustration(s.content.icon, { size: 56, animate: false })}</span>
                <span class="scenario-title">${s.content.cardTitle}</span>
                <span class="scenario-question">${s.recipe.question}</span>
                ${doneBefore.has(s.id) ? '<span class="scenario-done">✓ Done before</span>' : ''}
              </button>
            `).join('')}
          </div>
        </section>

        <section class="task fixit" data-step="1" hidden>
          <div class="fixit-choices" id="fixit-choices" role="group" aria-label="Which question is better?"></div>
          <div class="feedback" id="fixit-choice-feedback" hidden></div>
        </section>

        <section class="task fixit" data-step="2" hidden>
          <div class="fixit-layout">
            <div>
              <label for="fixit-2">This question:</label>
              <textarea id="fixit-2" class="fixit-input" rows="2"></textarea>
              <p class="fixit-tip" id="fixit-tip-2" aria-live="polite"></p>
              <div class="hint-list-slot" id="hint-slot-2"></div>
            </div>
            <aside class="fixit-example">
              <p>A good question looks like this:</p>
              <p class="fixit-example-q">${goodQuestion}</p>
            </aside>
          </div>
          <!-- 8 Nov 2026: the checklist goes under both columns, 2 across, so the box, tip and hint stay near the top -->
          <p class="fixit-checklist-title" id="checklist-title-2">Your question is ready when all 5 have a ✓:</p>
          <ul class="fixit-checklist" id="checklist-2" aria-labelledby="checklist-title-2"></ul>
        </section>

        <section class="task bonus-step" data-step="3" hidden>
          <div class="bonus-offer" id="bonus-offer">
            <p class="bonus-note">This one is extra. You can try it, or skip it.</p>
            <div class="bonus-buttons">
              <button type="button" class="btn btn-main" id="bonus-yes">Try the bonus</button>
              <button type="button" class="btn btn-secondary" id="bonus-no">No thanks, continue →</button>
            </div>
          </div>
          <div class="bonus-write" id="bonus-write" hidden>
            <label for="own-question">My own question:</label>
            <textarea id="own-question" class="fixit-input" rows="2" placeholder="Type a question..."></textarea>
            <p class="fixit-tip" id="fixit-tip-own" aria-live="polite"></p>
            <p class="fixit-checklist-title" id="checklist-title-own">Your question is ready when all 5 have a ✓:</p>
            <ul class="fixit-checklist" id="checklist-own" aria-labelledby="checklist-title-own"></ul>
          </div>
        </section>

        <section class="task" data-step="4" hidden>
          <p class="plan-prompt" id="predict-question"></p>
          <div class="predict-row" id="predict-row"></div>
          <p class="feedback" id="predict-feedback" hidden></p>
        </section>`,
    }),
  });

  bar = setupActionBar({ back: null, primary: { label: '' } });
  wireChoiceCards(document.getElementById('scenario-grid'), '.scenario-card', (card) => {
    setSelectedScenarioId(card.dataset.id);
    selectedScenario = scenarios.find((s) => s.id === card.dataset.id);
    refreshStepBar(); // this question's own steps (all of them, if done before)
    // 16 Nov 2026 (Habiba): a question this child worked on before opens where
    // they left it, with their answers (nothing is logged again). Part 69: a
    // FINISHED one starts here, at the first screen, with the answers unchanged.
    if (!restoring && isPhaseDone('conclude')) rewindRooms(card.dataset.id);
    const saved = restoring ? null : loadRoomState('question-studio', card.dataset.id);
    if (saved && hasAnswers(saved)) {
      restoring = true;
      restore(saved);
      restoring = false;
      showStep(saved.step);
      return;
    }
    refreshPrimary();
    remember();
  });
  setupFixIt();
  setupBonus();
  // Part 60e: back in this room? The same step, with the answers still there.
  // Part 60e; 16 Nov 2026: not right after "Start a new investigation" (no question chosen yet).
  const saved = hasChosenScenario() ? loadRoomState('question-studio', getSelectedScenarioId()) : null;
  if (saved) restore(saved);
  restoring = false;
  showStep(stepForLink(saved ? saved.step : 0));
  // A step-bar tap on this same page only changes the # (no new page).
  window.addEventListener('hashchange', () => showStep(stepForLink(step)));
}

// Part 80 (Habiba: tapping Plan opened the Ask screens): the step bar links
// to question-studio.html#plan or #ask. #plan opens the Predict screen once a
// question is chosen; #ask opens the Ask screens (where the child was, or the
// first one if they were on Predict). No # (Back from the Data Hub): where
// the child was.
const PREDICT_STEP = STEPS.findIndex((s) => s.phase === 'plan');
function stepForLink(where) {
  if (location.hash === '#plan') return selectedScenario ? PREDICT_STEP : where;
  if (location.hash === '#ask') return where >= PREDICT_STEP ? 0 : where;
  return where;
}

function showStep(n) {
  step = n;
  remember();
  if (n === 1 || n === 2) renderFixIts();
  if (n === 3) offerBonus();
  if (n === 4) renderPredictTask();
  document.querySelectorAll('.task').forEach((el) => {
    el.hidden = Number(el.dataset.step) !== n;
  });

  const { phase, question, pip, label } = STEPS[n];
  document.getElementById('stepper').innerHTML = miniStepperHTML(STEPS.map((s) => s.label), n);
  setIconLine(document.querySelector('.task-question'), question);
  pipSay(pip);
  // The card's colour and name follow the phase (Ask coral, Plan yellow).
  document.querySelector('.card-layout').style.setProperty('--accent', `var(--color-${phase})`);
  document.querySelector('.task-card-title').textContent = STRIP[phase];
  setCurrentStep(phase);
  // Part 81: the rug under Pip follows the phase too (css/scenes.css).
  document.documentElement.dataset.phase = phase;
  // Ask and Plan share this page, so Plan starts (and its intro opens) on reaching the guess.
  enterPhase(phase);

  bar.setBack(n === 0 ? null : { label: 'Back', onClick: () => showStep(n - 1) });
  // Only Fix 2 (typing) has a hint; Fix 1 is a choice.
  bar.setHint(n === 2 ? hintButtons['fixit-2'] : null);
  refreshPrimary();
}

// The ONE primary button: what it says depends on the step and what is done.
function refreshPrimary() {
  if (step === 0) {
    bar.setPrimary(selectedScenario
      ? { label: 'Next: Fix 1 →', ready: true, onClick: startMission }
      : { label: '', enabled: false, whyDisabled: ':tap: Pick a question first' });
  } else if (step === 1) {
    bar.setPrimary(clearState['fixit-1']
      ? { label: 'Next: Fix 2 →', ready: true, onClick: () => showStep(2) }
      : { label: '', enabled: false, whyDisabled: ':tap: Pick A or B first' });
  } else if (step === 2) {
    const bothClear = Object.values(clearState).every(Boolean);
    const why = clearState['fixit-2'] ? ':tap: Fix 1 needs an answer too' : ':pencil: Make the question better first';
    bar.setPrimary(bothClear
      ? { label: 'Next: :star: Bonus →', ready: true, onClick: () => showStep(3) }
      : { label: '', enabled: false, whyDisabled: why });
  } else if (step === 3) {
    // The bonus is optional: once the child tries it, they can go on at any time.
    // A question done before: the bonus was already offered, so the child can just go on.
    bar.setPrimary(bonusTaken || isPhaseDone('ask')
      ? { label: 'Next: Make a prediction →', ready: true, onClick: () => { finishAsk(); showStep(4); } }
      : { label: '', enabled: false, whyDisabled: ':tap: Try the bonus, or skip it' });
  } else if (guessSaved) {
    bar.setPrimary({ label: ':clipboard: Collect the data →', ready: true, onClick: () => { location.href = 'data-hub.html'; } });
  } else if (selectedScenario.recipe.answerType === 'number') {
    bar.setPrimary({ label: 'Save my prediction', onClick: saveTypedGuess });
  } else {
    bar.setPrimary({ label: '', enabled: false, whyDisabled: ':tap: Pick your prediction' });
  }
}

// Part 42a: before the first fix-it, Pip shows the mission for the chosen scenario.
async function startMission() {
  if (missionScenarioId !== selectedScenario.id) {
    missionScenarioId = selectedScenario.id;
    await showMissionCard(selectedScenario.content);
  }
  showStep(1);
}

// Part 46: the bonus offer. Seen once per scenario (logged "bonus-seen"); the
// child's answer is logged as "bonus-choice" (taken: true or false). Skipping
// is fine: it costs nothing and goes straight on to the guess.
let bonusTaken = false;
let bonusSeenFor = null;

function offerBonus() {
  if (bonusSeenFor === selectedScenario.id) return;
  bonusSeenFor = selectedScenario.id;
  logEvent('question-studio', 'bonus-seen', { scenarioId: selectedScenario.id });
}

// The child's own question box (Part 60e: also when the room is restored).
function openBonus() {
  bonusTaken = true;
  document.getElementById('bonus-offer').hidden = true;
  document.getElementById('bonus-write').hidden = false;
  renderChecker(document.getElementById('own-question'), null, 'own');
}

function resetBonus() {
  bonusTaken = false;
  bonusSeenFor = null;
  document.getElementById('bonus-offer').hidden = false;
  document.getElementById('bonus-write').hidden = true;
  document.getElementById('own-question').value = '';
}

function setupBonus() {
  document.getElementById('bonus-yes').addEventListener('click', () => {
    logEvent('question-studio', 'bonus-choice', { scenarioId: selectedScenario.id, taken: true });
    openBonus();
    document.getElementById('own-question').focus();
    refreshPrimary();
    remember();
  });
  document.getElementById('bonus-no').addEventListener('click', () => {
    logEvent('question-studio', 'bonus-choice', { scenarioId: selectedScenario.id, taken: false });
    finishAsk();
    showStep(4);
  });
}

// Ask is done when a scenario is picked AND both questions are fixed. It is
// finished when the child taps Next (not while still typing). Progress is saved
// per scenario, so picking another scenario later finishes Ask for that one too.
function finishAsk() {
  const own = document.getElementById('own-question').value;
  const ownQuestionClear = own.trim() !== '' && checkQuestion(own).length === 0;
  finishPhase('ask', {
    scenarioTitle: selectedScenario.content.cardTitle,
    ownQuestionClear,
    // For "Your work" on the card: their own clear question, or the one they picked.
    ownQuestion: ownQuestionClear ? own.trim() : null,
    question: selectedScenario.recipe.question,
  });
}

// Builds the fix-its for the selected scenario: its two flawed questions, each
// with a hint button whose last hint is one possible fix.
function renderFixIts() {
  if (!selectedScenario || fixitScenarioId === selectedScenario.id) return;
  fixitScenarioId = selectedScenario.id;

  const [first, second] = selectedScenario.content.fixIts;
  renderChoice(first);
  resetBonus(); // a new scenario: the bonus is offered again

  // Fix 2: the flawed question in the box, its tip, checklist and hint.
  const textarea = document.getElementById('fixit-2');
  textarea.value = second.flawed;
  clearState['fixit-2'] = false;
  // A new scenario gets new hints: the old hint list goes.
  const { button, list } = createHint('fixit-2', 'question-studio', [
    'Find "Fix this next" in the list. Fix that one first.',
    { text: 'Here is one idea. Tap it to use it:', answer: second.fix, box: textarea },
  ]);
  hintButtons['fixit-2'] = button;
  document.getElementById('hint-slot-2').replaceChildren(list);
  renderChecker(textarea, 'fixit-2', '2');
}

// Fix 1 (Part 45): "Which question is better? A or B?" The better question is
// the scenario's fix; the content says which letter it gets (A or B), so the
// answer is not always B. A wrong pick is fine: try again, nothing is lost.
// Logged as "fixit-choice" (which letter, right or not, which try).
function renderChoice({ flawed, fix, choice }) {
  const box = document.getElementById('fixit-choices');
  const feedback = document.getElementById('fixit-choice-feedback');
  const options = choice.goodFirst ? [fix, flawed] : [flawed, fix];
  clearState['fixit-1'] = false;
  fix1Solved = false;
  feedback.hidden = true;
  feedback.classList.remove('fixit-why');
  let tries = 0;
  box.replaceChildren(...options.map((question, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn choice-btn fixit-choice';
    const letter = Object.assign(document.createElement('span'), { className: 'fixit-letter', textContent: 'AB'[i] });
    button.append(letter, document.createTextNode(question));
    button.addEventListener('click', () => {
      tries += 1;
      const right = question === fix;
      logEvent('question-studio', 'fixit-choice', {
        scenarioId: selectedScenario.id, picked: 'AB'[i], correct: right, tries,
      });
      feedback.hidden = false;
      if (right) {
        markRight(button);
        cheer(feedback);
        refreshPrimary();
        remember();
      } else {
        button.classList.add('wrong');
        button.disabled = true;
        setIconLine(feedback, TRY_AGAIN);
        encourage(feedback);
      }
    });
    return button;
  }));

  // The right answer, with its 3 rows: the answer, what WHEN is, what pushy is
  // (helpers/fixit-words.js).
  function markRight(button) {
    button.classList.add('correct');
    box.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    feedback.hidden = false;
    feedback.replaceChildren(...choiceExplanation(choice).map(({ label, text }) => {
      const row = Object.assign(document.createElement('span'), { className: 'fixit-why-line' });
      const strong = document.createElement('strong');
      setIconLine(strong, label);
      row.append(strong);
      if (text) row.append(` ${text}`);
      return row;
    }));
    feedback.classList.add('fixit-why');
    clearState['fixit-1'] = true;
    fix1Solved = true;
  }
  showFix1Solved = () => markRight(box.querySelectorAll('button')[options.indexOf(fix)]);
}

// Builds the guess for the selected scenario. If the child went back and
// picked a different scenario, the old guess is cleared and it is rebuilt.
function renderPredictTask() {
  if (!selectedScenario || predictScenarioId === selectedScenario.id) return;
  predictScenarioId = selectedScenario.id;
  guessSaved = false;
  document.getElementById('predict-feedback').hidden = true;

  const { recipe, content } = selectedScenario;
  setIconLine(document.getElementById('predict-question'), content.planPrompt);

  const row = document.getElementById('predict-row');
  if (recipe.answerType === 'number') {
    row.innerHTML = `<input type="number" id="predict-input" aria-label="My prediction">
      <span class="predict-unit">${recipe.unit || ''}</span>`;
    return;
  }
  const uniqueValues = [...new Set(recipe.valuePool)];
  row.innerHTML = uniqueValues
    .map((v) => `<button class="btn choice-btn predict-choice" data-value="${v}" type="button">${v}</button>`)
    .join('');
  // These buttons are new each time, so they get fresh click listeners.
  document.querySelectorAll('.predict-choice').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.predict-choice').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      savePrediction(btn.dataset.value);
    });
  });
}

function saveTypedGuess() {
  const input = document.getElementById('predict-input');
  if (input.value === '') {
    const feedback = document.getElementById('predict-feedback');
    feedback.textContent = 'Type a number first!';
    feedback.hidden = false;
    return;
  }
  savePrediction(input.value);
}

// `guess` is a number (typed) or a category such as "Football" (chosen).
function savePrediction(guess) {
  const { recipe } = selectedScenario;
  const shown = recipe.answerType === 'number' ? guess : `"${guess}"`;
  const feedback = document.getElementById('predict-feedback');
  feedback.textContent = `Your prediction: ${shown}. Now let's collect the data!`;
  feedback.hidden = false;
  logEvent('question-studio', 'prediction', {
    about: recipe.question, scenarioId: recipe.id, guess: recipe.answerType === 'number' ? Number(guess) : guess,
  });
  guessSaved = true;
  refreshPrimary();
  remember();
  finishPhase('plan', { guessText: String(shown) });
}

// Shows the checker's tips under a question (or check). Each tip starts with its
// own emoji, so colour is never the only signal.
// Part 45: ONE tip at a time (the first thing to fix), and the checklist of 5
// ticks that turn green as the question gets better. Each tick has a word and
// a mark (✓ or ○), so colour is never the only signal. `suffix` names the tip
// and the list ('2' for Fix 2, 'own' for the bonus); `trackId` is null for the bonus.
function renderChecker(textarea, trackId, suffix, { quiet = false } = {}) {
  // Fix 2 must also stay on the scenario's topic (8 Nov 2026); the bonus can be about anything.
  const options = suffix === '2' ? { topicWords: selectedScenario.content.fixIts[1].topicWords } : {};
  const tip = firstTip(textarea.value, options);
  const clear = tip === null;
  const next = nextCheck(textarea.value, options);
  // 8 Nov 2026 (Habiba: "crowded, explained twice"): the tip box shows only
  // "it passes", with a reminder that the child is the last judge of sense.
  // While something is wrong, the checklist's "Fix this next" line says it.
  const tipBox = document.getElementById(`fixit-tip-${suffix}`);
  setIconLine(tipBox, clear ? ':check: It passes every check! Read it out loud. Does it make sense?' : tip);
  tipBox.hidden = !clear && next !== null;
  tipBox.classList.toggle('fixit-tip--done', clear);
  // Done: the Fix 2 hint ("Find Fix this next...") has nothing left to say.
  if (suffix === '2') {
    document.getElementById('hint-slot-2').hidden = clear;
    if (hintButtons['fixit-2']) hintButtons['fixit-2'].hidden = clear;
  }
  const list = document.getElementById(`checklist-${suffix}`);
  list.replaceChildren(...questionChecklist(textarea.value, options).map((item) => {
    const li = document.createElement('li');
    const isNext = item.id === next;
    li.className = item.ok ? 'ok' : `todo${isNext ? ' next' : ''}`;
    // ✓ or ○, then the title (with its icon) and the line that explains it.
    const words = document.createElement('div');
    // The check to fix next: a small "Fix this next" label at the end of its
    // title row (Habiba, 8 Nov 2026: no emoji, not between title and line).
    const titleRow = Object.assign(document.createElement('div'), { className: 'fixit-check-row' });
    const checkTitle = Object.assign(document.createElement('strong'), { className: 'fixit-check-title' });
    setIconText(checkTitle, item.icon, item.label);
    titleRow.append(checkTitle);
    if (isNext) titleRow.append(Object.assign(document.createElement('span'), { className: 'fixit-next-tag', textContent: 'Fix this next' }));
    words.append(titleRow);
    // Every check shows its line, always (Habiba, 8 Nov 2026).
    words.append(Object.assign(document.createElement('span'), { className: 'fixit-check-detail', textContent: item.detail }));
    li.append(Object.assign(document.createElement('span'), { className: 'fixit-mark', textContent: item.ok ? '✓' : '○' }), words);
    if (!item.ok) li.append(Object.assign(document.createElement('span'), { className: 'sr-only', textContent: ' (not yet)' }));
    return li;
  }));

  if (trackId) {
    // Cheer once, at the moment the flawed question becomes clear (not on every key).
    if (clear && !clearState[trackId] && !quiet) cheer(list);
    clearState[trackId] = clear;
    refreshPrimary();
  }
}

function setupFixIt() {
  const textarea = document.getElementById('fixit-2');
  textarea.addEventListener('input', () => { renderChecker(textarea, 'fixit-2', '2'); remember(); });
  const ownTextarea = document.getElementById('own-question');
  ownTextarea.addEventListener('input', () => { renderChecker(ownTextarea, null, 'own'); remember(); });
  // A typed prediction is kept even before it is saved.
  document.getElementById('predict-row').addEventListener('input', remember);
}

// ---------- Part 60e (Habiba, 11 Nov 2026): the room remembers ----------
// The question picked, Fix 1, Fix 2, the bonus and the prediction, and the
// step. Restoring logs nothing and shows no Mission card again.
function remember() {
  if (restoring || !selectedScenario) return;
  const typed = document.getElementById('predict-input');
  const picked = document.querySelector('.predict-choice.active');
  let guess = null;
  if (typed) guess = typed.value;
  else if (picked) guess = picked.dataset.value;
  saveRoomState('question-studio', selectedScenario.id, {
    step,
    fix1Solved,
    fix2: fixitScenarioId === selectedScenario.id ? document.getElementById('fixit-2').value : null,
    bonusSeen: bonusSeenFor === selectedScenario.id,
    bonusTaken,
    own: document.getElementById('own-question').value,
    guess,
    guessSaved,
  });
}

// Did the child answer anything yet? (They may have gone Back to the first screen.)
const hasAnswers = (saved) => saved.step > 0 || saved.fix1Solved || saved.guessSaved;

function restore(saved) {
  const card = document.querySelector(`.scenario-card[data-id="${saved.scenarioId}"]`);
  if (!card) return;
  card.click(); // chooses it the normal way (the radio look, the scenario)
  missionScenarioId = saved.scenarioId; // the Mission card was seen already
  if (hasAnswers(saved)) {
    renderFixIts();
    if (saved.fix1Solved) showFix1Solved();
    if (saved.fix2 !== null) {
      const fix2 = document.getElementById('fixit-2');
      fix2.value = saved.fix2;
      renderChecker(fix2, 'fixit-2', '2', { quiet: true });
    }
  }
  if (saved.bonusSeen) bonusSeenFor = saved.scenarioId; // "bonus-seen" is not logged twice
  if (saved.bonusTaken) {
    document.getElementById('own-question').value = saved.own || '';
    openBonus();
  }
  if (saved.step === 4 || saved.guessSaved) {
    renderPredictTask();
    const typed = document.getElementById('predict-input');
    if (typed && saved.guess !== null) typed.value = saved.guess;
    document.querySelectorAll('.predict-choice').forEach((b) => b.classList.toggle('active', b.dataset.value === saved.guess));
    if (saved.guessSaved) {
      guessSaved = true;
      const shown = selectedScenario.recipe.answerType === 'number' ? saved.guess : `"${saved.guess}"`;
      const feedback = document.getElementById('predict-feedback');
      feedback.textContent = `Your prediction: ${shown}. Now let's collect the data!`;
      feedback.hidden = false;
    }
  }
}

init();
