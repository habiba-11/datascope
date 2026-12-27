// The speaker's small round picture in the story's dialog card, cropped from the cast
// (js/characters.js) or Pip (js/pip.js). Decoration only.
import { pipSVG } from './pip.js';
import { saraSVG, kidSVG } from './characters.js';

export function avatarSVG(who) {
  if (who === 'pip') return pipSVG();
  if (who === 'sara') return saraSVG('idle', { viewBox: '40 6 120 120' });
  return kidSVG(1, 'idle', { viewBox: '14 16 92 92' }); // "the class": one classmate's face
}
