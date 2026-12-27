// Layer 3 (Part 68, 30 Nov 2026, Habiba: "make their mouths and Pip's beak stop
// moving once the voice stops"): when Chrome's Google voices are really heard in
// each story line, as [from, to] in ms after the voice "starts". Google's voices
// do not say which word they are at, so this was measured once, from the sound
// that came out of the speakers (30 Nov 2026). Other voices say their words,
// and Sara's own files are looked at directly, so they need no list.
// A line that is not here (a changed word): the mouth moves until the voice
// "ends", a little too long. The keys are the spoken words (joinParts).
export const VOICE_TIMES = {
  'Google UK English Male': {
    'Hi. I am Pip the owl. Watch Sara solve a mystery, then it will be your turn.': [[342, 683], [943, 2363], [2744, 4582], [4854, 6084]],
    'Every investigation starts with a question. That is the Ask step.': [[178, 2859], [3259, 4590]],
    'Good plan. Scientists guess first, then check with data.': [[179, 951], [1210, 2750], [3021, 4171]],
    'Every answer is a piece of data. Now Sara can look for a pattern.': [[180, 2190], [2590, 4600]],
    'Graphs help us see the answer. The tallest bar is what most kids said.': [[176, 2095], [2505, 4827]],
    'The one kid with only 3 hours pulls the mean down.': [[177, 3447]],
    'Sara guessed 8 hours. That was very close.': [[197, 1927], [2166, 3536]],
    'But how sure can we be? Chance tells us how likely something is.': [[180, 1641], [2082, 4691]],
    'Look at this die. It has 6 sides, and only one side is a 6.': [[171, 1282], [1552, 2831], [3152, 5120]],
    "So rolling a 6 is unlikely. Let's roll it and see.": [[191, 2352], [2761, 4121]],
    'Now it is your turn. You are the investigator.': [[170, 1478], [1937, 3487]],
    'You will study a pretend class, just like Sara. Try it again and again.': [[205, 2127], [2345, 3376], [3816, 5266]],
    'At the end you make your own Evidence Card. Ready for your mission?': [[177, 2506], [2917, 3988]],
  },
  'Google UK English Female': {
    'Nine, Eight, Ten, Only three': [[172, 632], [844, 1182], [1432, 1803], [1974, 2592]],
    'Great thinking, Sara!': [[210, 1400]],
  },
};

// 27 Dec 2026 (Habiba chose them by ear): new words, not measured (there is no
// tool for it here), so for these the mouth moves until the voice "ends".
// "Hmmmm," is only the backup: Sara's lead has its own file.
export const NOT_MEASURED = ['Hmmmm,', 'Yaaay! Hooray!'];
