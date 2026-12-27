// part.js - the simulated factory camera.
// A picture is a list of brightness numbers, one per pixel: 0 is black, 255 is white.
const WIDTH = 240;
const HEIGHT = 120;
const HOLES = [[40, 34], [200, 34], [40, 86], [200, 86]];
const DEFECT_TYPES = ["scratch", "dent", "missing hole", "chipped edge"];

// The same seed always gives the same "random" numbers, so every test can be repeated.
function makeRandom(seed) {
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random, min, max) {
  return min + random() * (max - min);
}

// Random number that is usually close to 0 (bell curve), like the noise of a real camera.
function noise(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

function distance(dx, dy) {
  return Math.sqrt(dx * dx + dy * dy);
}

// Distance from a point to a line that goes from (x1, y1) to (x2, y2).
function distanceToLine(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const length = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / length));
  return distance(x - x1 - t * dx, y - y1 - t * dy);
}

// Turns a distance from an edge into 0 (outside) ... 1 (inside), with a soft border.
function inside(distance) {
  return Math.max(0, Math.min(1, 0.5 - distance));
}

function chooseDefect(random, type) {
  const defect = { type, strength: between(random, 0.15, 1) };
  if (type === "missing hole") {
    defect.hole = Math.floor(random() * HOLES.length);
    [defect.x, defect.y] = HOLES[defect.hole];
    defect.size = 9;
  } else if (type === "chipped edge") {
    defect.x = between(random, 40, 200);
    defect.y = random() < 0.5 ? 13 : 107;
    defect.size = between(random, 3, 7);
  } else {
    defect.x = between(random, 62, 178);
    defect.y = random() < 0.5 ? between(random, 24, 42) : between(random, 78, 96);
    defect.size = type === "dent" ? between(random, 4, 8) : between(random, 10, 24);
    defect.angle = between(random, 0, Math.PI);
  }
  return defect;
}

// Makes one picture of a part. Without a type the part is good.
function makePart(random, type) {
  const defect = type ? chooseDefect(random, type) : null;
  const shiftX = between(random, -0.6, 0.6);   // parts never lie in exactly the same place
  const shiftY = between(random, -0.6, 0.6);
  const light = between(random, -8, 8);        // the light in the factory changes a little
  const pixels = new Float32Array(WIDTH * HEIGHT);

  for (let y = 0; y < HEIGHT; y++) {
    const brushed = noise(random) * 1.5;       // thin lines of brushed aluminium
    for (let x = 0; x < WIDTH; x++) {
      const px = x - shiftX, py = y - shiftY;

      // 1. How much of this pixel is metal: a rounded plate, minus a slot, minus the holes.
      const cornerX = Math.max(Math.abs(px - 120) - 94, 0);
      const cornerY = Math.max(Math.abs(py - 60) - 34, 0);
      let metal = inside(distance(cornerX, cornerY) - 13);
      metal *= 1 - inside(distanceToLine(px, py, 84, 60, 156, 60) - 9);
      HOLES.forEach(([hx, hy], i) => {
        const missing = defect && defect.hole === i;
        if (!missing) metal *= 1 - inside(distance(px - hx, py - hy) - 8);
      });
      if (defect && defect.type === "chipped edge") {
        metal *= 1 - inside(distance(px - defect.x, py - defect.y) - defect.size);
      }

      // 2. How bright the metal is here.
      let bright = 176 + 16 * Math.cos((py - 45) / 24) + brushed;
      if (defect && defect.type === "scratch") {
        const dx = Math.cos(defect.angle) * defect.size, dy = Math.sin(defect.angle) * defect.size;
        const d = distanceToLine(px, py, defect.x - dx, defect.y - dy, defect.x + dx, defect.y + dy);
        bright -= 70 * defect.strength * inside(d - 0.7);
      }
      if (defect && defect.type === "dent") {
        const d = distance(px - defect.x, py - defect.y) / defect.size;
        bright -= 55 * defect.strength * Math.exp(-d * d * 2);
      }

      // 3. Mix metal with the dark belt, then add light and camera noise.
      const value = 38 + (bright - 38) * metal + light + noise(random) * 3;
      pixels[y * WIDTH + x] = Math.max(0, Math.min(255, value));
    }
  }
  return { pixels, defect };
}

if (typeof module !== "undefined") module.exports = { WIDTH, HEIGHT, DEFECT_TYPES, makeRandom, makePart };
