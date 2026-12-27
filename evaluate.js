// evaluate.js - measures how well the network reads. Run it with:  node evaluate.js
const { LETTERS } = require("./letters.js");
const { WEIGHTS } = require("./weights.js");
const { TEST_FONTS } = require("./test-letters.js");
const { recognise, openNetwork } = require("./network.js");
const { makeRandom, writeByHand } = require("./train.js");

const network = openNetwork(WEIGHTS);

// Test 1: new bent versions of the drawings it learned from.
const random = makeRandom(2027);
let correct = 0;
for (let i = 0; i < 4600; i++) {
  const answer = i % LETTERS.length;
  if (recognise(writeByHand(LETTERS[answer].strokes, random), network)[0].letter === answer) correct++;
}
console.log(`Bent versions of the learned drawings: ${correct} of 4600 correct (${(correct / 46).toFixed(1)}%)\n`);

// Test 2: 14 fonts it has never seen. This is much harder.
let first = 0, topThree = 0, total = 0;
for (const [font, letters] of Object.entries(TEST_FONTS)) {
  let good = 0;
  letters.forEach((strokes, answer) => {
    const guesses = recognise(strokes, network);
    if (guesses[0].letter === answer) good++;
    if (guesses.slice(0, 3).some((g) => g.letter === answer)) topThree++;
    total++;
  });
  first += good;
  console.log(`${font.padEnd(16)} ${good} of ${letters.length}`);
}
console.log(`\nAll 14 new fonts: ${first} of ${total} correct (${(first / total * 100).toFixed(1)}%)`);
console.log(`Right letter among the first three guesses: ${topThree} of ${total} (${(topThree / total * 100).toFixed(1)}%)`);
