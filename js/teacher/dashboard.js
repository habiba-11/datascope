// Teacher dashboard (Part 20, Prof's comment 6; layout 27 Oct 2026).
// A top bar (who is logged in, Refresh, Log out) and 4 tabs:
//   Class        the big picture: key numbers and two charts
//   Children     a short list; "Open" shows one child's page (detail.js)
//   Thesis data  optional downloads, and the DEMO switch
//   Settings     this device: clear it, preview the rooms
// Where the children's work comes from: the online database (Part 22), read
// straight from it (cloud.js) after the email + password login (gate.js).
// No files (decided 4 Nov 2026, after Prof and the ethics check agreed): with
// the database switched off, the dashboard can only show the DEMO children.
// Text from a log is shown with textContent only: it can hold anything a child typed.
import { MISCONCEPTION_TAGS, tagEntries } from '../helpers/summary.js';
import { childRows, classOverview } from '../helpers/metrics.js';
import { PHASES } from '../helpers/progress.js';
import { PICKABLE_SCENARIOS, loadRecipe, loadContent } from '../helpers/scenarios.js';
import { toCSV, downloadFile, exportFileName } from '../storage/export.js';
import { thesisCSV, dictionaryCSV, exportableRows } from '../helpers/thesis.js';
import { makeDemoFiles } from '../helpers/demo.js';
import { directLabelsPlugin } from '../helpers/charts.js';
import {
  getTeacherTags, setTeacherTags, clearChildData,
  getPreviewAll, setPreviewAll,
} from '../storage/save.js';
import { renderDetail } from './detail.js';
import { twoTapButton } from './two-tap.js';
import { setupTabs } from './tabs.js';
import { backendReady } from '../config.js';
import { setIconLine } from '../icon-text.js';
import {
  fetchChildren, fetchTags, addTag, removeTag, deleteChild, logOut, teacherEmail,
} from './cloud.js';

const cloud = backendReady(); // true: the work comes from the online database

let imports = {}; // every child's work from the database: { "OWL-07": { code, entries }, ... }
let tags = cloud ? {} : getTeacherTags();       // { "OWL-07": ["equally-likely", ...], ... }
const titles = {};                 // scenario id -> card title, e.g. "How much do we sleep?"
const partners = {};               // reading Class A -> Class B (not a scenario of its own)
// DEMO children: in memory only, never saved with the real imports, never exported.
const demoFiles = makeDemoFiles();
let showDemo = false;
let charts = [];

Chart.register(directLabelsPlugin);

const PHASE_NAMES = {
  ask: ':question: Ask', plan: ':map: Plan', collect: ':clipboard: Collect', graph: ':chart: Graph Lab',
  number: ':numbers: Number Lab', chance: ':die: Chance Lab', conclude: ':flag: Conclude',
};

const feedback = document.getElementById('teacher-feedback');
const filter = document.getElementById('scenario-filter');

// Our texts name icons as :name: (Part 54h, js/icon-text.js).
function say(message) {
  setIconLine(feedback, message);
  feedback.hidden = false;
}

// Small helper: makes an element with plain text inside.
function el(tag, text = '', className = '') {
  const element = document.createElement(tag);
  setIconLine(element, text);
  if (className) element.className = className;
  return element;
}

const show = (value) => (value === null || value === undefined ? '–' : String(value));

// ---------- the rows (one per child per scenario) ----------

// The files on show: the real ones, plus the DEMO children when switched on.
function shownFiles() {
  return [...Object.values(imports), ...(showDemo ? demoFiles : [])];
}

function currentRows() {
  const rows = childRows(shownFiles(), partners).sort((a, b) => (a.code > b.code ? 1 : -1));
  return filter.value ? rows.filter((r) => r.scenarioId === filter.value) : rows;
}

// ---------- Class ----------

