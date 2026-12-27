// Tests for js/storage/save.js: saving in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSoundOn, setSoundOn } from '../js/storage/save.js';

// In Node there is no localStorage: save.js keeps its in-memory copy, like a
// browser that blocks storage. That is enough to test the rule.
test('sound is ON by default, and the child can turn it off and on again', () => {
  assert.equal(getSoundOn(), true); // nothing saved yet: a new child or device
  setSoundOn(false);
  assert.equal(getSoundOn(), false);
  setSoundOn(true);
  assert.equal(getSoundOn(), true);
});

// The last code stays after Exit; "I'm finished" clears it, but never throws away
// work that has not reached the database yet.
test('Exit forgets the code but keeps the last code; clearing forgets both', async () => {
  const save = await import('../js/storage/save.js');
  save.setExplorerCode('FOX-4725');
  save.clearExplorerCode();
  assert.equal(save.getExplorerCode(), null);
  assert.equal(save.getLastCode(), 'FOX-4725');
  save.clearChildData();
  assert.equal(save.getLastCode(), null);
});

test('clearing the device keeps only the entries that were not sent yet', async () => {
  const save = await import('../js/storage/save.js');
  save.setLogEntries([
    { id: 'a', code: 'FOX-4725', type: 'prediction' },
    { id: 'b', code: 'FOX-4725', type: 'claim' },
    { code: 'FOX-4725', type: 'old-entry-without-id' },
  ]);
  save.addSentIds(['a']);
  save.clearChildData();
  assert.deepEqual(save.getLogEntries().map((e) => e.type), ['claim', 'old-entry-without-id']);
  assert.equal(save.getSentIds().size, 0);
  // Everything sent: nothing is left behind.
  save.addSentIds(['b']);
  save.setLogEntries([{ id: 'b', code: 'FOX-4725', type: 'claim' }]);
  save.clearChildData();
  assert.deepEqual(save.getLogEntries(), []);
});

// A new child on the same device after Exit starts on Pick, not on the last child's question;
// the same child coming back keeps theirs.
test('a different code forgets the chosen question; the same code keeps it', async () => {
  const save = await import('../js/storage/save.js');
  save.clearChildData();
  save.setExplorerCode('EMU-3966');
  save.setSelectedScenarioId('shoe-sizes');
  save.clearExplorerCode(); // Exit
  save.setExplorerCode('EMU-3966'); // the same child comes back
  assert.equal(save.hasChosenScenario(), true);
  save.clearExplorerCode(); // Exit
  save.setExplorerCode('PUMA-1683'); // a new child
  assert.equal(save.hasChosenScenario(), false);
  save.clearChildData();
});
