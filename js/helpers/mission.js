// The child's mission for each scenario (data/content/<scenario>.json, "mission").

// The words on the Mission card that are the same for every scenario.
export const MISSION_WORDS = {
  title: 'Your mission',
  hello: 'Hoo-hoo! You are a data detective now.',
  end: 'At the end, you make your Evidence Card.',
  button: 'Start my mission →',
};

// The "Why this room?" line and bullets for a phase (data/content/phases.json).
// A words scenario (games) uses its own words, so it never talks about numbers.
export function roomWhy(intro, kind) {
  const words = kind === 'category';
  return {
    title: (words && intro.titleWords) || intro.title,
    why: (words && intro.whyWords) || intro.why,
    bullets: (words && intro.bulletsWords) || intro.bullets,
  };
}