function renderClass(rows) {
  const o = classOverview(rows);
  // The 4 numbers that matter most; the rest in one quiet line underneath.
  const tiles = [
    [':id-card: Children', o.children],
    [':flag: Finished', `${o.finished} of ${o.investigations}`],
    [':puzzle: Puzzles right first time', o.firstTryRate === null ? null : `${o.firstTryRate}%`],
    [':repeat: Changed mind after data', o.revisedRate === null ? null : `${o.revisedRate}%`],
  ];
  document.getElementById('overview').replaceChildren(...tiles.map(([label, value]) => {
    const tile = el('div', '', 'tile');
    tile.append(el('span', show(value), 'tile-value'), el('span', label, 'tile-label'));
    return tile;
  }));
  setIconLine(document.getElementById('overview-more'),
    `:target: Average guess error: ${show(o.avgPredictionError)} · :bulb: Hints used: ${o.hintsUsed}`);

  document.getElementById('funnel-rows').replaceChildren(...PHASES.map((phase) => {
    const tr = el('tr');
    const name = el('th', PHASE_NAMES[phase]);
    name.scope = 'row';
    tr.append(name, el('td', `${o.funnel[phase]} of ${o.investigations}`), el('td', show(o.avgMinutes[phase])));
    return tr;
  }));
  renderCharts(o);
}

// Two bar charts for thesis figures: the funnel, and average minutes per phase.
// Numbers are written on the bars (directLabelsPlugin), like in Graph Lab.
function renderCharts(o) {
  charts.forEach((chart) => chart.destroy());
  const labels = PHASES.map((p) => PHASE_NAMES[p].split(' ').slice(1).join(' '));
  const bar = (id, title, data, colour) => {
    const canvas = document.getElementById(id);
    canvas.setAttribute('aria-label', `${title}: ${labels.map((l, i) => `${l} ${data[i] ?? 'no data'}`).join(', ')}`);
    return new Chart(canvas, {
      type: 'bar',
      data: { labels, datasets: [{ data, backgroundColor: colour, borderColor: '#17324D', borderWidth: 3, borderSkipped: false }] },
      options: {
        animation: false,
        layout: { padding: { top: 24 } },
        plugins: { legend: { display: false }, title: { display: true, text: title, font: { size: 16 } } },
        // grace: room above the tallest bar, so its number never hits the title.
        scales: { y: { beginAtZero: true, grace: '20%', ticks: { precision: 0 } } },
      },
    });
  };
  charts = [
    bar('funnel-chart', `Finished each phase (of ${o.investigations})`, PHASES.map((p) => o.funnel[p]), '#38B6FF'),
    bar('minutes-chart', 'Average minutes per phase', PHASES.map((p) => o.avgMinutes[p]), '#4CC26B'),
  ];
}

// ---------- Children ----------

function renderChildren(rows) {
  const body = document.getElementById('class-rows');
  body.replaceChildren();
  if (rows.length === 0) {
    const emptyRow = el('tr');
    const emptyCell = el('td', cloud
      ? 'No children yet. Their work appears here by itself when they use DataScope.'
      : 'The online database is switched off. Tap ":masks: Show DEMO data" in Thesis data to try the dashboard.');
    emptyCell.colSpan = 6;
    emptyRow.append(emptyCell);
    body.append(emptyRow);
  }

  for (const row of rows) {
    const tr = el('tr');
    const label = row.demo ? ' :masks: DEMO' : (row.preview ? ' :magnifier: preview' : '');
    const codeCell = el('th', `${row.code}${label}`, 'no-wrap');
    codeCell.scope = 'row';

    // Progress in words AND a small bar (colour is never the only signal).
    const progress = el('td', '', 'no-wrap');
    const bar = el('span', '', 'progress-bar');
    const fill = el('span', '', 'progress-fill');
    fill.style.width = `${(row.phasesDone / 7) * 100}%`;
    bar.append(fill);
    progress.append(el('span', `${row.finished ? ':check: ' : ''}${row.phasesDone} of 7`), bar);

    const open = el('button', ':magnifier: Open', 'btn no-wrap');
    open.type = 'button';
    open.setAttribute('aria-label', `Open ${row.code}`);
    open.addEventListener('click', () => openChild(row));
    const openCell = el('td');
    openCell.append(open);

    const claim = el('td', '', 'col-claim');
    claim.append(el('span', row.claim === null ? '–' : `I think ${row.claim} because ${row.because}.`, 'claim-cell'));

    tr.append(
      codeCell,
      el('td', titles[row.scenarioId] || row.scenarioId),
      progress,
      el('td', `:star: ${row.totalStars}`, 'no-wrap'),
      claim,
      openCell,
    );
    body.append(tr);
  }
}

