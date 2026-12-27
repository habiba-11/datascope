// The one task card in the middle of every room screen: a strip in the room colour, Pip's line,
// the question and the task. Built from our own content; a child's text goes in later with textContent.
import { pipSVG } from './pip.js';
import { stepStates } from './helpers/stepper.js';
import { iconHTML, iconLineHTML, withoutIcons } from './icon-text.js';

// The room's "About" tab (filled by js/phase-intro.js), in the same spot on every card, hidden
// on My journey. On its left, "Why?" says what the room is for.
const ABOUT_TAB_HTML = `
  <div class="about-row">
    <p class="why-line" id="why-line" hidden></p>
    <button class="about-tab" id="about-tab" type="button" aria-expanded="false" aria-controls="about-panel" hidden>
      About this room <span class="about-arrow" aria-hidden="true">▼</span>
    </button>
  </div>
  <div class="about-panel" id="about-panel" hidden></div>`;

// title:     the strip's words, e.g. "Collect · Data Hub"
// pill:      optional small label on the right of the strip (e.g. the pretend-class label)
// tabsHTML:  optional tabs in the strip instead of the title (the Explore rooms)
// bodyHTML:  the task itself
export function taskCardHTML({ title, pill = '', tabsHTML = '', bodyHTML }) {
  const strip = tabsHTML
    ? `<div class="task-card-tabs">${tabsHTML}</div>`
    // No icons on the header (the step bar shows the room).
    : `<p class="task-card-title">${withoutIcons(title)}</p>${pill ? `<span class="task-card-pill">${withoutIcons(pill)}</span>` : ''}`;
  return `
    <section class="task-card m-rise">
      <header class="task-card-strip">${strip}</header>
      ${ABOUT_TAB_HTML}
      <div class="task-card-body">${bodyHTML}</div>
    </section>`;
}

// The "words, not numbers" box for games: an icon, a title and the colour. `text` comes from data/content.
export function wordsNoteHTML(text) {
  return `<p class="words-note"><span class="words-note-icon">${iconHTML('letters')}</span>
    <span><strong>Words, not numbers!</strong> ${text}</span></p>`;
}

// Pip, small, with ONE sentence. `data-pip-text` lets other code change what Pip says.
// The question is the page's h1 (what the child must answer).
export function pipLineHTML(text, question = '') {
  return `
    <div class="pip-line">
      <span class="pip-mascot pip-mascot--line">${pipSVG()}</span>
      <div class="pip-line-words">
        ${question ? `<h1 class="task-question">${iconLineHTML(question)}</h1>` : ''}
        <p class="pip-line-text" data-pip-text aria-live="polite">${withoutIcons(text)}</p>
      </div>
    </div>`;
}

// The small chips for a task with steps: "✓ Class A · 2 Class B · 3 Compare".
export function miniStepperHTML(labels, current) {
  const chips = stepStates(labels, current).map((s) => `
    <li class="stepper-chip stepper-chip--${s.state}"${s.state === 'now' ? ' aria-current="step"' : ''}>
      <span class="stepper-mark" aria-hidden="true">${s.state === 'done' ? '✓' : s.number}</span>
      ${iconLineHTML(s.label)}<span class="sr-only"> (${s.word})</span>
    </li>`).join('');
  return `<ol class="mini-stepper" aria-label="Steps">${chips}</ol>`;
}
