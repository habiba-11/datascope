import { mountShell, addTitleButton } from '../app.js';
import { generateClassData } from '../helpers/generator.js';
import { mean, median, mode, range, formatMean } from '../helpers/stats.js';
import { loadRecipe, loadPartnerRecipe, loadContent, loadSharedAnswers } from '../helpers/scenarios.js';
import { CERTAINTY, certaintyButtonsHTML } from '../helpers/certainty.js';
import { numberLabKind, classStats } from '../helpers/number-tasks.js';
import { buildJourney } from '../helpers/journey.js';
import { buildFindings } from '../helpers/findings.js';
import { openFindings } from '../findings-popup.js';
import { logEvent, readLog } from '../helpers/log.js';
import { createAnswerHint } from '../helpers/prompts.js';
import { answerFacts, fillSuggestions, becauseText } from '../helpers/suggestions.js';
import { playSound } from '../sounds.js';
import { animate, pipReacts, confetti, stamp, MOTION } from '../motion.js';
import {
  getSelectedScenarioId, getExplorerCode, loadRoomState, saveRoomState,
} from '../storage/save.js';
import { finishPhase, isPhaseDone } from '../phase-progress.js';
import { whenIntroClosed } from '../phase-intro.js';
import { countWords } from '../helpers/feedback.js';
import { pipSay } from '../pip.js';
import { taskCardHTML, pipLineHTML, miniStepperHTML, wordsNoteHTML } from '../task-card.js';
import { setupActionBar } from '../action-bar.js';

import { iconLineHTML, setIconText, setIconLine } from '../icon-text.js';

// Claim -> Evidence -> How sure (Paper 17's three parts). The audience/form task
// was removed on 26 Oct 2026 (Habiba's decision: it had no purpose for the child).
const taskComplete = { 1: false, 2: false, 3: false };
let currentTask = 1;
const selectedEvidence = new Set();
let selectedCertainty = null;
let scenarioId = null;
let scenarioTeaches = '';
let lastLoggedClaim = null; // so the same card is not logged twice
let cardMade = false;
let bar = null;
const SUMMARY = 4; // after the 3 steps: the finished card
const STAMP_READ_MS = 1500;
const hints = {};
let claimHint = null; // the answers for "I think..."
let becauseHint = null; // the answers for "...because..."

// One step at a time, over the whole width. The Evidence Card fills up out of
// sight and shows only at the end, as the child's summary (Part 64b, 30 Nov
// 2026, Habiba: the card beside every step was too much on one screen).
const STEPS = [
  { label: 'Say it', question: ':speech: Say what you found', pip: 'Share what you found. What do you think, and why?' },
  { label: 'Proof', question: ':numbers: Pick your proof', pip: 'Pick the numbers that prove your idea.' },
  { label: 'How sure', question: ':question: How sure are you?', pip: 'Real scientists say how sure they are.' },
  // The summary: not a step of its own, so it has no chip in the stepper.
  { question: ':medal: Your Evidence Card', pip: 'You made it! This is your claim, your proof and how sure you are.' },
];

