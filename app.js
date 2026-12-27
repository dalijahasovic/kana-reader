// app.js - the factory line: moves the parts, calls the detector, draws the page.
const $ = (id) => document.getElementById(id);
const random = makeRandom(Date.now());
const belt = $("belt").getContext("2d");
const count = { inspected: 0, defects: 0, caught: 0, alarms: 0 };

let model;             // what the detector has learned
let line = [];         // parts that are on the belt now
let current = null;    // the part shown in the "Try to fool it" section
let running = !matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Learning ----------

function train() {
  const goodPictures = (n) => Array.from({ length: n }, () => makePart(random).pixels);
  model = learn(goodPictures(Number($("train").value)));
  setLimit(model, goodPictures(60));
  paint($("learned"), model.mean, (v) => [v, v, v]);
}

// ---------- Drawing pictures ----------

// Paints a list of numbers on a canvas. The color function turns a number into [red, green, blue, alpha].
function paint(canvas, numbers, color) {
  const context = canvas.getContext("2d");
  const image = context.createImageData(WIDTH, HEIGHT);
  numbers.forEach((n, i) => {
    const [r, g, b, a = 255] = color(n);
    image.data.set([r, g, b, a], i * 4);
  });
  context.putImageData(image, 0, 0);
}

function unusualColor(difference, limit) {
  if (difference > limit) return [235, 50, 40];
  const t = difference / limit;
  return [38 + 217 * t, 38 + 192 * t, 38 * (1 - t)];     // dark = normal, yellow = close to the limit
}

function drawBoxes(context, regions) {
  context.strokeStyle = "#eb3228";
  context.lineWidth = 2;
  for (const r of regions) {
    context.strokeRect(r.left - 4, r.top - 4, r.right - r.left + 9, r.bottom - r.top + 9);
  }
}

// Shows one part in detail: the camera picture, the verdict and the map of unusual pixels.
function show(part) {
  current = part;
  const result = inspect(part.pixels, model, $("strict").value / 100);
  paint($("camera"), part.pixels, (v) => [v, v, v]);
  drawBoxes($("camera").getContext("2d"), result.regions);
  paint($("map"), result.difference, (d) => unusualColor(d, result.limit));
  $("verdict").textContent = result.good ? "Good part" : "Defect found";
  $("verdict").className = result.good ? "good" : "bad";
  return result;
}

// ---------- The belt ----------

function newPart(x) {
  const hasDefect = random() * 100 < $("rate").value;
  const type = DEFECT_TYPES[Math.floor(random() * DEFECT_TYPES.length)];
  const part = makePart(random, hasDefect ? type : null);
  part.picture = document.createElement("canvas");
  part.picture.width = WIDTH;
  part.picture.height = HEIGHT;
  paint(part.picture, part.pixels, (v) => [v, v, v, (v - 60) * 6]);   // the dark belt becomes transparent
  return Object.assign(part, { x, fall: 0, result: null });
}

function inspectOnLine(part) {
  part.result = show(part);
  count.inspected++;
  if (part.defect) count.defects++;
  if (part.defect && !part.result.good) count.caught++;
  if (!part.defect && !part.result.good) count.alarms++;
  $("inspected").textContent = count.inspected;
  $("caught").textContent = `${count.caught} of ${count.defects}`;
  $("missed").textContent = count.defects - count.caught;
  $("alarms").textContent = count.alarms;
}

function sizes() {
  const width = $("belt").clientWidth, height = $("belt").clientHeight;
  const partWidth = Math.min(300, width * 0.42, height * 0.85);
  return { width, height, partWidth, partHeight: partWidth / 2, gap: partWidth * 1.25, middle: height * 0.5 };
}

function moveLine(seconds) {
  const s = sizes();
  const step = Math.min(seconds, 0.05) * $("speed").value * 45;
  for (const part of line) {
    part.x += step;
    if (!part.result && part.x >= s.width / 2) inspectOnLine(part);
    if (part.result && !part.result.good && part.x > s.width / 2 + s.partWidth * 0.75) part.fall += step * 1.6;
  }
  line = line.filter((part) => part.x < s.width + s.partWidth && part.fall < s.height);
  if (line.length === 0 || line[line.length - 1].x > s.gap - s.partWidth / 2) {
    const last = line.length ? line[line.length - 1].x : 0;
    line.push(newPart(last - s.gap));
  }
}

