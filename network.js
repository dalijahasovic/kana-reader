// network.js - the brain of the project: a small neural network that reads one letter.
// It has 784 inputs (one per pixel), 100 hidden neurons and 46 outputs (one per letter).
const SIZE = 28;          // the network sees a picture of 28 x 28 pixels
const HIDDEN = 100;

// STEP 1: MAKE A PICTURE. Move and scale the strokes so that every letter has the same size
// and stands in the middle. It no longer matters where you write or how big.
function toPicture(strokes) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const s of strokes) {
    for (let i = 0; i < s.length; i += 2) {
      left = Math.min(left, s[i]);
      right = Math.max(right, s[i]);
      top = Math.min(top, s[i + 1]);
      bottom = Math.max(bottom, s[i + 1]);
    }
  }
  const scale = 21 / Math.max(right - left, bottom - top, 1);
  const moveX = SIZE / 2 - scale * (left + right) / 2;
  const moveY = SIZE / 2 - scale * (top + bottom) / 2;

  const picture = new Float32Array(SIZE * SIZE);
  for (const s of strokes) {
    for (let i = 0; i < s.length; i += 2) {
      const next = Math.min(i + 2, s.length - 2);
      drawLine(picture, s[i] * scale + moveX, s[i + 1] * scale + moveY,
        s[next] * scale + moveX, s[next + 1] * scale + moveY);
    }
  }
  return picture;
}

// Draws one line with a soft border. A pixel is 1 on the line and falls to 0 next to it.
function drawLine(picture, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, length = dx * dx + dy * dy || 1;
  for (let y = Math.max(0, Math.floor(Math.min(y1, y2) - 2)); y <= Math.min(SIZE - 1, Math.max(y1, y2) + 2); y++) {
    for (let x = Math.max(0, Math.floor(Math.min(x1, x2) - 2)); x <= Math.min(SIZE - 1, Math.max(x1, x2) + 2); x++) {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / length));
      const far = Math.sqrt((x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2);
      const ink = Math.max(0, Math.min(1, 1.7 - far));
      picture[y * SIZE + x] = Math.max(picture[y * SIZE + x], ink);
    }
  }
}

// STEP 2: THINK. Every neuron adds up its inputs, each multiplied by a weight.
// The weights are what the network has learned: how important is this pixel for me?
function think(picture, network) {
  const { weights1, bias1, weights2, bias2 } = network;
  const hidden = Float32Array.from(bias1);
  for (let i = 0; i < picture.length; i++) {
    if (picture[i] === 0) continue;                      // empty pixels change nothing
    for (let h = 0; h < HIDDEN; h++) hidden[h] += picture[i] * weights1[i * HIDDEN + h];
  }
  for (let h = 0; h < HIDDEN; h++) hidden[h] = Math.max(0, hidden[h]);     // a neuron is silent or active

  const scores = Float32Array.from(bias2);
  for (let h = 0; h < HIDDEN; h++) {
    if (hidden[h] === 0) continue;
    for (let o = 0; o < scores.length; o++) scores[o] += hidden[h] * weights2[h * scores.length + o];
  }
  return { hidden, chances: toChances(scores) };
}

// STEP 3: DECIDE. Turn the scores into chances that add up to 1 (this is called softmax).
function toChances(scores) {
  const biggest = Math.max(...scores);
  const powers = scores.map((s) => Math.exp(s - biggest));
  const sum = powers.reduce((a, b) => a + b, 0);
  return powers.map((p) => p / sum);
}

// Reads the strokes and returns all letters, the most likely one first.
function recognise(strokes, network) {
  const { chances } = think(toPicture(strokes), network);
  return Array.from(chances, (chance, letter) => ({ letter, chance })).sort((a, b) => b.chance - a.chance);
}

// Opens the weights from weights.js, where they are stored as text to keep the file small.
function openNetwork(packed) {
  const network = {};
  for (const name in packed) {
    const text = atob(packed[name].data);
    network[name] = new Float32Array(text.length);
    for (let i = 0; i < text.length; i++) {
      const byte = text.charCodeAt(i);
      network[name][i] = (byte > 127 ? byte - 256 : byte) * packed[name].scale;
    }
  }
  return network;
}

if (typeof module !== "undefined") module.exports = { SIZE, HIDDEN, toPicture, think, recognise, openNetwork };