async function init() {
  const recipe = await loadRecipe(getSelectedScenarioId());
  scenarioId = recipe.id;
  scenarioTeaches = recipe.teaches;
  const partner = await loadPartnerRecipe(recipe);
  const { evidenceBoard, wordsNote } = await loadContent(recipe.id); // the claim question and hints
  const { values } = generateClassData(recipe);
  const partnerValues = partner ? generateClassData(partner).values : null;
  // Games are words: the only proof is the mode, so Pip does not ask for "numbers".
  if (wordsNote) STEPS[1].pip = 'Games are words, so your proof is the mode. Tap it!';

  let evidenceChips;
  if (partner) {
    // Class A vs Class B: the lesson is "same mean, different spread",
    // so the chips show the mean and range of each class.
    evidenceChips = [
      { id: 'mean-a', label: `Class A mean: ${formatMean(mean(values))}` },
      { id: 'mean-b', label: `Class B mean: ${formatMean(mean(partnerValues))}` },
      { id: 'range-a', label: `Class A range: ${range(values)}` },
      { id: 'range-b', label: `Class B range: ${range(partnerValues)}` },
    ];
  } else if (recipe.answerType === 'number') {
    evidenceChips = [
      { id: 'mean', label: `Mean: ${formatMean(mean(values))}` },
      { id: 'median', label: `Median: ${median(values)}` },
      { id: 'mode', label: `Mode: ${mode(values).join(', ')}` },
      { id: 'range', label: `Range: ${range(values)}` },
    ];
  } else {
    evidenceChips = [{ id: 'mode', label: `Mode (most common): ${mode(values).join(', ')}` }];
  }

  mountShell({
    step: 'conclude',
    phase: 'conclude',
    accent: 'conclude',
    contentHTML: taskCardHTML({
      title: ':flag: Conclude · Evidence Board',
      bodyHTML: `
        <div id="stepper"></div>
        <div class="evidence-panels">
          <div class="evidence-steps">
            ${pipLineHTML(STEPS[0].pip, STEPS[0].question)}

            <section class="task" data-task="1">
              ${claimQuestionHTML(evidenceBoard.claimPrompt)}
              <div class="sentence-starter">
                <div class="claim-line">
                  <label for="claim-subject">I think</label> <input type="text" id="claim-subject" class="inline-input" placeholder="...">
                  <div class="claim-hint" id="claim-subject-hint"></div>
                </div>
                <div class="claim-line">
                  <label for="claim-reason">because</label> <input type="text" id="claim-reason" class="inline-input" placeholder="...">
                  <div class="claim-hint" id="claim-reason-hint"></div>
                </div>
              </div>
            </section>

            <section class="task" data-task="2" hidden>
              ${wordsNote ? wordsNoteHTML(wordsNote) : ''}
              <!-- Part 73 (Habiba): say that more than one proof may be picked. -->
              <p class="pick-note">${iconLineHTML(evidenceChips.length > 1
    ? ':tap: Tap one or more. You can pick as many as you like.'
    : ':tap: Tap it to use it as your proof.')}</p>
              <div class="evidence-grid" id="evidence-grid">
                ${evidenceChips.map((c, i) => `<button class="btn choice-btn evidence-chip m-pop" style="--i: ${i}" data-id="${c.id}" type="button">${c.label}</button>`).join('')}
              </div>
            </section>

            <section class="task" data-task="3" hidden>
              <div class="likely-ruler" aria-hidden="true"></div>
              <div class="likely-ends" aria-hidden="true"><span>won't happen</span><span>will happen</span></div>
              <div class="certainty-scale likely-scale" id="certainty-scale" role="group" aria-label="How sure">
                ${certaintyButtonsHTML('choice-btn')}
              </div>
              <label for="certainty-reason" class="reason-label">Why are you that sure?</label>
              <textarea id="certainty-reason" rows="2" placeholder="Because..."></textarea>
              <div class="hint-list-slot" id="sure-hints"></div>
            </section>

            <section class="task" data-task="4" hidden>
              <section class="evidence-card" id="evidence-card" aria-labelledby="card-title">
                <h2 class="evidence-card-title" id="card-title">My Evidence Card</h2>
                <div class="card-slot" data-slot="1"><span class="slot-number" aria-hidden="true">1</span><div><strong>I think...</strong><p class="slot-text" id="slot-claim">Not yet</p></div></div>
                <div class="card-slot" data-slot="2"><span class="slot-number" aria-hidden="true">2</span><div><strong>My proof</strong><p class="slot-text" id="slot-proof">Not yet</p></div></div>
                <div class="card-slot" data-slot="3"><span class="slot-number" aria-hidden="true">3</span><div><strong>How sure am I?</strong><p class="slot-text" id="slot-sure">Not yet</p></div></div>
              </section>
            </section>
          </div>

        </div>`,
    }),
  });

  bar = setupActionBar({ back: { label: 'Chance Lab', href: 'chance-lab.html' }, primary: { label: '' } });
  // The hints give answers built from the class's real numbers.
  const facts = answerFacts(recipe, values, partner, partnerValues);
  const { certaintyWhy } = await loadSharedAnswers();
  const answerHint = (key, boxId, templates, line) => createAnswerHint(
    key, 'evidence-board', fillSuggestions(templates, facts), document.getElementById(boxId), { line },
  );
  // "I think" and "because": each list says which line its answers finish.
  claimHint = answerHint('claim', 'claim-subject', evidenceBoard.claimAnswers, 'I think');
  becauseHint = answerHint('claim-because', 'claim-reason', evidenceBoard.becauseAnswers, 'because');
  hints[3] = answerHint('certainty-why', 'certainty-reason', certaintyWhy);
  // Part 60a (Habiba, 11 Nov 2026): each line has its own Hint button right
  // under its box, and shows only its own answers (step 1 has no bar hint).
  for (const [hint, slotId] of [[claimHint, 'claim-subject-hint'], [becauseHint, 'claim-reason-hint']]) {
    hint.button.classList.add('btn-secondary');
    document.getElementById(slotId).append(hint.button, hint.list);
  }
  document.getElementById('sure-hints').append(hints[3].list);
  setupClaim();
  setupEvidence();
  setupCertainty();
  // Part 60e: back in this room? The same step, with the answers still there.
  const saved = loadRoomState('evidence-board', scenarioId);
  if (saved) restore(saved);
  showTask(saved ? saved.task : 1);
  document.querySelector('.evidence-panels').addEventListener('input', remember);

  // "My findings": the child's own numbers and words, so they don't have to
  // remember them while writing the claim. Opens by itself after the intro
  // (until Conclude is done), and the button reopens it at any time.
  const kind = numberLabKind(recipe);
  const findings = buildFindings({
    kind,
    question: recipe.question,
    values,
    stats: classStats(kind, values, partnerValues),
    journey: buildJourney(readLog(), getExplorerCode(), recipe.id, recipe.compareWith || null),
  });
  const findingsBtn = document.createElement('button');
  findingsBtn.type = 'button';
  findingsBtn.className = 'btn';
  setIconText(findingsBtn, 'clipboard', 'My findings');
  findingsBtn.addEventListener('click', () => openFindings(findings, { auto: false, wordsNote }));
  addTitleButton(findingsBtn);
  if (!isPhaseDone('conclude') && !cardMade) whenIntroClosed().then(() => openFindings(findings, { auto: true, wordsNote }));
}

