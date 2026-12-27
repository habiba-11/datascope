// Tests for the content files in data/: every scenario has what the rooms need.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ILLUSTRATIONS } from '../js/illustrations.js';
import { readFileSync } from 'node:fs';
import { checkQuestion } from '../js/helpers/checker.js';
import { PICKABLE_SCENARIOS } from '../js/helpers/scenarios.js';
import {
  sentences, wordCount, longestSentence, allStrings, MAX_SENTENCE_WORDS,
} from '../js/helpers/readability.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), 'utf8'));
const contents = PICKABLE_SCENARIOS.map((id) => ({ id, content: read(`content/${id}.json`) }));

// Keys every content file must have ("icon" is an illustration name).
const REQUIRED_KEYS = ['scenarioId', 'icon', 'cardTitle', 'fixIts', 'planPrompt', 'numberLab', 'graphLab', 'chanceLab', 'evidenceBoard'];

test('readability helper: sentences and words', () => {
  assert.deepEqual(sentences('Make a guess! How many? Go.'), ['Make a guess!', 'How many?', 'Go.']);
  assert.equal(wordCount('🤔 Make a guess!'), 3); // the emoji is not a word
  assert.equal(wordCount(':question: Make a guess!'), 3); // nor is an icon named as :name:
  assert.equal(longestSentence('One two. One two three four.'), 4);
});

test('every pickable scenario has a content file with every key', () => {
  for (const { id, content } of contents) {
    assert.equal(content.scenarioId, id);
    for (const key of REQUIRED_KEYS) assert.ok(content[key] !== undefined, `${id} is missing "${key}"`);
  }
});

test('Part 54c: scenario pictures and every :name: in the content are real icons, and no emoji is left', () => {
  for (const { id, content } of contents) {
    assert.ok(ILLUSTRATIONS[content.icon], `${id}: icon "${content.icon}"`);
    for (const text of allStrings(content)) {
      for (const [, name] of text.matchAll(/:([a-z]+(?:-[a-z]+)*):/g)) assert.ok(ILLUSTRATIONS[name], `${id}: ":${name}:" in "${text}"`);
      assert.doesNotMatch(text, /\p{Extended_Pictographic}/u, `${id}: emoji in "${text}"`);
    }
  }
});

test(`Grade 5 rule: every sentence has ${MAX_SENTENCE_WORDS} words or fewer`, () => {
  for (const { id, content } of contents) {
    for (const text of allStrings(content)) {
      assert.ok(longestSentence(text) <= MAX_SENTENCE_WORDS, `${id}: "${text}"`);
    }
  }
});

test('every fix-it question is flawed, and its suggested fix passes the checker', () => {
  for (const { id, content } of contents) {
    assert.equal(content.fixIts.length, 2, id);
    for (const { flawed, fix } of content.fixIts) {
      assert.ok(checkQuestion(flawed).length > 0, `${id}: "${flawed}" should have a problem`);
      assert.deepEqual(checkQuestion(fix), [], `${id}: "${fix}" should pass`);
    }
  }
});

test('the scenario questions shown on the cards follow the Grade 5 rule too', () => {
  for (const id of PICKABLE_SCENARIOS) {
    const { question } = read(`scenarios/${id}.json`);
    assert.ok(longestSentence(question) <= MAX_SENTENCE_WORDS, `${id}: "${question}"`);
  }
});

test('no hard-coded answers: content never states a mean, median, mode or range with a number', () => {
  // Answers are computed from the data with stats.js. Everyday numbers are fine.
  for (const { id, content } of contents) {
    for (const text of allStrings(content)) {
      assert.doesNotMatch(text, /\b(mean|median|mode|range)\b[^.?!]*\d/i, `${id}: "${text}"`);
    }
  }
});

test('content never says "middle" (we say "centre": Part 9.5 decision on how kids picture the median)', () => {
  for (const { id, content } of contents) {
    for (const text of allStrings(content)) assert.doesNotMatch(text, /middle/i, `${id}: "${text}"`);
  }
});

test('Graph Lab: 3 suggested answers per question (at most 3 choices at once)', () => {
  for (const { id, content } of contents) {
    for (const list of [content.graphLab.tellAnswers, content.graphLab.notTellAnswers]) {
      assert.equal(list.length, 3, id);
    }
  }
});

test('a scenario with word answers explains why it has no line chart', () => {
  for (const id of PICKABLE_SCENARIOS) {
    const recipe = read(`scenarios/${id}.json`);
    const { noLine } = read(`content/${id}.json`).graphLab;
    if (recipe.answerType === 'category') assert.ok(noLine, `${id} needs graphLab.noLine`);
    else assert.equal(noLine, undefined, id);
  }
});

test('a suggested answer has no emoji at its start (a child may keep it as their own words)', () => {
  for (const { id, content } of contents) {
    for (const answer of [...content.graphLab.tellAnswers, ...content.graphLab.notTellAnswers]) {
      assert.match(answer, /^[\p{L}{]/u, `${id}: "${answer}"`);
    }
  }
});

test('Part 45: the first fix-it is a choice (A or B) with its WHEN and pushy words, and the good one is not always B', () => {
  const firsts = contents.map(({ content }) => content.fixIts[0].choice);
  for (const choice of firsts) {
    assert.equal(typeof choice.goodFirst, 'boolean');
    // The "why" is 3 fields (js/helpers/fixit-words.js).
    assert.ok(choice.whenWords && choice.pushyWords, 'whenWords and pushyWords');
    assert.ok(longestSentence(choice.whenWhy) <= MAX_SENTENCE_WORDS, choice.whenWhy);
  }
  assert.ok(firsts.some((c) => c.goodFirst) && firsts.some((c) => !c.goodFirst), 'A and B both win sometimes');
  // The shared example of a good question passes the checker.
  assert.deepEqual(checkQuestion(read('content/answers.json').goodQuestion), []);
});

test('Build it: ONE goal sentence with the target (Part 55), in Grade 5 sentences', () => {
  for (const { id, content } of contents) {
    if (content.numberLab.kind === 'category') continue; // games have no Build it
    const { build, realLife } = content.numberLab;
    assert.ok(build.includes('{target}'), id);
    assert.equal(content.numberLab.buildGoal, undefined, `${id}: buildGoal was merged into build`);
    for (const text of [build, realLife?.medianQuestion].filter(Boolean)) {
      assert.ok(longestSentence(text) <= MAX_SENTENCE_WORDS, `${id}: ${text}`);
    }
  }
});