function drawLine() {
  const s = sizes();
  const sharp = window.devicePixelRatio || 1;
  $("belt").width = s.width * sharp;
  $("belt").height = s.height * sharp;
  belt.scale(sharp, sharp);

  // The floor, then the belt with its two rails.
  const beltTop = s.middle - s.partHeight * 0.62, beltHeight = s.partHeight * 1.24;
  belt.fillStyle = "#d8d8d4";
  belt.fillRect(0, 0, s.width, s.height);
  belt.fillStyle = "#262626";
  belt.fillRect(0, beltTop, s.width, beltHeight);
  belt.fillStyle = "#8f8f89";
  belt.fillRect(0, beltTop - 6, s.width, 6);
  belt.fillRect(0, beltTop + beltHeight, s.width, 6);

  for (const part of line) {
    const left = part.x - s.partWidth / 2, top = s.middle - s.partHeight / 2 + part.fall;
    belt.drawImage(part.picture, left, top, s.partWidth, s.partHeight);
    if (!part.result) continue;
    belt.save();
    belt.translate(left, top);
    belt.scale(s.partWidth / WIDTH, s.partWidth / WIDTH);
    drawBoxes(belt, part.result.regions);
    belt.restore();
    belt.font = "700 16px 'Hanken Grotesk', system-ui, sans-serif";
    belt.textAlign = "center";
    belt.fillStyle = part.result.good ? "#0b7a3e" : "#c8201a";
    if (part.fall === 0) belt.fillText(part.result.good ? "Good" : "Defect", part.x, beltTop - 26);
  }

  // The yellow camera frame in the middle.
  const frame = s.partWidth * 1.12;
  belt.strokeStyle = "#ffe600";
  belt.lineWidth = 8;
  belt.strokeRect(s.width / 2 - frame / 2, beltTop - 10, frame, beltHeight + 20);
}

let lastTime = 0;
function tick(time) {
  if (running) moveLine((time - lastTime) / 1000);
  lastTime = time;
  drawLine();
  requestAnimationFrame(tick);
}

function setRunning(value) {
  running = value;
  $("run").textContent = running ? "Pause line" : "Start line";
}

// ---------- Drawing your own defect ----------

let pen = null;

function penPosition(event) {
  const box = $("camera").getBoundingClientRect();
  return [(event.clientX - box.left) * WIDTH / box.width, (event.clientY - box.top) * HEIGHT / box.height];
}

$("camera").addEventListener("pointerdown", (event) => {
  setRunning(false);
  $("camera").setPointerCapture(event.pointerId);
  pen = penPosition(event);
  current = { pixels: current.pixels.slice() };      // work on a copy, not on the part from the belt
});

$("camera").addEventListener("pointermove", (event) => {
  if (!pen) return;
  const next = penPosition(event);
  current.pixels.forEach((value, i) => {
    const d = distanceToLine(i % WIDTH, Math.floor(i / WIDTH), ...pen, ...next);
    if (d < 1.2) current.pixels[i] = Math.min(value, 110);
  });
  pen = next;
  show(current);
});

for (const name of ["pointerup", "pointercancel"]) $("camera").addEventListener(name, () => { pen = null; });

// ---------- Buttons and sliders ----------

$("run").addEventListener("click", () => setRunning(!running));
$("clean").addEventListener("click", () => { setRunning(false); show(makePart(random)); });

function showSettings() {
  $("speedText").textContent = $("speed").value;
  $("rateText").textContent = $("rate").value + "%";
  $("strictText").textContent = $("strict").value + "%";
  $("trainText").textContent = $("train").value;
}

for (const id of ["speed", "rate", "strict", "train"]) $(id).addEventListener("input", showSettings);
$("strict").addEventListener("input", () => show(current));
$("train").addEventListener("change", () => { train(); show(current); });

// ---------- Start ----------

showSettings();
train();
const start = sizes();
for (let x = start.width / 2 - start.gap * 0.2; x > -start.gap; x -= start.gap) line.push(newPart(x));
show(line[0]);
setRunning(running);
requestAnimationFrame((time) => { lastTime = time; tick(time); });
