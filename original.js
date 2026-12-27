// detector.js - the brain of the project.
// It never sees a list of possible defects. It only learns what a good part looks like,
// and then reports everything that is too different from that.

// The average of a list of numbers.
function average(numbers) {
  let sum = 0;
  for (const n of numbers) sum += n;
  return sum / numbers.length;
}

// STEP 1: LEARN. For every pixel remember its usual brightness (mean)
// and how much it normally changes from one good part to another (spread).
function learn(goodPictures) {
  const size = goodPictures[0].length;
  const mean = new Float32Array(size);
  const spread = new Float32Array(size);

  for (let i = 0; i < size; i++) {
    const values = goodPictures.map((picture) => picture[i]);
    mean[i] = average(values);
    spread[i] = Math.sqrt(average(values.map((v) => (v - mean[i]) ** 2)));
  }

  // Parts never lie in exactly the same place, so pixels next to an edge can suddenly change.
  // Each pixel gets the biggest spread around it. Without this, good edges look like defects.
  const widerSpread = combineNeighbours(spread, (values) => Math.max(...values));
  return { mean, spread: widerSpread, light: average(mean), limit: Infinity };
}

// STEP 2: COMPARE. How unusual is every pixel of a new picture?
// 0 means "exactly as expected". Pixels that always change a lot are forgiven more.
function compare(picture, model) {
  const lightChange = average(picture) - model.light;
  const difference = new Float32Array(picture.length);
  for (let i = 0; i < picture.length; i++) {
    const change = Math.abs(picture[i] - lightChange - model.mean[i]);
    difference[i] = change / (model.spread[i] + 1);
  }

  // One noisy pixel disappears in the average of its neighbourhood.
  // A real defect stays, because its neighbours are unusual too.
  return combineNeighbours(difference, average);
}

// For every pixel, take its 3 x 3 neighbourhood and combine those numbers into one.
function combineNeighbours(map, combine) {
  const result = new Float32Array(map.length);
  const values = [];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      values.length = 0;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(HEIGHT - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(WIDTH - 1, x + 1); nx++) {
          values.push(map[ny * WIDTH + nx]);
        }
      }
      result[y * WIDTH + x] = combine(values);
    }
  }
  return result;
}

// STEP 3: SET THE LIMIT. Look at other good parts and find the biggest difference
// that a good part can have. Add 25% for safety. Anything above that is a defect.
function setLimit(model, otherGoodPictures) {
  let biggest = 0;
  for (const picture of otherGoodPictures) {
    for (const d of compare(picture, model)) biggest = Math.max(biggest, d);
  }
  model.limit = biggest * 1.25;
}

// STEP 4: FIND REGIONS. Join neighbouring unusual pixels into one region and put a box around it.
function findRegions(difference, limit) {
  const visited = new Uint8Array(difference.length);
  const regions = [];

  for (let start = 0; start < difference.length; start++) {
    if (visited[start] || difference[start] <= limit) continue;
    const region = { left: WIDTH, right: 0, top: HEIGHT, bottom: 0, pixels: 0 };
    const toVisit = [start];
    visited[start] = 1;

    while (toVisit.length > 0) {
      const i = toVisit.pop();
      const x = i % WIDTH, y = Math.floor(i / WIDTH);
      region.pixels++;
      region.left = Math.min(region.left, x);
      region.right = Math.max(region.right, x);
      region.top = Math.min(region.top, y);
      region.bottom = Math.max(region.bottom, y);

      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || nx >= WIDTH || ny < 0 || ny >= HEIGHT) continue;
        const next = ny * WIDTH + nx;
        if (!visited[next] && difference[next] > limit) {
          visited[next] = 1;
          toVisit.push(next);
        }
      }
    }
    regions.push(region);
  }
  return regions;
}

// STEP 5: DECIDE. No unusual regions means the part is good.
// strictness 1 is normal, more than 1 finds smaller defects but gives more false alarms.
function inspect(picture, model, strictness = 1) {
  const difference = compare(picture, model);
  const limit = model.limit / strictness;
  const regions = findRegions(difference, limit);
  return { good: regions.length === 0, regions, difference, limit };
}

if (typeof module !== "undefined") {
  // In Node.js the picture size comes from part.js. In the browser it is already there.
  Object.assign(globalThis, { WIDTH: require("./part.js").WIDTH, HEIGHT: require("./part.js").HEIGHT });
  module.exports = { learn, setLimit, inspect };
}