function showTask(n) {
  document.querySelectorAll('.task').forEach((el) => {
    el.hidden = Number(el.dataset.task) !== n;
  });
  currentTask = n;
  remember();
  const step = STEPS[n - 1];
  document.getElementById('stepper').innerHTML = miniStepperHTML(STEPS.filter((x) => x.label).map((x) => x.label), n - 1);
  setIconLine(document.querySelector('.task-question'), step.question);
  pipSay(step.pip);
  bar.setBack(n === 1
    ? { label: 'Chance Lab', href: 'chance-lab.html' }
    : { label: n === SUMMARY ? 'Change my card' : 'Back', onClick: () => showTask(n - 1) });
  bar.setHint(hints[n] ? hints[n].button : null);
  refreshPrimary();
}

// The ONE primary button: what it says depends on the step and what is done.
function refreshPrimary() {
  const filled = (id) => document.getElementById(id).value.trim() !== '';
  if (currentTask === 1) {
    bar.setPrimary(filled('claim-subject') && filled('claim-reason')
      ? { label: 'Next: Pick your proof →', ready: true, onClick: () => { markComplete(1); showTask(2); } }
      : { label: '', enabled: false, whyDisabled: ':pencil: Fill in both gaps' });
  } else if (currentTask === 2) {
    bar.setPrimary(selectedEvidence.size > 0
      ? { label: 'Next: How sure? →', ready: true, onClick: () => showTask(3) }
      : { label: '', enabled: false, whyDisabled: ':tap: Pick your proof' });
  } else if (currentTask === SUMMARY) {
    // The card comes first: its "How did I do?" pop-up waits for this tap, so
    // the child can read the card in peace.
    bar.setPrimary(isPhaseDone('conclude')
      ? { label: ':map: See my journey →', ready: true, onClick: () => { location.href = 'my-journey.html'; } }
      : { label: 'Next: How did I do? →', ready: true, onClick: finishRoom });
  } else if (cardMade) {
    bar.setPrimary({ label: ':medal: See my Evidence Card →', ready: true, onClick: () => showTask(SUMMARY) });
  } else if (!selectedCertainty) {
    bar.setPrimary({ label: '', enabled: false, whyDisabled: ':tap: Pick how sure' });
  } else if (!filled('certainty-reason')) {
    bar.setPrimary({ label: '', enabled: false, whyDisabled: ':pencil: Say why first' });
  } else {
    bar.setPrimary({ label: ':medal: Make my Evidence Card', ready: true, onClick: makeCard });
  }
}

function markComplete(taskNum) {
  taskComplete[taskNum] = true;
  // The room's phase is done when every task is done.
  if (Object.values(taskComplete).every(Boolean)) finishPhase('conclude', concludeFacts());
}

// The child has read the card: the room is finished (feedback card, stars).
function finishRoom() {
  logCard(); // if the child was quicker than the stamp
  markComplete(3);
  refreshPrimary();
}