// One child's page replaces the list; "← All children" brings the list back.
function openChild(row) {
  const file = row.demo ? demoFiles.find((f) => f.code === row.code) : imports[row.code];
  document.getElementById('children-list').hidden = true;
  document.getElementById('filter-row').hidden = true; // one child: the filter does nothing here
  renderDetail(document.getElementById('detail'), row, file.entries, titles[row.scenarioId] || row.scenarioId, {
    tagsNode: row.demo ? null : tagBoxes(row.code),
    onBack: closeChild,
    onDelete: cloud && !row.demo ? removeChild : null,
  });
}

function closeChild() {
  document.getElementById('detail').hidden = true;
  document.getElementById('children-list').hidden = false;
  if (!document.getElementById('panel-children').hidden || !document.getElementById('panel-class').hidden) {
    document.getElementById('filter-row').hidden = false;
  }
}

// The misconception tags for one child, as checkboxes (saved online or on this device).
function tagBoxes(code) {
  const box = el('div', '', 'tag-list');
  for (const tag of MISCONCEPTION_TAGS) {
    const label = el('label', '', 'tag-option');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = (tags[code] || []).includes(tag.id);
    input.addEventListener('change', async () => {
      const now = new Set(tags[code] || []);
      if (input.checked) now.add(tag.id); else now.delete(tag.id);
      tags[code] = [...now];
      if (!cloud) {
        setTeacherTags(tags);
        return;
      }
      try {
        if (input.checked) await addTag(code, tag.id); else await removeTag(code, tag.id);
      } catch (error) {
        // Not saved online: undo the tick, so the screen never shows a wrong tag.
        input.checked = !input.checked;
        if (input.checked) now.add(tag.id); else now.delete(tag.id);
        tags[code] = [...now];
        say(`:warning: The tag was not saved: ${error.message}`);
      }
    });
    const papersWord = tag.papers.includes(',') ? 'Papers' : 'Paper';
    label.append(input, ` ${tag.label} (${papersWord} ${tag.papers})`);
    box.append(label);
  }
  return box;
}

// ---------- drawing everything ----------

function render() {
  const rows = currentRows();
  renderClass(rows);
  renderChildren(rows);
}

filter.addEventListener('change', () => {
  closeChild();
  render();
});

// The scenario filter only matters for Class and Children. Charts are drawn
// again when Class opens, because a chart in a hidden tab has no size.
function onTabChange(tabId) {
  document.getElementById('filter-row').hidden = !['tab-class', 'tab-children'].includes(tabId);
  if (tabId === 'tab-class' && Object.keys(titles).length) renderClass(currentRows());
}

// ---------- Thesis data (real children only: DEMO rows are never exported) ----------

document.getElementById('export-thesis-btn').addEventListener('click', () => {
  // All scenarios, whatever the filter shows, so the file is always complete.
  const rows = exportableRows(childRows(Object.values(imports), partners));
  if (rows.length === 0) {
    say("No children's work yet. (DEMO children are never exported.)");
    return;
  }
  downloadFile('thesis-metrics.csv', thesisCSV(rows), 'text/csv');
  say(`Saved "thesis-metrics.csv" (${rows.length} row${rows.length === 1 ? '' : 's'}: one per child per scenario) to Downloads.`);
});

document.getElementById('export-dictionary-btn').addEventListener('click', () => {
  downloadFile('thesis-metrics-dictionary.csv', dictionaryCSV(), 'text/csv');
  say('Saved "thesis-metrics-dictionary.csv" (what every column means) to Downloads.');
});

