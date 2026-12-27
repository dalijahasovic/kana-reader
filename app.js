// app.js - the page: writing on the paper, asking the network, keeping score.
const $ = (id) => document.getElementById(id);
const network = openNetwork(WEIGHTS);
const paper = $("paper");
const pen = paper.getContext("2d");
const PAPER = 109;               // the paper is a 109 x 109 square, like the drawings in letters.js

let strokes = [];                // everything written on the paper
let drawing = false;             // is the pen on the paper right now?
let target = 0;                  // the letter you should write
let example = 0;                 // counts the "Show me how" animations, so a new one stops the old one
let done = loadDone();           // letters that were read correctly

// ---------- Remembering the progress in this browser ----------

function loadDone() {
  try {
    return new Set(JSON.parse(localStorage.getItem("kana-done")) || []);
  } catch {
    return new Set();
  }
}

function saveDone() {
  try {
    localStorage.setItem("kana-done", JSON.stringify([...done]));
  } catch {
    // The browser does not allow saving. The page still works, it only forgets the score.
  }
}

// ---------- Drawing the paper ----------

function drawPaper() {
  const size = paper.clientWidth * (window.devicePixelRatio || 1);
  if (paper.width !== Math.round(size)) paper.width = paper.height = Math.round(size);
  pen.setTransform(paper.width / PAPER, 0, 0, paper.width / PAPER, 0, 0);
  pen.clearRect(0, 0, PAPER, PAPER);

  // The red helping lines of a Japanese school notebook.
  pen.strokeStyle = "#f0a99f";
  pen.lineWidth = 0.4;
  pen.setLineDash([2, 2]);
  pen.beginPath();
  pen.moveTo(PAPER / 2, 0);
  pen.lineTo(PAPER / 2, PAPER);
  pen.moveTo(0, PAPER / 2);
  pen.lineTo(PAPER, PAPER / 2);
  pen.stroke();
  pen.setLineDash([]);

  pen.strokeStyle = "#14171f";
  pen.lineWidth = 5;
  pen.lineCap = pen.lineJoin = "round";
  for (const s of strokes) {
    pen.beginPath();
    pen.moveTo(s[0], s[1]);
    for (let i = 2; i < s.length - 2; i += 2) {            // round curves instead of sharp corners
      pen.quadraticCurveTo(s[i], s[i + 1], (s[i] + s[i + 2]) / 2, (s[i + 1] + s[i + 3]) / 2);
    }
    pen.lineTo(s[s.length - 2], s[s.length - 1]);
    pen.stroke();
  }
}

// ---------- Asking the network ----------

function read(isExample = false) {
  drawPaper();
  $("stamp").hidden = true;
  const picture = strokes.length ? toPicture(strokes) : new Float32Array(SIZE * SIZE);
  drawPixels(picture);

  if (!strokes.length) {
    $("guess").textContent = "?";
    $("message").textContent = "The paper is empty.";
    $("bars").innerHTML = "";
    return;
  }

  const guesses = recognise(strokes, network);
  const best = LETTERS[guesses[0].letter];
  const percent = (chance) => Math.round(chance * 100) + "%";
  $("guess").textContent = best.char;
  $("message").textContent = `“${best.sound}”, ${percent(guesses[0].chance)} sure`;
  $("bars").innerHTML = guesses.slice(0, 4).map((g) =>
    `<li><span lang="ja">${LETTERS[g.letter].char} ${LETTERS[g.letter].sound}</span>` +
    `<i style="width:${Math.max(1, g.chance * 100)}%"></i><b>${percent(g.chance)}</b></li>`).join("");

  if (!isExample && !drawing && guesses[0].letter === target && guesses[0].chance > 0.6) {
    $("stamp").hidden = false;
    done.add(target);
    saveDone();
    drawTable();
  }
}

function drawPixels(picture) {
  const context = $("pixels").getContext("2d");
  const image = context.createImageData(SIZE, SIZE);
  picture.forEach((ink, i) => {
    const gray = 255 - ink * 235;
    image.data.set([gray, gray, gray, 255], i * 4);
  });
  context.putImageData(image, 0, 0);
}

// ---------- The table and the chosen letter ----------

function drawTable() {
  $("done").textContent = done.size;
  $("table").innerHTML = LETTERS.map((letter, i) => {
    const look = [i === target ? "now" : "", done.has(i) ? "done" : ""].join(" ");
    return `<button type="button" class="${look}" data-letter="${i}">` +
      `<span lang="ja">${letter.char}</span><small>${letter.sound}</small></button>`;
  }).join("");
}

function choose(letter) {
  example++;
  target = letter;
  strokes = [];
  $("sound").textContent = `“${LETTERS[target].sound}”`;
  drawTable();
  read();
}

// Writes the chosen letter slowly, in the correct order of strokes.
async function showHow() {
  const mine = ++example;
  const quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
  strokes = [];
  for (const stroke of LETTERS[target].strokes) {
    strokes.push([]);
    for (let i = 0; i < stroke.length; i += 2) {
      if (mine !== example) return;                    // somebody started writing
      strokes[strokes.length - 1].push(stroke[i], stroke[i + 1]);
      if (!quick) {
        drawPaper();
        await new Promise((resolve) => setTimeout(resolve, 35));
      }
    }
  }
  if (mine === example) read(true);
}

// ---------- Mouse, finger and buttons ----------

function position(event) {
  const box = paper.getBoundingClientRect();
  return [(event.clientX - box.left) / box.width * PAPER, (event.clientY - box.top) / box.height * PAPER];
}

let showingExample = false;

paper.addEventListener("pointerdown", (event) => {
  if (showingExample) strokes = [];                    // the first touch removes the example
  showingExample = false;
  example++;
  drawing = true;
  paper.setPointerCapture(event.pointerId);
  strokes.push(position(event));
  drawPaper();
});

paper.addEventListener("pointermove", (event) => {
  if (!drawing) return;
  strokes[strokes.length - 1].push(...position(event));
  read();
});

for (const name of ["pointerup", "pointercancel"]) {
  paper.addEventListener(name, () => {
    if (!drawing) return;
    drawing = false;
    read();
  });
}

$("clear").addEventListener("click", () => { example++; showingExample = false; strokes = []; read(); });
$("undo").addEventListener("click", () => { example++; strokes.pop(); read(showingExample); });
$("show").addEventListener("click", () => { showingExample = true; showHow(); });
$("next").addEventListener("click", () => {
  showingExample = false;
  let next = (target + 1) % LETTERS.length;
  while (done.has(next) && done.size < LETTERS.length) next = (next + 1) % LETTERS.length;
  choose(next);
});
$("table").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  showingExample = false;
  choose(Number(button.dataset.letter));
  paper.scrollIntoView({ block: "center" });
});
window.addEventListener("resize", drawPaper);

// ---------- Start: show how to write the first letter ----------

choose(0);
showingExample = true;
showHow();