// What the child put on the card, for the feedback card (Part 16).
function concludeFacts() {
  return {
    evidenceCount: selectedEvidence.size,
    evidenceOptions: document.querySelectorAll('.evidence-chip').length,
    certaintyReasonWords: countWords(document.getElementById('certainty-reason').value),
    teaches: scenarioTeaches,
    // For "Your work" on the card: the claim as the Evidence Card shows it.
    claimText: document.getElementById('slot-claim').textContent,
    claimSources: [claimHint.answerFields().answerSource, becauseHint.answerFields().answerSource],
  };
}

// A slot on the card shows what the child wrote (as plain text) or "Not yet".
function fillSlot(id, text) {
  const slot = document.getElementById(id);
  slot.textContent = text || 'Not yet';
  slot.closest('.card-slot').classList.toggle('filled', Boolean(text));
}

function setupClaim() {
  const subject = document.getElementById('claim-subject');
  const reason = document.getElementById('claim-reason');
  const show = () => {
    const both = subject.value.trim() && reason.value.trim();
    fillSlot('slot-claim', both ? `I think ${subject.value.trim()} because ${reason.value.trim()}.` : '');
    cardMade = false; // changing the card means it must be made again
    refreshPrimary();
  };
  subject.addEventListener('input', show);
  reason.addEventListener('input', show);

  // Part 60a: each line's answers open only from its own Hint button. While a
  // line's answers are open and its box is empty, the box glows (8 Nov 2026).
  const glow = () => {
    for (const [hint, box] of [[claimHint, subject], [becauseHint, reason]]) {
      box.classList.toggle('hint-target', hint.button.disabled && box.value.trim() === '');
    }
  };
  claimHint.button.addEventListener('click', glow);
  becauseHint.button.addEventListener('click', glow);
  subject.addEventListener('input', glow);
  reason.addEventListener('input', glow);
}

// Part 60a (Habiba): the question the claim answers stands out. "Look at your
// findings. How long do most kids sleep?" -> a small lead line, then the
// question big. A prompt without a lead shows only the big question.
function claimQuestionHTML(prompt) {
  const parts = prompt.match(/^(.*[.!])\s+([^.!]+\?)$/);
  const lead = parts ? parts[1] : '';
  const question = parts ? parts[2] : prompt;
  return `
    <div class="claim-question">
      ${lead ? `<p class="claim-question-lead">${iconLineHTML(lead)}</p>` : ''}
      <p class="claim-question-text">${iconLineHTML(question)}</p>
    </div>`;
}

function setupEvidence() {
  document.querySelectorAll('.evidence-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
      if (chip.classList.contains('active')) selectedEvidence.add(chip.dataset.id);
      else selectedEvidence.delete(chip.dataset.id);

      cardMade = false;
      // The chosen numbers go in the card's "My proof" slot.
      const labels = [...document.querySelectorAll('.evidence-chip.active')].map((c) => c.textContent);
      fillSlot('slot-proof', labels.join(' · '));
      if (selectedEvidence.size > 0) markComplete(2);
      else taskComplete[2] = false;
      refreshPrimary();
      remember();
    });
  });
}

// "How sure" needs a word AND a reason. Then "Make my Evidence Card" finishes
// the card: a button, so the feedback card never pops up while the child is typing.
function setupCertainty() {
  const buttons = document.querySelectorAll('.certainty-btn');
  const reasonInput = document.getElementById('certainty-reason');
  const showSure = () => {
    const word = selectedCertainty ? CERTAINTY.find((c) => c.value === selectedCertainty).word : '';
    const why = reasonInput.value.trim();
    fillSlot('slot-sure', word ? `${word}${why ? ` — ${becauseText(why)}` : ''}` : '');
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedCertainty = btn.dataset.value;
      cardMade = false;
      showSure();
      refreshPrimary();
      remember();
    });
  });
  reasonInput.addEventListener('input', () => {
    cardMade = false;
    showSure();
    refreshPrimary();
  });
}

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The summary: the finished card alone on the screen, stamped.
function makeCard() {
  cardMade = true;
  showTask(SUMMARY);
  // A "Checked!" stamp thumps onto the card (in words, not only a picture).
  const mark = putStamp();
  stamp(mark);
  // The thud and the confetti come when the stamp lands (stamp() takes MOTION.medium).
  setTimeout(() => {
    playSound('stamp');
    confetti(); // fireworks only on My journey (Habiba, 8 Nov 2026)
  }, reduceMotion() ? 0 : MOTION.medium * 1000);
  animate(document.getElementById('evidence-card'), 'cheer');
  pipReacts('hop');
  // Logged when the stamp has landed, so the badge it earns does not cover the
  // card at once. Leaving the page before that logs it too.
  setTimeout(logCard, STAMP_READ_MS);
}