document.getElementById('export-class-btn').addEventListener('click', () => {
  const codes = Object.keys(imports).sort();
  if (codes.length === 0) {
    say("No children's work yet.");
    return;
  }
  // Every child's log, plus the teacher's tags as extra rows.
  const entries = codes.flatMap((code) => [...imports[code].entries, ...tagEntries(code, tags[code] || [])]);
  const fileName = exportFileName('class', 'csv');
  downloadFile(fileName, toCSV(entries), 'text/csv');
  say(`Saved "${fileName}" to Downloads.`);
});

const demoBtn = document.getElementById('demo-btn');
demoBtn.addEventListener('click', () => {
  showDemo = !showDemo;
  setIconLine(demoBtn, showDemo ? ':masks: Hide DEMO data' : ':masks: Show DEMO data');
  demoBtn.setAttribute('aria-pressed', String(showDemo));
  document.getElementById('demo-banner').hidden = !showDemo;
  closeChild();
  render();
});

// ---------- Settings ----------

twoTapButton(document.getElementById('clear-device-btn'), ':warning: Tap again to clear this device', () => {
  clearChildData();
  say("The child's code and work were cleared from this device. The next child can start fresh.");
});

const previewBtn = document.getElementById('preview-btn');

function showPreviewState() {
  const on = getPreviewAll();
  setIconLine(previewBtn, on ? ':magnifier: Preview is ON (tap to turn off)' : ':lock: Preview is OFF (tap to turn on)');
  previewBtn.setAttribute('aria-pressed', String(on));
}

previewBtn.addEventListener('click', () => {
  setPreviewAll(!getPreviewAll());
  showPreviewState();
});

// ---------- the online database (Part 22) ----------

// Loads every child's work and the tags from the database.
async function loadFromCloud() {
  say(':clock: Loading the children\'s work...');
  try {
    const files = await fetchChildren();
    imports = Object.fromEntries(files.map((file) => [file.code, file]));
    tags = await fetchTags();
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    say(`:cloud: ${files.length} child${files.length === 1 ? '' : 'ren'} loaded at ${time}.`);
  } catch (error) {
    if (error.message === 'Please log in again.') {
      location.reload(); // the login ran out: back to the login form
      return;
    }
    const offline = !navigator.onLine || error instanceof TypeError;
    say(offline ? ':cloud-off: No internet connection. Connect and tap Refresh.' : `:warning: Could not load: ${error.message}`);
  }
  closeChild();
  render();
}

// Privacy: deletes one child's data from the database, then reloads.
async function removeChild(code) {
  try {
    await deleteChild(code);
    await loadFromCloud();
    say(`:cross: Everything stored for ${code} was deleted from the database.`);
  } catch (error) {
    say(`:warning: Could not delete ${code}: ${error.message}`);
  }
}

// The top bar and the texts that depend on where the work comes from.
function setupSource() {
  const who = document.getElementById('dash-who');
  if (!cloud) {
    setIconLine(who, ':cloud-off: The online database is switched off (js/config.js), so only the DEMO children can be shown.');
    return;
  }
  setIconLine(who, `:cloud: Logged in as ${teacherEmail()}. Children's work arrives by itself.`);
  document.getElementById('refresh-btn').hidden = false;
  document.getElementById('logout-btn').hidden = false;
  setIconLine(document.getElementById('clear-note'), 'When a child\'s work shows :cloud: Saved online, removes their code from this device, so the next child starts fresh. (Their work stays safe in the database.)');
  document.getElementById('refresh-btn').addEventListener('click', loadFromCloud);
  document.getElementById('logout-btn').addEventListener('click', async () => {
    await logOut();
    location.reload();
  });
}

// ---------- start ----------

async function init() {
  // Scenario names for the table and the filter; partners so reading's
  // Class B is not counted as a scenario of its own.
  for (const id of PICKABLE_SCENARIOS) {
    const [recipe, content] = await Promise.all([loadRecipe(id), loadContent(id)]);
    titles[id] = content.cardTitle;
    if (recipe.compareWith) partners[id] = recipe.compareWith;
    filter.append(Object.assign(document.createElement('option'), { value: id, textContent: content.cardTitle }));
  }
  showPreviewState();
  setupSource();
  setupTabs(onTabChange);
  if (cloud) await loadFromCloud();
  else render();
}

init();
