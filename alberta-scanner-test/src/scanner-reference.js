import { toGrayImage } from './omr-image.js';

function printSamples({ width, height, values }) {
  const samples = [];
  for (let y = 24; y < height - 24; y += 3) {
    for (let x = 24; x < width - 24; x += 3) {
      const i = y * width + x;
      if (values[i] > 100 || values[i - 3] < 195 && values[i + 3] < 195 &&
          values[i - width * 3] < 195 && values[i + width * 3] < 195) continue;
      samples.push(i);
    }
  }
  const step = Math.max(1, Math.floor(samples.length / 4000));
  return samples.filter((_, i) => i % step === 0);
}

// Match dark print at distributed positions. A mark present on only one
// page cannot dominate the match. Refuse pages with weak print agreement.
function alignment(reference, sample, samples) {
  if (reference.width !== sample.width || reference.height !== sample.height || samples.length < 100) return null;
  let best = { score: 0, offset: 0 };
  function search(cx, cy, range, step) {
    for (let y = cy - range; y <= cy + range; y += step) {
      for (let x = cx - range; x <= cx + range; x += step) {
        const offset = y * reference.width + x;
        let hits = 0;
        for (const index of samples) hits += Math.max(0, 1 - sample.values[index + offset] / 200);
        const score = hits / samples.length;
        if (score > best.score) best = { score, offset, x, y };
      }
    }
  }
  search(0, 0, 20, 2);
  if (best.score === 0) return null;
  search(best.x, best.y, 1, 1);
  return best.score >= .43 ? best.offset : null;
}

export async function deriveScannerReference(stack, signal, progress) {
  signal.throwIfAborted();
  const firstPage = await stack.render(1);
  const reference = toGrayImage(firstPage);
  const samples = printSamples(reference);
  const { width, height } = reference;
  const brightest = reference.values.slice();
  const second = new Uint8Array(brightest.length);
  const count = Math.min(8, stack.count);
  let matched = 0;
  progress(1, count);
  for (let i = 1; i < count; i++) {
    signal.throwIfAborted();
    const page = 1 + Math.round(i * (stack.count - 1) / (count - 1));
    progress(i + 1, count);
    const samplePage = await stack.render(page);
    if(firstPage.pdfPage&&samplePage.pdfPage&&(Math.abs(firstPage.pdfPage.width-samplePage.pdfPage.width)>.1||Math.abs(firstPage.pdfPage.height-samplePage.pdfPage.height)>.1))continue;
    const sample = toGrayImage(samplePage);
    const offset = alignment(reference, sample, samples);
    if (offset === null) continue;
    matched++;
    for (let p = 24 * width; p < brightest.length - 24 * width; p++) {
      if (p % width < 24 || p % width >= width - 24) continue;
      const value = sample.values[p + offset];
      second[p] = Math.max(second[p], Math.min(brightest[p], value));
      brightest[p] = Math.max(brightest[p], value);
    }
  }
  if (count > 1 && !matched) {
    throw new Error('No sampled student page matched the printed layout of student page 1.');
  }
  // Require two contributing pages at each pixel when there is enough
  // evidence. One foreign or damaged page cannot erase the printed form.
  if (matched >= 4) {
    second.set(reference.values.subarray(0, 24 * width));
    second.set(reference.values.subarray((height - 24) * width), (height - 24) * width);
    for (let y = 24; y < height - 24; y++) {
      const start = y * width;
      second.set(reference.values.subarray(start, start + 24), start);
      second.set(reference.values.subarray(start + width - 24, start + width), start + width - 24);
    }
  }
  return { ...firstPage, id: crypto.randomUUID(), pixels: grayPixels(matched >= 4 ? second : brightest) };
}

function grayPixels(gray) {
  const rgba = new Uint8ClampedArray(gray.length * 4);
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    rgba[p] = rgba[p + 1] = rgba[p + 2] = gray[i];
    rgba[p + 3] = 255;
  }
  return rgba;
}