// Logs the card on screen (once: the same card is never logged twice).
function logCard() {
  if (!cardMade) return;
  renderCard();
  remember();
}
window.addEventListener('pagehide', logCard);

function putStamp() {
  const card = document.getElementById('evidence-card');
  card.querySelector('.card-stamp')?.remove();
  const mark = document.createElement('span');
  mark.className = 'card-stamp';
  setIconText(mark, 'check', 'Checked!');
  card.append(mark);
  return mark;
}

// ---------- Part 60e (Habiba, 11 Nov 2026): the room remembers ----------
// Saved at every change; given back when the child returns (nothing is logged
// again, and hint answers stay hint answers for the thesis).
function remember() {
  if (!scenarioId) return;
  saveRoomState('evidence-board', scenarioId, {
    task: currentTask,
    done: { ...taskComplete },
    claim: document.getElementById('claim-subject').value,
    because: document.getElementById('claim-reason').value,
    claimTapped: claimHint.tappedAnswers(),
    becauseTapped: becauseHint.tappedAnswers(),
    evidence: [...selectedEvidence],
    certainty: selectedCertainty,
    sureWhy: document.getElementById('certainty-reason').value,
    sureTapped: hints[3].tappedAnswers(),
    cardMade,
    lastLoggedClaim,
  });
}

function restore(saved) {
  Object.assign(taskComplete, saved.done);
  claimHint.restoreTapped(saved.claimTapped);
  becauseHint.restoreTapped(saved.becauseTapped);
  hints[3].restoreTapped(saved.sureTapped);
  document.getElementById('claim-subject').value = saved.claim || '';
  document.getElementById('claim-reason').value = saved.because || '';
  document.getElementById('claim-subject').dispatchEvent(new Event('input')); // fills the card's slot
  document.querySelectorAll('.evidence-chip').forEach((chip) => {
    if (!(saved.evidence || []).includes(chip.dataset.id)) return;
    chip.classList.add('active');
    selectedEvidence.add(chip.dataset.id);
  });
  fillSlot('slot-proof', [...document.querySelectorAll('.evidence-chip.active')].map((c) => c.textContent).join(' · '));
  selectedCertainty = saved.certainty || null;
  document.querySelectorAll('.certainty-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.value === selectedCertainty));
  const sureWhy = document.getElementById('certainty-reason');
  sureWhy.value = saved.sureWhy || '';
  sureWhy.dispatchEvent(new Event('input')); // fills the "How sure" slot
  lastLoggedClaim = saved.lastLoggedClaim || null; // the same card is never logged twice
  if (saved.cardMade) {
    cardMade = true;
    putStamp();
    if (!lastLoggedClaim) logCard();
  } else if (saved.task === SUMMARY) saved.task = 3;
}

// Logs the finished card. Making the card again (after a change) logs it again
// only if something actually changed.
function logClaim(details) {
  const asText = JSON.stringify(details);
  if (asText === lastLoggedClaim) return;
  lastLoggedClaim = asText;
  logEvent('evidence-board', 'claim', details);
}

// The card was filled slot by slot; this logs it.
function renderCard() {
  const subject = document.getElementById('claim-subject').value.trim();
  const reason = document.getElementById('claim-reason').value.trim();
  const certaintyReason = document.getElementById('certainty-reason').value.trim();
  const evidenceLabels = [...document.querySelectorAll('.evidence-chip.active')].map((c) => c.textContent);
  // Where each answer came from: own words, a hint, or a hint the child changed.
  const claimFrom = claimHint.answerFields();
  const becauseFrom = becauseHint.answerFields();
  const sureFrom = hints[3].answerFields();
  logClaim({
    scenarioId,
    claim: subject,
    because: reason,
    evidence: evidenceLabels,
    certainty: selectedCertainty,
    certaintyReason,
    claimSource: claimFrom.answerSource,
    becauseSource: becauseFrom.answerSource,
    certaintyReasonSource: sureFrom.answerSource,
    suggestions: [...(claimFrom.suggestions || []), ...(becauseFrom.suggestions || []), ...(sureFrom.suggestions || [])],
  });
}

init();
