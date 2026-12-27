// Makes an explorer code: an animal and 4 digits, e.g. "FOX-4725", easy to read and write down.
// It follows the code rule of log.js and the database; never "OWL-" or "TEST-" (the test codes).
export const ANIMALS = [
  'ANT', 'BEAR', 'BEE', 'BISON', 'CAMEL', 'CAT', 'CRAB', 'DEER', 'DOG', 'DOVE',
  'DUCK', 'EAGLE', 'ELK', 'EMU', 'FOX', 'FROG', 'GECKO', 'GOAT', 'HAWK', 'HIPPO',
  'KOALA', 'LION', 'LLAMA', 'LYNX', 'MOOSE', 'OTTER', 'PANDA', 'PONY', 'PUMA', 'RHINO',
  'ROBIN', 'SEAL', 'SHARK', 'SWAN', 'TIGER', 'TUNA', 'WHALE', 'WOLF', 'YAK', 'ZEBRA',
];

// A whole number from 0 to n - 1, from the browser's secure random numbers.
function randomBelow(n) {
  return crypto.getRandomValues(new Uint32Array(1))[0] % n;
}

// `pick` can be replaced in the tests, so a test knows which code comes out.
export function makeCode(pick = randomBelow) {
  const animal = ANIMALS[pick(ANIMALS.length)];
  const number = 1000 + pick(9000); // always 4 digits: 1000 to 9999
  return `${animal}-${number}`;
}
