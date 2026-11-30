// Part 69: a finished question picked again starts from the first screen of
// every room, with every answer unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  setExplorerCode, saveRoomState, loadRoomState, rewindRooms, clearChildData,
} from '../js/storage/save.js';

test('rewinding changes only where the child is, only for this question', () => {
  clearChildData();
  setExplorerCode('OWL-07');
  saveRoomState('question-studio', 'shoe-sizes', { step: 4, guess: '35', guessSaved: true });
  saveRoomState('evidence-board', 'shoe-sizes', { task: 4, claim: 'most kids', cardMade: true });
  saveRoomState('data-hub', 'sleep-hours', { step: 2, surveyed: ['a'] });
  rewindRooms('shoe-sizes');
  assert.deepEqual(loadRoomState('question-studio', 'shoe-sizes'), { scenarioId: 'shoe-sizes', step: 0, guess: '35', guessSaved: true });
  assert.deepEqual(loadRoomState('evidence-board', 'shoe-sizes'), { scenarioId: 'shoe-sizes', task: 1, claim: 'most kids', cardMade: true });
  assert.equal(loadRoomState('data-hub', 'sleep-hours').step, 2);
  rewindRooms('never-done'); // nothing saved: nothing happens
});
