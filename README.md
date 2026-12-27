# KanaReader

KanaReader reads Japanese letters that you write with your mouse or finger. It uses a small neural network, written from zero in plain JavaScript, without any AI library.

**Live demo:** https://dalijahasovic.github.io/kana-reader/

![A handwritten letter and what the network reads](screenshot.png)

It is also a practice book. Choose one of the 46 basic hiragana letters, watch how it is written and try it yourself. The page remembers which letters the network could read.

## How it works

1. **Make a picture.** Move the strokes to the middle, scale them and draw them as 28 x 28 pixels.
2. **Think.** The 784 pixels go into 100 hidden neurons, and those go into 46 outputs, one for every letter.
3. **Decide.** Turn the outputs into chances (softmax). The letter with the biggest chance wins.

## How it learned

There is only one drawing of every letter in the training data. `train.js` bends that drawing in 920,000 random ways: it turns it, stretches it, makes it wavy and moves the strokes. After every picture the network compares its answer with the correct one and changes its weights a little (backpropagation).

Training takes about two minutes on an ordinary computer and needs no graphics card.

## Results

Run `node evaluate.js` to repeat the test.

| Test | Correct |
| --- | --- |
| New bent versions of the learned drawings | 4593 of 4600 (99.8%) |
| 14 Japanese fonts it has never seen | 532 of 644 (82.6%) |
| Same fonts, right letter among the first three guesses | 587 of 644 (91.1%) |

The second test is the honest one, because those shapes were never used for learning. The network reads fonts that look like normal handwriting well (Klee One: 43 of 46). It has trouble with decorative ones (Hachi Maru Pop: 18 of 46).

## Run it

Open `index.html` in a browser. There is nothing to install. To train the network again you need Node.js: `node train.js`

## Files

| File | What it does |
| --- | --- |
| `network.js` | The neural network: makes the picture, thinks and decides |
| `train.js` | Teaches the network and saves `weights.js` |
| `weights.js` | Everything the network has learned |
| `letters.js` | The 46 letters with their strokes |
| `app.js` | The page: writing, showing the answer, keeping score |
| `evaluate.js` | Measures how well it reads |
| `test-letters.js` | The letters in 14 fonts, only for testing |

## Limits

- It has not been tested on the handwriting of many real people.
- It knows only the 46 basic hiragana. It does not know katakana, kanji or small letters.
- It always answers with one of the 46 letters, even if you draw a cat.

## Next steps

- Collect real handwriting and measure how well it reads
- Add katakana
- Say "I don't know" when the drawing is not a letter

## Sources and about

Letter shapes: [KanjiVG](https://kanjivg.tagaini.net) by Ulrich Apel, licence [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The file `letters.js` is based on it and has the same licence.

This is a learning project, made with help from Claude, an AI assistant.
