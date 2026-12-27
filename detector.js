function average(numbers) {
  let sum = 0;
  for (const n of numbers) sum += n;
  return sum / numbers.length;
}

function learn(goodPictures) {
  const size = goodPictures[0].length;
  const mean = new Float32Array(size);
  const spread = new Float32Array(size);

  for (let i = 0; i < size; i++) {
    const values = goodPictures.map((picture) => picture[i]);
    mean[i] = average(values);
    spread[i] = Math.sqrt(average(values.map((v) => (v - mean[i]) ** 2)));
  }

  const widerSpread = combineNeighbours(spread, (values) => Math.max(...values));
  return { mean, spread: widerSpread, light: average(mean), limit: Infinity };
}

function compare(picture, model) {
  const lightChange = average(picture) - model.light;
  const difference = new Float32Array(picture.length);
  for (let i = 0; i < picture.length; i++) {
    const change = Math.abs(picture[i] - lightChange - model.mean[i]);
    difference[i] = change / (model.spread[i] + 1);
  }
  return combineNeighbours(difference, average);
}