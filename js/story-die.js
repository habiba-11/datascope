// Shell layer (Part 66, 30 Nov 2026, Habiba): the story's die. It is the Chance
// Lab's real-looking die (js/chance-devices.js), so the child meets the same
// one in both places. It waits showing its 6, then rolls and lands on 1: not a
// 6, as Pip said ("rolling a 6 is unlikely"), and the 6 is at the back, unseen.
import { deviceHTML, playDevice, restDevice } from './chance-devices.js';

const DIE = { outcomes: ['1', '2', '3', '4', '5', '6'], weights: [1, 1, 1, 1, 1, 1] };
const START = '6';
const LANDS_ON = '1';

export const storyDieHTML = () => `<div class="st-die" aria-hidden="true">${deviceHTML(DIE, { start: START })}</div>`;

const dieIn = (scene) => scene.querySelector('.st-die');

// The story plays the sound itself, so it can stop it when the child moves on.
export function rollStoryDie(scene) {
  const die = dieIn(scene);
  if (die) playDevice(die, DIE, LANDS_ON, { sound: false });
}

export function resetStoryDie(scene) {
  const die = dieIn(scene);
  if (die) restDevice(die, START);
}
