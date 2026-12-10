import { contentPoseCandidates } from './content-registration.js';
import { pageTransform } from './markerless-registration.js';
import { toGrayImage } from './omr-image.js';
import { pageRingCandidates } from './profile-authoring.js';
import { project } from './projective.js';
import { glyphs, isolatedDigitBank, outlines } from './psa-mc/raster.js';
import { discoverFeatures } from './psa-mc/structure.js';
import { pageScale, rectifiedRegion } from './psa-nr-discovery.js';

function pagePoints(page) {
  return [{ x: 0, y: 0 }, { x: page.width, y: 0 },
    { x: page.width, y: page.height }, { x: 0, y: page.height }];
}

function choiceSites(profile) {
  return profile.components.flatMap(block => block.items.flatMap(item =>
    item.kind === 'mc' ? item.choices : item.slots.flatMap(slot => slot.choices)));
}

export function proposeScannerKeyCorners(keyImage, studentProfile, diagnostic = {}) {
  const page = keyImage.pdfPage ?? (keyImage.width > keyImage.height ? { width: 792, height: 612 } : { width: 612, height: 792 });
  const seed = pageTransform(page, keyImage.pdfCorners);
  if (!seed) {diagnostic.status='invalid-transform';return null;}
  const gray = toGrayImage(keyImage);
  const observed = pageRingCandidates(gray, seed, page, {
    minRadius: 1.4, maxRadius: 11, markedCenters: true, printedCenters: true, fineOutlines: true, limit: 800,
  });
  const sites = choiceSites(studentProfile);
  const supported = contentPoseCandidates(studentProfile, observed, { scannerKey: true }).filter(({ transform }) =>
    sites.every(({ x, y, radius }) => {
      const point = project(transform, x, y);
      return point && point.x >= radius && point.y >= radius && point.x <= page.width - radius && point.y <= page.height - radius;
    }));
  diagnostic.outlines=observed.length;diagnostic.sites=sites.length;diagnostic.candidates=supported.length;
  const [best, ...others] = supported;
  if (!best) {diagnostic.status='no-supported-pose';return null;}
  const ambiguous = others.some(candidate => candidate.score >= .94 * best.score && sites.some(({ x, y, radius }) => {
    const a = project(best.transform, x, y);
    const b = project(candidate.transform, x, y);
    return Math.hypot(a.x - b.x, a.y - b.y) > .75 * radius;
  }));
  if (ambiguous) {diagnostic.status='ambiguous-pose';return null;}
  diagnostic.status='proposed';diagnostic.score=best.score;
  return pagePoints(studentProfile.page).map(({ x, y }) => {
    const point = project(best.transform, x, y);
    return project(seed, point.x, point.y);
  });
}

// Match printed numbers independently of the student layout used for
// registration. The filled bubble is usable as an outline witness because
// only positions and printed question numbers enter this check.
export async function verifyScannerKeyNumbering(image, profile, corners) {
  const blocks = profile.components.filter(({ kind }) => kind === 'mc');
  if (!blocks.length) return false;
  const matrix = pageTransform(profile.page, corners);
  if (!matrix) return false;
  const bank = await isolatedDigitBank();
  if (!bank) return false;
  const { pixels, width, height } = rectifiedRegion(image, matrix, { x: 0, y: 0, ...profile.page }, pageScale);
  const radii = blocks.flatMap(({ items }) => items.flatMap(({ choices }) => choices.map(choice => choice.radius * pageScale)));
  const points = outlines(pixels, width, height, {
    marked: true, minRadius: Math.min(...radii) * .67, maxRadius: Math.max(...radii) * 1.45,
  });
  if (points.length > 900) return false;
  const { rows } = discoverFeatures(points, glyphs(pixels, width, height, bank));
  const numbered = rows.filter(row => Number.isSafeInteger(row.number) &&
    row.observed.filter(Boolean).length >= row.points.length - 1);
  const matched = new Set();
  const identities = new Set();
  for (const { items } of blocks) {
    const observed = [];
    for (const { id, choices } of items) {
      const identity = /^MC([1-9][0-9]*)$/.exec(id);
      if (!identity) return false;
      const expected = Number(identity[1]);
      identities.add(expected);
      const fits = numbered.filter(row => row.points.length === choices.length &&
        choices.every(({ x, y }, i) => Math.hypot(x - row.points[i][0] / pageScale, y - row.points[i][1] / pageScale) <= 4));
      if (fits.length > 1 || fits.some(row => row.number !== expected || matched.has(row))) return false;
      if (fits[0]) matched.add(fits[0]);
      observed.push(Boolean(fits[0]));
    }
    if (observed.filter(Boolean).length < Math.ceil(.80 * items.length) ||
        observed.some((value, i) => !value && !(observed[i - 1] && observed[i + 1]))) return false;
  }
  return !numbered.some(row => row.observed.every(Boolean) && identities.has(row.number) && !matched.has(row));
}
