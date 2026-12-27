// The two guesses: Plan asks for a PREDICTION before any data, Number Lab for an ESTIMATE
// of the mean. Games has no mean, so Number Lab checks the Plan prediction against the mode.
import { valueText } from './charts.js';

// This child's newest Plan prediction for this scenario, or null. Filtered by code (a shared device
// holds other children's work) and by room (Number Lab logs "prediction" too).
export function planPrediction(entries, code, scenarioId) {
  const mine = entries.filter((e) => e.code === code && e.room === 'question-studio'
    && e.type === 'prediction' && e.scenarioId === scenarioId);
  return mine.length ? mine[mine.length - 1].guess : null;
}

// What Number Lab calls the child's guess: games check the prediction, the
// number scenarios make an estimate.
export function guessWord(kind) {
  return kind === 'category' ? 'prediction' : 'estimate';
}

// The reminder above Number Lab's question, or '' when there is no prediction.
export function planReminder(guess, recipe) {
  if (guess === null || guess === undefined || guess === '') return '';
  return `Before the survey, you predicted: ${valueText(guess, recipe)}.`;
}
