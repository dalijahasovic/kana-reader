# LineCheck

LineCheck finds defects on metal parts that move along a simulated factory line. It learns only from pictures of good parts. Nobody shows it a scratch, a dent or a missing hole, and it still finds them and marks the place.

**Live demo:** https://dalijahasovic.github.io/linecheck/

![Parts moving under the camera, with a defect marked in red](screenshot.png)

In the demo you can draw your own scratch on a part and see if the detector notices it.

## Why only good parts?

In a real factory almost every part is good, so there are thousands of pictures of good parts and very few pictures of defects. New kinds of defects also appear that nobody has seen before. A system that knows what "good" looks like can report anything that is different.

## How it works

1. **Learn.** For every pixel, calculate the mean brightness and the standard deviation over 60 good parts.
2. **Compare.** For a new part, calculate how far every pixel is from the mean, divided by its usual spread. Average each 3 x 3 neighbourhood to remove camera noise.
3. **Set the limit.** Run 60 other good parts and take the biggest difference found, plus 25%.
4. **Find regions.** Join neighbouring pixels above the limit (flood fill) and draw a box around each region.
5. **Decide.** No regions means the part is good.

One problem was important to solve. Parts never lie in exactly the same place, so pixels near an edge change a lot and good parts were reported as defects. Each pixel now uses the biggest spread in its neighbourhood, which makes the detector more tolerant only near edges.

## Results

Run `node evaluate.js` to repeat the test. The random seed is fixed, so you get the same numbers.

| Part | Tested | Found as defect |
| --- | --- | --- |
| Good part | 1000 | 0 (no false alarms) |
| Scratch | 250 | 208 |
| Dent | 250 | 230 |
| Missing hole | 250 | 250 |
| Chipped edge | 250 | 250 |

The missed scratches and dents are the faint ones. The result also depends on which good parts were used for learning: in five new trainings it caught between 171 and 192 of 200 scratches, with no false alarms on 1000 good parts.

## Run it

Open `index.html` in a browser. There is nothing to install.

## Files

| File | What it does |
| --- | --- |
| `detector.js` | Learns from good parts and finds defects |
| `part.js` | Creates pictures of parts, like a simulated camera |
| `app.js` | Moves the line and draws the page |
| `evaluate.js` | Measures how well the detector works |

## Limits

- The pictures are simulated. The detector has not been tested on photos from a real factory.
- Every part has to be in almost the same position. The simulated parts move by less than one pixel.
- It works with one shape of part and grayscale pictures.

## Next steps

- Test it on real photos
- Align the part automatically before comparing
- Learn several different shapes

## About

This is a learning project, made with help from Claude, an AI assistant.
