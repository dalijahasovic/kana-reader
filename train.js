// train.js - teaches the network and saves what it learned into weights.js.
// Run it with:  node train.js      It takes a few minutes.
const fs = require("fs");
const { LETTERS } = require("./letters.js");
const { SIZE, HIDDEN, toPicture, think, recognise } = require("./network.js");

// The same seed always gives the same "random" numbers, so the training can be repeated.
function makeRandom(seed) {
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// There is only one drawing of every letter. People write differently, so we bend that drawing:
// turn it, stretch it, make it wavy and move every stroke a little. Each time it looks different.
function writeByHand(strokes, random, messy = 1) {
  const some = (size) => (random() * 2 - 1) * size * messy;
  const turn = some(0.2), lean = some(0.25), wide = 1 + some(0.22), tall = 1 + some(0.22);
  const wave = [some(5), some(5), random() * 6, random() * 6, 0.03 + random() * 0.04];
  const cos = Math.cos(turn), sin = Math.sin(turn);

  return strokes.map((stroke) => {
    const moveX = some(6), moveY = some(6), grow = 1 + some(0.18), twist = some(0.15);
    const middleX = (stroke[0] + stroke[stroke.length - 2]) / 2;
    const middleY = (stroke[1] + stroke[stroke.length - 1]) / 2;
    const result = [];
    for (let i = 0; i < stroke.length; i += 2) {
      const dx = (stroke[i] - middleX) * grow, dy = (stroke[i + 1] - middleY) * grow;
      let x = middleX + dx - dy * twist + moveX - 54;
      let y = middleY + dy + dx * twist + moveY - 54;
      x += wave[0] * Math.sin(y * wave[4] + wave[2]);
      y += wave[1] * Math.sin(x * wave[4] + wave[3]);
      x = (x + y * lean) * wide;
      y = y * tall;
      result.push(x * cos - y * sin, x * sin + y * cos);
    }
    return result;
  });
}

function newNetwork(random) {
  const small = (count, size) => Float32Array.from({ length: count }, () => (random() * 2 - 1) * size);
  return {
    weights1: small(SIZE * SIZE * HIDDEN, 0.08), bias1: new Float32Array(HIDDEN),
    weights2: small(HIDDEN * LETTERS.length, 0.15), bias2: new Float32Array(LETTERS.length),
  };
}

// LEARNING. Show one picture, look at the mistake and move every weight a little
// in the direction that makes the mistake smaller (this is called backpropagation).
function learnFrom(picture, answer, network, speed) {
  const { weights1, bias1, weights2, bias2 } = network;
  const outputs = LETTERS.length;
  const { hidden, chances } = think(picture, network);

  // The mistake of each output: what it said minus what it should have said.
  const mistake = chances.map((chance, o) => chance - (o === answer ? 1 : 0));

  // Send the mistake back to the hidden neurons that were active, and correct their weights.
  const blame = new Float32Array(HIDDEN);
  for (let h = 0; h < HIDDEN; h++) {
    if (hidden[h] === 0) continue;
    for (let o = 0; o < outputs; o++) {
      blame[h] += mistake[o] * weights2[h * outputs + o];
      weights2[h * outputs + o] -= speed * mistake[o] * hidden[h];
    }
  }
  for (let o = 0; o < outputs; o++) bias2[o] -= speed * mistake[o];
  for (let i = 0; i < picture.length; i++) {
    if (picture[i] === 0) continue;
    for (let h = 0; h < HIDDEN; h++) weights1[i * HIDDEN + h] -= speed * blame[h] * picture[i];
  }
  for (let h = 0; h < HIDDEN; h++) bias1[h] -= speed * blame[h];
}

// How many letters out of 100 does the network read correctly?
function test(network, seed, messy) {
  const random = makeRandom(seed);
  let correct = 0;
  for (let i = 0; i < 4600; i++) {
    const answer = i % LETTERS.length;
    if (recognise(writeByHand(LETTERS[answer].strokes, random, messy), network)[0].letter === answer) correct++;
  }
  return (correct / 46).toFixed(1);
}

function save(network) {
  // Each weight becomes one whole number from -127 to 127, so the file is four times smaller.
  const pack = (list) => {
    const biggest = list.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
    const bytes = Int8Array.from(list, (w) => Math.round(w / biggest * 127));
    return { scale: biggest / 127, data: Buffer.from(bytes.buffer).toString("base64") };
  };
  const packed = Object.fromEntries(Object.entries(network).map(([name, list]) => [name, pack(list)]));
  fs.writeFileSync(__dirname + "/weights.js",
    "// weights.js - everything the network has learned. This file is made by train.js.\n" +
    "const WEIGHTS = " + JSON.stringify(packed) + ";\n\n" +
    'if (typeof module !== "undefined") module.exports = { WEIGHTS };\n');
}

if (require.main === module) {
  const random = makeRandom(46);
  const network = newNetwork(random);
  const ROUNDS = 40, PER_ROUND = 23000;

  for (let round = 1; round <= ROUNDS; round++) {
    const speed = 0.02 * (1 - (round - 1) / ROUNDS) + 0.0005;     // big steps first, small steps later
    for (let i = 0; i < PER_ROUND; i++) {
      const answer = Math.floor(random() * LETTERS.length);
      learnFrom(toPicture(writeByHand(LETTERS[answer].strokes, random)), answer, network, speed);
    }
    if (round % 5 === 0 || round === 1) console.log(`round ${round} of ${ROUNDS}: reads ${test(network, 7, 1)} of 100 letters`);
  }
  save(network);
}

module.exports = { makeRandom, writeByHand };
