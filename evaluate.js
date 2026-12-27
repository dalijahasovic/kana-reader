// evaluate.js - measures how well the detector works. Run it with:  node evaluate.js
// It takes about half a minute, because it makes and checks thousands of parts.
const { makeRandom, makePart, DEFECT_TYPES } = require("./part.js");
const { learn, setLimit, inspect } = require("./detector.js");

const random = makeRandom(2027);
const goodPictures = (n) => Array.from({ length: n }, () => makePart(random).pixels);

function trainModel() {
  const model = learn(goodPictures(60));
  setLimit(model, goodPictures(60));
  return model;
}

// Is at least one box on the real place of the defect?
function located(result, defect) {
  const m = defect.size + 2;
  return result.regions.some((r) =>
    r.left <= defect.x + m && r.right >= defect.x - m && r.top <= defect.y + m && r.bottom >= defect.y - m);
}

console.log("Trained on 60 good parts, limit set on 60 more. It was never shown a defect.\n");
const model = trainModel();

let falseAlarms = 0;
for (let i = 0; i < 1000; i++) if (!inspect(makePart(random).pixels, model).good) falseAlarms++;
console.log(`good parts      1000 tested, ${falseAlarms} false alarms`);

for (const type of DEFECT_TYPES) {
  let caught = 0, inPlace = 0;
  for (let i = 0; i < 250; i++) {
    const part = makePart(random, type);
    const result = inspect(part.pixels, model);
    if (!result.good) caught++;
    if (located(result, part.defect)) inPlace++;
  }
  console.log(`${type.padEnd(15)}  250 tested, ${caught} caught, ${inPlace} in the right place`);
}

console.log("\nDoes the result depend on which good parts it learned from? Five new trainings:");
for (let run = 1; run <= 5; run++) {
  const newModel = trainModel();
  let caught = 0, alarms = 0;
  for (let i = 0; i < 200; i++) {
    if (!inspect(makePart(random, "scratch").pixels, newModel).good) caught++;
    if (!inspect(makePart(random).pixels, newModel).good) alarms++;
  }
  console.log(`training ${run}: caught ${caught} of 200 scratches, ${alarms} false alarms on 200 good parts`);
}
