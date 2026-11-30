import {guidedObservations,guidedGlobalFit,guidedBlockFits,applyGuidedTransform,deformableAffineFit,deformableBlockFits,deformableMcFits,regionalNrFits} from './completed-structure.js';
import {proposeContentPoses} from './content-registration.js';
import {fitDocumentTextPose,corroborateDocumentPose} from './document-semantics.js';
import { checkPrintedLandmarks,fitPrintedPose,inspectDocumentIdentity } from './printed-landmarks.js';
import {inspectSemanticIdentity} from './semantic-registration.js';
import { cross, fitProjective, fitProjectiveSamples, invertProjective, project } from './projective.js';
import { grayAt, quantile, toGrayImage } from './omr-image.js';
import { refineMcBlock } from './block-refinement.js';
import { refineNrBlockAdvisory } from './nr-registration-advice.js';
import { observeOutlines, outlinePoseProposals } from './bubble-registration.js';

export const markerlessThresholdVersion = 'batch-geometry-v7-semantic';
const registrationStrategy = 'markerless';
const outlineAdjustments = [[1, 0], [.86, 0], [1.16, 0], [1, -.14], [1, .14]];
const minimumPageSideRatio = .22;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const failure = (reason, detail = {}) => ({
  status: 'retake', strategy: registrationStrategy, reasons: [reason], ...detail,
});
const pagePoints = ({ width, height }) => [
  { x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height },
];

function convexHull(points) {
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  const boundary = (values) => {
    const result = [];
    for (const value of values) {
      while (result.length >= 2 && cross(result.at(-2), result.at(-1), value) <= 0) result.pop();
      result.push(value);
    }
    return result.slice(0, -1);
  };
  return [...boundary(points), ...boundary(points.reverse())];
}

function quadrilateral(points) {
  const corners = convexHull(points);
  while (corners.length > 4) {
    let leastCorner = 0;
    let lowest = Infinity;
    for (let index = 0; index < corners.length; index++) {
      const a = corners[(index + corners.length - 1) % corners.length];
      const b = corners[index];
      const c = corners[(index + 1) % corners.length];
      const height = Math.abs(cross(a, b, c)) / distance(a, c);
      if (height < lowest) { lowest = height; leastCorner = index; }
    }
    corners.splice(leastCorner, 1);
  }
  if (corners.length !== 4) return null;
  const first = corners.reduce((best, point, index) =>
    point.x + point.y < corners[best].x + corners[best].y ? index : best, 0);
  return [...corners.slice(first), ...corners.slice(0, first)];
}

function plausible(corners, image, mirrored = false, virtual = false) {
  if (!Array.isArray(corners) || corners.length !== 4 || corners.some((point) => !point ||
      !Number.isFinite(point.x) || !Number.isFinite(point.y) || (!virtual &&
      (point.x < -1 || point.y < -1 || point.x > image.width || point.y > image.height)))) return false;
  const lengths = corners.map((point, index) => distance(point, corners[(index + 1) % 4]));
  if (Math.min(...lengths) < Math.min(image.width, image.height) * minimumPageSideRatio ||
      Math.max(...lengths) / Math.min(...lengths) > 3.65) return false;
  const sign = mirrored ? -1 : 1;
  return corners.every((point, index) =>
    sign * cross(point, corners[(index + 1) % 4], corners[(index + 2) % 4]) >
      lengths[index] * lengths[(index + 1) % 4] * .18);
}

function nativeEdge(gray, start, end, coarseStep, minimumContrast) {
  const length = distance(start, end);
  const along = { x: (end.x - start.x) / length, y: (end.y - start.y) / length };
  const inward = { x: -along.y, y: along.x };
  const search = Math.max(5, 3 * coarseStep);
  const samples = [];
  for (let index = 3; index <= 37; index++) {
    const t = index / 40;
    const x = start.x + t * (end.x - start.x);
    const y = start.y + t * (end.y - start.y);
    const at = (offset) => grayAt(gray, x + offset * inward.x, y + offset * inward.y);
    let best = { contrast: minimumContrast, offset: 0 };
    for (let offset = -search; offset <= search; offset += .5) {
      const contrast = at(offset + 1.25) - at(offset - 1.25);
      if (contrast > best.contrast) best = { contrast, offset };
    }
    if (best.contrast > minimumContrast) samples.push({ t, ...best });
  }
  if (samples.length < 22) return null;

  // A median slope and intercept give a stable first fit in the presence of
  // dark print, shadows and background texture crossing the search band.
  const slopes = samples.flatMap((first, index) => samples.slice(index + 1)
    .filter((second) => second.t - first.t >= .16)
    .map((second) => (second.offset - first.offset) / (second.t - first.t)));
  const slope = quantile(slopes, .5);
  const offset = quantile(samples.map((sample) => sample.offset - sample.t * slope), .5);
  const inliers = samples.filter((sample) => Math.abs(sample.offset - offset - sample.t * slope) <= 1.3);
  if (inliers.length < 20 || inliers.at(-1).t - inliers[0].t < .60 ||
      Math.max(Math.abs(offset), Math.abs(offset + slope)) > search) return null;
  const point = (p, d) => ({ x: p.x + inward.x * d, y: p.y + inward.y * d });
  return [point(start, offset), point(end, offset + slope)];
}

function intersectEdges(first, second) {
  const [a, b] = first;
  const [c, d] = second;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const denominator = dx * (d.y - c.y) - dy * (d.x - c.x);
  if (Math.abs(denominator) < 1e-8) return null;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / denominator;
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function refinePageEdges(gray, corners, coarseStep, minimumContrast = 24) {
  const edges = corners.map((point, index) => nativeEdge(gray, point, corners[(index + 1) % 4], coarseStep, minimumContrast));
  if (edges.some((edge) => !edge)) return corners;
  const refined = edges.map((edge, index) => intersectEdges(edges[(index + 3) % 4], edge));
  return plausible(refined, gray) && refined.every((point, index) => distance(point, corners[index]) <= 6 * coarseStep)
    ? refined : corners;
}

function pageCorners(gray, weakEdge = false) {
  const { width, height } = gray;
  const step = Math.max(1, Math.ceil(Math.max(width, height) / 550));
  const w = Math.floor((width - 1) / step) + 1;
  const h = Math.floor((height - 1) / step) + 1;
  const values = new Uint8Array(w * h);
  const probes = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const value = gray.values[y * step * width + x * step];
      values[y * w + x] = value;
      if (x % 5 === 0 && y % 5 === 0) probes.push(value);
    }
  }
  const ink = quantile(probes, .10);
  const paper = quantile(probes, .84);
  if (paper < 110) return null;
  // A raster of the blank or a flat scanner image can fill the entire frame.
  const corners = [
    { x: 0, y: 0 }, { x: width - 1, y: 0 },
    { x: width - 1, y: height - 1 }, { x: 0, y: height - 1 },
  ];
  const frameBackground = corners.map(({ x, y }) => gray.values[y * width + x]);
  const filledFrame = frameBackground.every((level) => level > paper - 28);
  const outside = quantile(frameBackground, .50);
  if (weakEdge && paper - outside < 5) return null;
  const cutoff = weakEdge ? (outside + paper) / 2 : Math.max(89, Math.min(paper - 15, (ink + paper) / 2));

  const queue = new Int32Array(values.length);
  const visited = new Uint8Array(values.length);
  let count;
  function enqueue(index) {
    if (visited[index] || values[index] < cutoff) return;
    visited[index] = 1;
    queue[count++] = index;
  }
  let widest = 0;
  let second = 0;
  let left = [];
  let right = [];
  for (let start = 0; start < values.length; start++) {
    if (visited[start] || values[start] < cutoff) continue;
    count = 0;
    enqueue(start);
    for (let head = 0; head < count; head++) {
      const index = queue[head];
      const x = index % w;
      const y = Math.floor(index / w);
      if (x > 0) enqueue(index - 1);
      if (x < w - 1) enqueue(index + 1);
      if (y > 0) enqueue(index - w);
      if (y < h - 1) enqueue(index + w);
    }
    if (count <= widest) { second = Math.max(second, count); continue; }
    second = widest;
    widest = count;
    left = new Int32Array(h).fill(w);
    right = new Int32Array(h).fill(-1);
    for (let index = 0; index < count; index++) {
      const x = queue[index] % w;
      const y = Math.floor(queue[index] / w);
      left[y] = Math.min(left[y], x);
      right[y] = Math.max(right[y], x);
    }
  }
  if (widest < values.length * .21 || second > widest * .62) return null;
  if (!weakEdge && filledFrame && widest >= values.length * .78) return corners;

  const outline = [];
  for (let y = 0; y < h; y++) {
    if (right[y] === -1) continue;
    outline.push({ x: left[y] * step, y: y * step }, { x: right[y] * step, y: y * step });
  }
  const proposed = quadrilateral(outline);
  return plausible(proposed, gray) ? refinePageEdges(gray, proposed, step, weakEdge ? 4 : 24) : null;
}

function preferredPageCorners(gray) {
  const measured = pageCorners(gray);
  if (measured?.[0].x !== 0 || measured[0].y !== 0 ||
      measured[2].x !== gray.width - 1 || measured[2].y !== gray.height - 1) return measured;
  // A pale desk can look like paper at the photo corners. Prefer a physical
  // boundary over the full-frame assumption only when all four edges agree.
  const faint = pageCorners(gray, true);
  const step = Math.max(1, Math.ceil(Math.max(gray.width, gray.height) / 550));
  return faint?.every((point, index) => nativeEdge(gray, point, faint[(index + 1) % 4], step, 4))
    ? faint : measured;
}

export function proposePageCorners(image) {
  return preferredPageCorners(toGrayImage(image));
}

export function proposeWeakPageCorners(image) {
  return pageCorners(toGrayImage(image), true);
}

export function pageTransform(page, corners) {
  return fitProjective(pagePoints(page), corners);
}

const subcellOffsets = [.17, .5, .83];

function sampleInk(gray, matrix, bounds, rows, columns, offsets, dx = 0, dy = 0) {
  const values = [];
  // Integrate ink across each descriptor cell. A single raster sample can
  // flip when a thin printed stroke moves between PDF renderers.
  const cellWidth = bounds.width / columns;
  const cellHeight = bounds.height / rows;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let total = 0;
      for (const oy of offsets) {
        for (const ox of offsets) {
          const point = project(matrix,
            bounds.x + dx + (column + ox) * cellWidth,
            bounds.y + dy + (row + oy) * cellHeight);
          const sample = point ? grayAt(gray, point.x, point.y) : NaN;
          if (!Number.isFinite(sample)) return null;
          total += sample;
        }
      }
      values.push(total / offsets.length ** 2);
    }
  }
  return values;
}

function quantizeInk(values, darkPercentile) {
  if (!values) return null;
  const bright = quantile(values, .82);
  const dark = quantile(values, darkPercentile);
  if (bright - dark < 32) return null;
  return values.map((value) => Math.round(15 * Math.max(0, Math.min(1, (bright - value) / (bright - dark)))));
}

function featureSamples(gray, matrix, bounds, dx = 0, dy = 0) {
  const ink = quantizeInk(sampleInk(gray, matrix, bounds, 12, 12, subcellOffsets, dx, dy), .12);
  if (!ink) return null;
  const samples = ink.map((value) => value / 15);
  const area = samples.filter((value) => value >= .5).length;
  return area >= 14 && area <= 120 ? samples : null;
}

// Compatibility helper for existing calibration tools. Registration does not use
// printed text or any pixels outside the selected response blocks for identity.
export function capturePrintedFeatures(image, pageToSource, regions) {
  const gray = toGrayImage(image);
  return regions.map((region, index) => {
    const { id, bounds = region } = region;
    const samples = featureSamples(gray, pageToSource, bounds);
    if (!samples) throw new TypeError(`Printed feature ${index + 1} needs contrasting, fixed printed ink and background.`);
    return { id: id ?? `feature-${index + 1}`, bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, samples };
  });
}

const outlineDirections = Array.from({ length: 12 }, (_, index) => {
  const angle = index * Math.PI / 6;
  return [Math.cos(angle), Math.sin(angle)];
});

function outlineSupport(gray, transform, { x, y, radius }) {
  let sectors = 0;
  for (const [dx, dy] of outlineDirections) {
    function sample(scale) {
      const point = project(transform, x + dx * radius * scale, y + dy * radius * scale);
      return point ? grayAt(gray, point.x, point.y) : NaN;
    }
    if (sample(1.55) - Math.min(sample(.88), sample(1.02), sample(1.16)) >= 26) sectors++;
  }
  return sectors;
}

const choicesFor = (item) => item.kind === 'mc' ? item.choices : item.slots.flatMap(({ choices }) => choices);
const supportCount = (choices, support) => choices.filter((choice) => support.get(choice) >= 8).length;

function averagePoint(points) {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };
}

function perpendicular(first, last) {
  const span = distance(first, last);
  if (span < 1) return null;
  return { x: (first.y - last.y) / span, y: (last.x - first.x) / span };
}

const position = (point, axis) => point.x * axis.x + point.y * axis.y;

function outlineCenter(gray, transform, choice) {
  const { x, y, radius } = choice;
  function at(dx, dy) {
    const point = project(transform, x + radius * dx, y + radius * dy);
    return point ? grayAt(gray, point.x, point.y) : NaN;
  }
  const background = quantile(outlineDirections.map(([dx, dy]) => at(dx * 1.63, dy * 1.63)).filter(Number.isFinite), .65);
  // An empty hole is a useful witness. Filled answers and ambiguous damage
  // keep using positional support and the existing mark/review path.
  if (!(background - at(0, 0) < 30)) return null;
  const ink = [];
  let total = 0;
  let sumX = 0;
  let sumY = 0;
  for (let row = -9; row <= 9; row++) {
    for (let column = -9; column <= 9; column++) {
      const dx = column / 6;
      const dy = row / 6;
      if (Math.hypot(dx, dy) > 1.52) continue;
      const contrast = background - at(dx, dy);
      const weight = Math.max(0, Math.min(1, (contrast - 26) / 80));
      if (!Number.isFinite(weight) || weight === 0) continue;
      ink.push({ dx, dy, weight });
      total += weight;
      sumX += dx * weight;
      sumY += dy * weight;
    }
  }
  if (total < 12 || total > 114) return null;
  const dx = sumX / total;
  const dy = sumY / total;
  const meanRadius = ink.reduce((sum, cell) => sum + Math.hypot(cell.dx - dx, cell.dy - dy) * cell.weight, 0) / total;
  if (meanRadius < .74 || meanRadius > 1.25) return null;
  const deviation = ink.reduce((sum, cell) =>
    sum + Math.abs(Math.hypot(cell.dx - dx, cell.dy - dy) - meanRadius) * cell.weight, 0) / total;
  if (deviation > .22) return null;
  const center = { x: x + dx * radius, y: y + dy * radius, radius };
  return outlineSupport(gray, transform, center) >= 9 ? center : null;
}

function recurringLanes(band) {
  if (!band) return [];
  const axis = { x: -band.axis.y, y: band.axis.x };
  const entries = band.groups.flatMap(({ choices }, row) =>
    choices.map((choice) => ({ choice, row, at: position(choice, axis) }))).sort((a, b) => a.at - b.at);
  const lanes = [];
  for (const { choice, row, at } of entries) {
    const latest = lanes.at(-1);
    if (latest && Math.abs(at - latest.at) <= choice.radius * .90 && !latest.rows.has(row)) {
      latest.choices.push(choice);
      latest.rows.add(row);
      latest.at = position(averagePoint(latest.choices), axis);
    } else lanes.push({ at, rows: new Set([row]), choices: [choice] });
  }
  return lanes;
}

function numericalBands(item) {
  const first = averagePoint(item.slots[0].choices);
  const last = averagePoint(item.slots.at(-1).choices);
  const axis = perpendicular(first, last);
  if (!axis) return null;
  const ordered = item.slots.flatMap(({ choices }, slot) =>
    choices.map((choice) => ({ choice, slot, at: position(choice, axis) }))).sort((a, b) => a.at - b.at);
  const grouped = [];
  for (const { choice, slot, at } of ordered) {
    const previous = grouped.at(-1);
    if (previous && Math.abs(at - previous.at) <= choice.radius * .9 && !previous.slots.has(slot)) {
      previous.slots.add(slot);
      previous.choices.push(choice);
      previous.at = position(averagePoint(previous.choices), axis);
    } else grouped.push({ at, slots: new Set([slot]), choices: [choice] });
  }
  return { axis, groups: grouped };
}

function multipleChoiceBands(items) {
  const widest = [...items].sort((a, b) => b.choices.length - a.choices.length)[0].choices;
  let endpoints = [widest[0], widest[1]];
  for (const first of widest) {
    for (const last of widest) {
      if (distance(first, last) > distance(...endpoints)) endpoints = [first, last];
    }
  }
  const axis = perpendicular(...endpoints);
  if (!axis) return null;
  const groups = items.map(({ choices }) => ({ choices, at: position(averagePoint(choices), axis) }));
  groups.sort((a, b) => a.at - b.at);
  return { axis, groups };
}

function extraRows(gray, transform, band, bounds, expectedChoices, neighbors, page) {
  if (!band) return 0;
  const { axis, groups } = band;
  // Use only repeated, enrolled rows to estimate pitch. A decimal in just one
  // position does not establish a row or a guard region.
  const rows = groups.filter(({ choices }) => choices.length >= 2);
  const spacing = rows.slice(1).map((row, index) => row.at - rows[index].at);
  const pitch = quantile(spacing, .5);
  if (!Number.isFinite(pitch) || pitch <= .5) return 0;
  const proposals = [
    { row: rows[0], offsets: [-spacing[0], -.80 * spacing[0], -1.20 * spacing[0]], extension: true },
    { row: rows.at(-1), offsets: [spacing.at(-1), .80 * spacing.at(-1), 1.20 * spacing.at(-1)], extension: true },
  ];
  for (const [index, gap] of spacing.entries()) {
    proposals.push({ row: rows[index], offsets: [gap / 2] });
    if (gap >= pitch * 1.75) proposals.push({ row: rows[index], offsets: [pitch] });
  }
  return proposals.filter(({ row, offsets, extension }) => offsets.some((delta) => {
    const shifted = row.choices.map(({ x, y, radius }) => ({ x: x + delta * axis.x, y: y + delta * axis.y, radius }));
    const eligible = shifted.filter(({ x, y, radius }) => {
      const margin = 1.6 * radius;
      const frame = extension ? { x: 0, y: 0, width: page.width, height: page.height } : bounds;
      const overlapsNeighbor = neighbors.some((region) => x + margin > region.x && x - margin < region.x + region.width &&
        y + margin > region.y && y - margin < region.y + region.height);
      return !overlapsNeighbor && x - margin >= frame.x && x + margin <= frame.x + frame.width &&
        y - margin >= frame.y && y + margin <= frame.y + frame.height &&
        expectedChoices.every((other) => Math.hypot(x - other.x, y - other.y) > 1.15 * (radius + other.radius));
    });
    const matching = eligible.filter((choice) => outlineSupport(gray, transform, choice) >= (extension ? 10 : 8)).length;
    return matching >= Math.max(2, Math.ceil(row.choices.length * .70));
  })).length;
}

function spacingDifferences(groups, centers) {
  return groups.flatMap(({ choices }) => {
    if (choices.length < 2) return [];
    const axis = perpendicular(choices[0], choices.at(-1));
    if (!axis) return [];
    const along = { x: -axis.y, y: axis.x };
    const ordered = [...choices].sort((a, b) => position(a, along) - position(b, along));
    return ordered.slice(1).flatMap((b, index) => {
      const a = ordered[index];
      if (!centers.get(a) || !centers.get(b)) return [];
      const radius = (a.radius + b.radius) / 2;
      return [{a,b,difference:Math.abs(distance(a, b) - distance(centers.get(a), centers.get(b))) / radius}];
    });
  });
}

function blockGeometry(gray, profile, block, transform, detailed=false) {
  const choices = block.items.flatMap(choicesFor);
  const support = new Map(choices.map((choice) => [choice, outlineSupport(gray, transform, choice)]));
  const supported = supportCount(choices, support);
  const neighbors = profile.components.filter((component) => component !== block).map(({ bounds }) => bounds);
  let missingRows = 0;
  let missingSlots = 0;
  let missingColumns = 0;
  let excess = 0;
  const spacingGroups = [];
  if (block.kind === 'mc') {
    const band = multipleChoiceBands(block.items);
    missingRows = block.items.filter(({ choices: row }) => supportCount(row, support) < Math.ceil(row.length / 2)).length;
    missingColumns = recurringLanes(band).filter(({ choices: lane }) => lane.length >= 2 &&
      supportCount(lane, support) < Math.ceil(lane.length / 2)).length;
    excess = extraRows(gray, transform, band, block.bounds, choices, neighbors, profile.page);
    spacingGroups.push(...block.items);
  } else {
    for (const item of block.items) {
      missingSlots += item.slots.filter(({ choices: slot }) => supportCount(slot, support) < Math.ceil(slot.length * .65)).length;
      const band = numericalBands(item);
      if (band) {
        missingRows += band.groups.filter(({ choices: row }) => row.length >= 2 &&
          supportCount(row, support) < Math.ceil(row.length / 2)).length;
      }
      const bounds = block.items.length === 1 ? block.bounds : item.bounds;
      const siblingBounds = block.items.filter((other) => other !== item).map(({ bounds: region }) => region);
      excess += extraRows(gray, transform, band, bounds, choices, [...neighbors, ...siblingBounds], profile.page);
      spacingGroups.push(...item.slots, ...(band?.groups ?? []));
    }
  }
  const basic = supported >= Math.ceil(choices.length * .70) && !missingRows && !missingSlots && !missingColumns && !excess;
  const centers = basic ? new Map(choices.map((choice) => [choice, outlineCenter(gray, transform, choice)])) : new Map();
  const differences=basic?spacingDifferences(spacingGroups,centers):[];
  const spacingMismatch = basic && (differences.filter(({difference})=>difference>=.48).length>=2 || differences.some(({difference})=>difference>=.80));
  const spacingSites=detailed&&spacingMismatch?new Set(differences.filter(d=>d.difference>=.48).flatMap(d=>[d.a,d.b])):null;
  const relocatedChoices = basic ? choices.filter((choice) => support.get(choice) < 8 && centers.get(choice) &&
    distance(choice, centers.get(choice)) >= .65 * choice.radius).length : 0;
  return {
    id: block.id, checked: choices.length, supported, missingRows, missingSlots, missingColumns, extraRows: excess,
    spacingMismatch, relocatedChoices, verified: basic && !spacingMismatch && !relocatedChoices,
    ...(detailed?{inFrame:containsBlock(gray,block,transform),sites:block.items.flatMap(item=>(item.kind==='mc'?[{choices:item.choices}]:item.slots).flatMap((slot,column)=>slot.choices.map(choice=>{const center=centers.get(choice);return {item:item.id,column:column+1,symbol:choice.symbol,x:choice.x,y:choice.y,radius:choice.radius,sectors:support.get(choice),requiredSectors:8,displacement:center?distance(choice,center):null,weak:support.get(choice)<8,spacingSuspect:spacingSites?.has(choice)??false};})))}:{}),
  };
}

function containsBlock(gray, { bounds }, transform) {
  const { x, y, width, height } = bounds;
  return [[x, y], [x + width, y], [x + width, y + height], [x, y + height]].every(([u, v]) => {
    const p = project(transform, u, v);
    return p && Number.isFinite(grayAt(gray, p.x, p.y));
  });
}

function inspectPose(gray, profile, pageToSource, mirrored, corners, refined, detailed=false) {
  const sourceToPage = pageToSource && invertProjective(pageToSource);
  if (!sourceToPage) return null;
  const matrices = profile.components.map((block) => refined?.find(({ id }) => id === block.id)?.matrix ?? pageToSource);
  const blocks = profile.components.map((block, index) => blockGeometry(gray, profile, block, matrices[index],detailed));
  const total = (key) => blocks.reduce((sum, block) => sum + block[key], 0);
  const checked = total('checked');
  const supported = total('supported');
  const inFrame = profile.components.every((block, index) => containsBlock(gray, block, matrices[index]));
  const geometry = { checked, supported, verified: inFrame && blocks.every(({ verified }) => verified), blocks };
  return {
    pageToSource, sourceToPage, inFrame, geometry, mirrored, corners, refined,
    score: supported / checked,
  };
}

// Enrollment uses its exact confirmed pose, not a new orientation inference.
export function inspectEnrollmentGeometry(gray,profile,matrix,corners){
 return inspectPose(gray,profile,matrix,false,corners,undefined,true)?.geometry??{verified:false,blocks:[]};
}
function refineCornerPose(gray, profile, pose) {
  if (!pose.inFrame) return null;
  const allChoices = profile.components.flatMap(({ items }) => items.flatMap(choicesFor));
  const refined = [];
  for (const [index, block] of profile.components.entries()) {
    if (pose.geometry.blocks[index].verified) continue;
    const fit = refineMcBlock(gray, pose.pageToSource, profile.page, block, allChoices);
    if (!fit) return null;
    const matrix = pose.pageToSource.map((coefficient, index, base) =>
      index % 3 === 2 ? coefficient + base[index - 2] * fit.dx + base[index - 1] * fit.dy : coefficient);
    refined.push({ id: block.id, matrix, itemIds: block.items.map(({ id }) => id), ...fit });
  }
  // One displaced block on an otherwise aligned sheet can be a different
  // printed layout. Require corrections corroborated in separate blocks.
  return refined.length >= 2 ? inspectPose(gray, profile, pose.pageToSource, pose.mirrored, pose.corners, refined) : null;
}

// New recovery requires confirmed blank-derived digit evidence, reserved print
// correspondences and the original complete response-geometry verification.
function recoverPrintedPose(gray,profile,pose){
 if(!profile.semanticReferences?.length||!pose?.pageToSource)return null;
 const fit=fitPrintedPose(gray,profile,pose.pageToSource);if(!fit)return null;
 const corners=pagePoints(profile.page).map(p=>project(fit.matrix,p.x,p.y));
 if(!stableOutlineProjection(profile.page,fit.matrix,corners,gray,pose.mirrored,fit)||corners.some((p,i)=>distance(p,pose.corners[i])>Math.min(gray.width,gray.height)*.024))return null;
 const result=inspectPose(gray,profile,fit.matrix,pose.mirrored,corners);
 if(!result?.geometry.verified)return null;
 const semanticIdentity=inspectSemanticIdentity(gray,profile,result);
 return {...result,semanticIdentity,virtual:!plausible(corners,gray,pose.mirrored),semanticFit:{...fit,matrix:undefined}};
}
// Local NR corrections remain advisory; a corroborated global pose does not grant a local correction authority.
function diagnoseNrOffsets(gray,profile,pose){
 if(!pose?.inFrame||pose.mirrored||!pose.pageToSource)return undefined;
 const choices=profile.components.flatMap(b=>b.items.flatMap(choicesFor));
 const eligible=profile.components.filter((b,i)=>b.kind==='nr'&&!pose.geometry.blocks[i]?.verified);
 const proposals=[];
 for(const block of eligible.slice(0,3)){
  try{
   const fit=refineNrBlockAdvisory(gray,pose.pageToSource,profile.page,block,choices);
   if(!fit)continue;
   const matrix=pose.pageToSource.map((v,i,m)=>i%3===2?v+m[i-2]*fit.dx+m[i-1]*fit.dy:v);
   const geometry=blockGeometry(gray,profile,block,matrix);
   if(containsBlock(gray,block,matrix)&&geometry.verified){
     const identity=inspectSemanticIdentity(gray,{...profile,semanticReferences:(profile.semanticReferences??[]).filter(r=>r.blockId===block.id)},{pageToSource:pose.pageToSource,refined:[{id:block.id,matrix}]});
     proposals.push({id:block.id,itemIds:block.items.map(i=>i.id),...fit,geometryVerifiedLocally:true,semanticIdentity:identity.status});
   }
  }catch{/* Optional diagnostics cannot interrupt or authorize recognition. */}
 }
 return {diagnosticOnly:true,identity:'unverified',attempted:Math.min(3,eligible.length),proposals};
}
function rotations(corners) {
  return corners.map((_, index) => [...corners.slice(index), ...corners.slice(0, index)]);
}

function measureHypotheses(gray, profile, measured, manual, proposeTransform) {
  const reflected = [measured[0], measured[3], measured[2], measured[1]];
  const direct = manual ? [measured] : rotations(measured);
  const mirrorVariants = manual ? [reflected] : rotations(reflected);
  return [
    ...direct.map((quad) => proposeTransform(gray, profile, quad, false)),
    ...mirrorVariants.map((quad) => proposeTransform(gray, profile, quad, true)),
  ].filter(Boolean).sort((a, b) => b.score - a.score);
}

function edgePose(gray, profile, corners, mirrored) {
  return inspectPose(gray, profile, pageTransform(profile.page, corners), mirrored, corners);
}

function bubblePose(gray, profile, corners, mirrored, provisional = false) {
  const seed = pageTransform(profile.page, corners);
  if (!seed) return null;
  const observed = [];
  for (const block of profile.components) {
    const choices = block.items.flatMap(choicesFor);
    const interval = Math.max(1, Math.floor(choices.length / 24));
    for (const [index, choice] of choices.entries()) {
      if (index % interval !== 0) continue;
      const center = outlineCenter(gray, seed, choice);
      if (!center || distance(center, choice) > .62 * choice.radius) continue;
      const actual = project(seed, center.x, center.y);
      if (actual) observed.push({ choice, actual });
    }
  }
  const sources = observed.map(({ choice }) => choice);
  if (sources.length < 12 || Math.max(...sources.map(({ x }) => x)) - Math.min(...sources.map(({ x }) => x)) < profile.page.width * .27 ||
      Math.max(...sources.map(({ y }) => y)) - Math.min(...sources.map(({ y }) => y)) < profile.page.height * .27) return null;
  const fit = observed.filter((_, i) => i % 3 !== 0);
  const hold = observed.filter((_, i) => i % 3 === 0);
  const transform = fitProjectiveSamples(fit.map(({ choice }) => choice), fit.map(({ actual }) => actual));
  const inverse = transform && invertProjective(transform);
  if (!inverse) return null;
  const residual = hold.map(({ choice, actual }) => {
    const point = project(inverse, actual.x, actual.y);
    return point ? distance(point, choice) / choice.radius : Infinity;
  });
  if (quantile(residual, .80) > .29 || Math.max(...residual) > .72) return null;
  const adjusted = pagePoints(profile.page).map(({ x, y }) => project(transform, x, y));
  if (!plausible(adjusted, gray, mirrored, provisional) ||
      adjusted.some((point, index) => distance(point, corners[index]) > Math.min(gray.width, gray.height) * .024)) return null;
  const result = inspectPose(gray, profile, transform, mirrored, adjusted);
  const coverage = (points) => {
    const axes = (axis) => points.map(({ choice }) => choice[axis]);
    return { width: (Math.max(...axes('x')) - Math.min(...axes('x'))) / profile.page.width,
      height: (Math.max(...axes('y')) - Math.min(...axes('y'))) / profile.page.height };
  };
  return result && { ...result, witnesses: { fit: fit.length, heldOut: hold.length,
    maxHeldOutErrorInRadii: Math.max(...residual), fitCoverage: coverage(fit), heldOutCoverage: coverage(hold) } };
}

export function checkProvisionalBlankPose(gray, profile, corners) {
  const pose = bubblePose(gray, profile, corners, false, true);
  if (!pose || !stableOutlineProjection(profile.page, pose.pageToSource, pose.corners, gray, false, pose.witnesses)) {
    return { discarded: { reason: 'insufficient-held-out-outline-fit' } };
  }
  const fit = { transform: pose.pageToSource, corners: pose.corners, witnesses: pose.witnesses, blocks: pose.geometry.blocks };
  if (!pose.geometry.verified) return { discarded: { ...fit, reason: pose.inFrame ? 'response-geometry' : 'clipped-content' } };
  return fit;
}

function photoBounds(points) {
  return {
    left: Math.min(...points.map(({ x }) => x)), right: Math.max(...points.map(({ x }) => x)),
    top: Math.min(...points.map(({ y }) => y)), bottom: Math.max(...points.map(({ y }) => y)),
  };
}

function responseBounds(profile, transform) {
  return photoBounds(profile.components.flatMap(({ bounds: { x, y, width, height } }) =>
    [[x, y], [x + width, y], [x + width, y + height], [x, y + height]]
      .map(([u, v]) => project(transform, u, v))));
}

function separateResponses(first, second) {
  return first.right < second.left || second.right < first.left ||
    first.bottom < second.top || second.bottom < first.top;
}

function cropGray(gray, { x, y, width, height }) {
  const values = new Uint8Array(width * height);
  for (let row = 0; row < height; row++) {
    const start = (y + row) * gray.width + x;
    values.set(gray.values.subarray(start, start + width), row * width);
  }
  return { values, width, height };
}

function additionalSheet(gray, profile, best, candidates) {
  const response = responseBounds(profile, best.pageToSource);
  if (candidates.some((candidate) => candidate !== best &&
      separateResponses(response, responseBounds(profile, candidate.pageToSource)))) return true;

  const paper = photoBounds(best.corners);
  if (paper.left <= 1 && paper.top <= 1 && paper.right >= gray.width - 2 && paper.bottom >= gray.height - 2) return false;
  // Look beyond the first response field. A crop may include the first
  // sheet's margins, but matching those cannot verify a second grid.
  const rectangles = [
    { x: 0, y: 0, width: Math.floor(response.left), height: gray.height },
    { x: Math.ceil(response.right), y: 0, width: gray.width - Math.ceil(response.right), height: gray.height },
    { x: 0, y: 0, width: gray.width, height: Math.floor(response.top) },
    { x: 0, y: Math.ceil(response.bottom), width: gray.width, height: gray.height - Math.ceil(response.bottom) },
  ];
  const minimum = Math.min(gray.width, gray.height) * minimumPageSideRatio;
  for (const rect of rectangles) {
    if (Math.min(rect.width, rect.height) < minimum) continue;
    const crop = cropGray(gray, rect);
    function verifies(transform, mirrored, checked = false) {
      const local = pagePoints(profile.page).map(({ x, y }) => project(transform, x, y));
      if (local.some((point) => !point)) return false;
      const corners = local.map(({ x, y }) => ({ x: x + rect.x, y: y + rect.y }));
      if (!plausible(corners, gray, mirrored)) return false;
      return checked || inspectPose(crop, profile, transform, mirrored, local)?.geometry.verified;
    }
    for (const weak of [false, true]) {
      const found = pageCorners(crop, weak);
      if (found && measureHypotheses(crop, profile, found, false, edgePose).some(({ pageToSource, mirrored, geometry }) =>
        geometry.verified && verifies(pageToSource, mirrored, true))) return true;
    }
    const outlines = observeOutlines(crop, profile.page);
    if (!outlines) continue;
    for (const [ratio, shear] of outlineAdjustments) {
      if (outlinePoseProposals(crop, profile, ratio, shear, outlines).some(({ transform, mirrored }) => verifies(transform, mirrored))) return true;
    }
  }
  return false;
}

function stableOutlineProjection(page, transform, corners, gray, mirrored, witnesses) {
  if (!plausible(corners, gray, mirrored, true) ||
      [witnesses.fitCoverage, witnesses.heldOutCoverage].some(({ width, height }) => width < .27 || height < .27)) return false;
  // A projective pole anywhere in the template means the visible fit cannot
  // be extrapolated safely to the complete page.
  const denominators = pagePoints(page).map(({ x, y }) => transform[6] * x + transform[7] * y + transform[8]);
  return denominators.every((denominator) => Math.abs(denominator) > 1e-8 && Math.sign(denominator) === Math.sign(denominators[0]));
}

function stages(corners, path, pose, orientation, responseGeometry, geometry, fit) {
  return {
    pagePose: { status: pose, path, corners: corners ?? [], ...fit },
    orientation: { status: orientation },
    responseGeometry: { status: responseGeometry, blocks: geometry?.blocks ?? [] },
  };
}

// Recovery is justified by independent distributed correspondences, not by
// a whole-sheet raster support percentage. It does not grant authorization.
export function resilientContentSeed(seed){
 const w=seed?.contentFit?.witnesses;
 return Boolean(seed?.inFrame&&w&&w.fit>=24&&w.heldOut>=24&&
  [w.fitCoverage,w.heldOutCoverage].every(c=>c&&c.width>=.75&&c.height>=.65)&&w.maxHeldOutErrorPt<=1.8);
}
export function compatibleCornerHypotheses(manual,automatic,width,height){
 return manual?.length===4&&automatic?.length===4&&manual.every((p,i)=>distance(p,automatic[i])<=.12*Math.hypot(width,height));
}
// Missing geometry may be recoverable for review only if independently
// enrolled digit identities corroborate the affected NR block. Structural
// contradictions still forbid any partial authorization.
export function partialGeometryCompatible(blocks,semantic){
 return blocks.some(b=>b.verified)&&blocks.some(b=>!b.verified)&&blocks.every(b=>{
  if(b.extraRows||b.relocatedChoices||b.spacingMismatch)return false;
  if(!b.missingRows&&!b.missingSlots&&!b.missingColumns)return true;
  return !b.verified&&semantic.blocks.some(s=>s.id===b.id&&s.status==='corroborated');
 });
}
function registerMarkerlessAttempt(image, profile, { corners, batch, allowPartialKey=false, allowPartialStudent=false, documentEvidence, orientationPrior } = {}) {
  if (batch?.profileId !== profile.id || batch?.revision !== profile.revision) {
    return failure('batch-not-confirmed', { diagnostics: stages(null, null, 'unchecked', 'unchecked', 'unchecked') });
  }
  const gray = toGrayImage(image);
  const measured = corners ?? preferredPageCorners(gray);
  let path = corners ? 'manual-corners' : 'page-boundary';
  let discardedOutline,discardedPrinted,contentRecovery,bestContent,contentSeeds=[],guidedRecovery=[],identityRejected;
  if (corners && !plausible(corners, gray)) {
    const mirrored = plausible(corners, gray, true);
    return failure(mirrored ? 'mirrored-registration' : 'page-corners', {
      canSetCorners: true, diagnostics: stages(corners, path, 'failed', mirrored ? 'mirrored' : 'unchecked', 'unchecked'),
    });
  }
  let candidates = measured ? measureHypotheses(gray, profile, measured, Boolean(corners), edgePose) : [];
  if(orientationPrior)candidates=candidates.filter(p=>!p.mirrored&&compatibleCornerHypotheses(orientationPrior,p.corners,gray.width,gray.height));
  let eligible = candidates.filter(({ geometry }) => geometry.verified);
  let documentFit;
  let textSeed;
  if(!eligible.length&&measured&&documentEvidence?.length){
    documentFit=fitDocumentTextPose(profile,documentEvidence,pageTransform(profile.page,measured));
    if(documentFit){
      const candidate=inspectPose(gray,profile,documentFit.matrix,false,measured);
      if(candidate?.inFrame){textSeed=candidate;candidates=[...candidates,candidate].sort((a,b)=>b.score-a.score);if(candidate.geometry.verified){const identity=inspectSemanticIdentity(gray,profile,candidate);if(!['uncertain','incompatible'].includes(identity.status)){eligible=[{...candidate,semanticIdentity:identity}];path='document-text-fit';}}}
    }
  }
  if (!eligible.length && profile.components.every(({ kind }) => kind === 'mc')) {
    const refined = candidates.map((pose) => refineCornerPose(gray, profile, pose))
      .filter((pose) => pose?.geometry.verified).sort((a, b) => b.score - a.score);
    if (refined.length) {
      path = corners ? 'manual-block-refinement' : 'corner-block-refinement';
      candidates = refined;
      eligible = refined;
    }
  }
  if(!eligible.length&&profile.semanticReferences?.length){
    // Preserve all existing orientation/geometry gates; new paths are attempted only
    // when the established direct candidates did not pass.
    // A failed outline score cannot rank print-feature hypotheses reliably. Examine the bounded set of page orientations.
    const recovered=candidates.map(p=>recoverPrintedPose(gray,profile,p)).filter(Boolean).sort((a,b)=>b.score-a.score);
    const conflict=recovered.find(p=>!p.mirrored&&['uncertain','incompatible'].includes(p.semanticIdentity.status));
    if(conflict)return failure('printed-symbol-conflict',{geometry:conflict.geometry,canSetCorners:true,diagnostics:{
      ...stages(conflict.corners,'printed-feature-fit','review','unchecked','verified',conflict.geometry,{virtual:conflict.virtual,printedFit:conflict.semanticFit}),
      semanticIdentity:conflict.semanticIdentity,semanticFit:conflict.semanticFit,
    }});
    const supported=recovered.filter(p=>p.semanticIdentity.status==='corroborated');
    if(supported.length){path='printed-feature-fit';candidates=supported;eligible=supported;}
    else if(recovered.length)discardedPrinted={status:'insufficient-semantic-evidence',fit:recovered[0].semanticFit,identity:recovered[0].semanticIdentity};

  }
  if(!eligible.length&&measured&&profile.components.filter(b=>b.kind==='nr').length>=2){
    // The physical boundary is a prior, not the printed coordinate system.
    // Examine plausible near-upright candidates; don't extrapolate a new paper
    // boundary from a compact top-loaded response field.
    const recovered=[];contentRecovery=[];
    // The text pose itself can seed the deformable stage when independently
    // witnessed bubble correspondences corroborate it; do not fabricate fit counts.
    const upright=candidates.filter(p=>!p.mirrored&&p!==textSeed).slice(0,2);
    for(const seed of [...(textSeed?[textSeed]:[]),...upright]){
      const proposals=proposeContentPoses(gray,profile,seed.pageToSource);
      for(const fit of proposals){
        const pose=inspectPose(gray,profile,fit.matrix,false,seed.corners);
        const evidence={transform:fit.matrix,parameters:fit.parameters,witnesses:fit.witnesses,verified:pose?.geometry.verified??false,supported:pose?.geometry.supported??0};
        contentRecovery.push(evidence);
        if(pose?.inFrame){const proposed={...pose,contentFit:evidence};contentSeeds.push(proposed);if(!bestContent||pose.score>bestContent.score)bestContent=proposed;}
        if(!pose?.geometry.verified)continue;
        const identity=inspectSemanticIdentity(gray,profile,pose);
        evidence.semanticStatus=identity.status;
        if(['incompatible','uncertain'].includes(identity.status))continue;
        recovered.push({...pose,semanticIdentity:identity,contentFit:evidence});
      }
    }
    if(recovered.length){path='content-fit';candidates=recovered.sort((a,b)=>b.score-a.score);eligible=candidates;}
  }
  // Strong content correspondence deserves a second structured pass before
  // rejection. Keep the confirmed identity and complete raster/semantic gates.
  if(!eligible.length&&contentSeeds.some(resilientContentSeed)){
    // A repetitive grid can produce a credible shifted-column rival. Test
    // the near rivals too; neither gains authorization unless the complete
    // geometry and independent identity checks pass. Do not discard the best
    // hypothesis just because a weaker, unverified hypothesis exists.
    const seeds=contentSeeds.filter(resilientContentSeed).sort((a,b)=>b.score-a.score);
    const verified=[];
    for(const seed of seeds.slice(0,4)){
      try{
        let p=seed;
        // Direct blank-to-photo patch correlation is independent of filled
        // circle observations. Fit only when reserved patches corroborate.
        const reference=seed===seeds[0]?fitPrintedPose(gray,profile,seed.pageToSource,{responseField:true}):null;
        if(reference){
          const inverse=invertProjective(seed.pageToSource);
          const bounded=inverse&&profile.components.every(b=>b.items.flatMap(choicesFor).every(c=>{const q=project(reference.matrix,c.x,c.y),r=q&&project(inverse,q.x,q.y);return r&&distance(c,r)<=8;}));
          const candidate=bounded&&inspectPose(gray,profile,reference.matrix,false,seed.corners);
          guidedRecovery.push({stage:'dtr-reference-patches',seedSupport:seed.geometry.supported,fit:reference.fit,heldOut:reference.heldOut,meanBefore:reference.meanBefore,meanAfter:reference.meanAfter,supported:candidate?.geometry?.supported,verified:candidate?.geometry?.verified??false});
          if(candidate?.inFrame&&(candidate.geometry.verified||candidate.score>p.score))p={...candidate,contentFit:seed.contentFit};
        }
        const observed=guidedObservations(gray,profile,seed.pageToSource);
        // Compare the coherent affine field with the established UCR fit.
        const affine=deformableAffineFit(profile,observed);
        if(affine){
          const matrix=applyGuidedTransform(seed.pageToSource,affine),candidate=inspectPose(gray,profile,matrix,false,seed.corners);
          guidedRecovery.push({stage:'dtr-affine',seedSupport:seed.geometry.supported,witnesses:affine.witnesses,supported:candidate?.geometry.supported,verified:candidate?.geometry.verified});
          if(candidate?.inFrame&&(candidate.geometry.verified||candidate.score>p.score))p={...candidate,contentFit:seed.contentFit};
        }
        const global=guidedGlobalFit(profile,observed);
        if(global){
          const matrix=applyGuidedTransform(seed.pageToSource,global),candidate=inspectPose(gray,profile,matrix,false,seed.corners);
          guidedRecovery.push({stage:'global',seedSupport:seed.geometry.supported,witnesses:global.witnesses,supported:candidate?.geometry.supported,verified:candidate?.geometry.verified});
          if(candidate?.inFrame&&(candidate.geometry.verified||candidate.score>p.score))p={...candidate,contentFit:seed.contentFit};
        }
        if(!p.geometry.verified){
          const rings=p.pageToSource===seed.pageToSource?observed:guidedObservations(gray,profile,p.pageToSource);
          const failed=p.geometry.blocks.filter(b=>!b.verified);
          if(!failed.some(b=>b.extraRows||b.relocatedChoices)){
            const ids=failed.map(b=>b.id);
            const fits=guidedBlockFits(profile,rings,ids);
            const affineFits=[...deformableBlockFits(profile,rings,ids),...deformableMcFits(profile,rings,ids)];
            const combined=[...fits.filter(f=>!affineFits.some(a=>a.id===f.id)),...affineFits];
            if(affineFits.length){
              const refined=combined.map(f=>({...f,matrix:applyGuidedTransform(p.pageToSource,f)}));
              const candidate=inspectPose(gray,profile,p.pageToSource,false,p.corners,refined);
              guidedRecovery.push({stage:'dtr-regional-affine',fits:affineFits,supported:candidate?.geometry.supported,verified:candidate?.geometry.verified});
              // Keep this as a separate candidate; do not compose legacy translations twice.
              if(candidate?.inFrame&&(candidate.geometry.verified||candidate.score>p.score))p={...candidate,contentFit:seed.contentFit};
            }
            guidedRecovery.push({stage:'block-proposals',seedSupport:seed.geometry.supported,failed:failed.map(b=>({id:b.id,supported:b.supported,extraRows:b.extraRows,relocatedChoices:b.relocatedChoices})),fits,observations:rings.length});
            if(fits.length>=1&&!p.refined){
              const refined=fits.map(f=>({...f,matrix:applyGuidedTransform(p.pageToSource,f)}));
              const candidate=inspectPose(gray,profile,p.pageToSource,false,p.corners,refined);
              guidedRecovery.push({stage:'blocks',seedSupport:seed.geometry.supported,fits,supported:candidate?.geometry.supported,verified:candidate?.geometry.verified});
              if(candidate?.inFrame&&(candidate.geometry.verified||candidate.score>p.score))p={...candidate,contentFit:seed.contentFit};
            }
          }else guidedRecovery.push({stage:'block-proposals',status:'structural-conflict',seedSupport:seed.geometry.supported,failed});
        }
        // R2 independent local raster extraction, even if global recovery
        // cannot fit the remaining NR region. Each admitted improvement must
        // pass the full unchanged local geometry check and not break a prior
        // verified block. Keep competing local models distinct.
        if(!p.geometry.verified){
          const failed=p.geometry.blocks.filter(b=>!b.verified&&!b.extraRows&&!b.relocatedChoices);
          for(const f of failed.slice(0,4)){
            const block=profile.components.find(b=>b.id===f.id);if(block?.kind!=='nr')continue;
            const local=guidedObservations(gray,profile,p.pageToSource,{blockIds:[f.id],padding:8});
            const proposals=regionalNrFits(profile,local,f.id);
            const valid=[];
            for(const fit of proposals){
              const refined=[...(p.refined??[]).filter(b=>b.id!==f.id),{...fit,matrix:applyGuidedTransform(p.pageToSource,fit)}];
              const candidate=inspectPose(gray,profile,p.pageToSource,false,p.corners,refined);
              if(!candidate?.inFrame||!candidate.geometry.blocks.find(b=>b.id===f.id)?.verified||
                p.geometry.blocks.some(b=>b.verified&&!candidate.geometry.blocks.find(c=>c.id===b.id)?.verified))continue;
              const semantic=inspectSemanticIdentity(gray,profile,candidate);
              if(['uncertain','incompatible'].includes(semantic.status))continue;
              valid.push(candidate);
            }
            guidedRecovery.push({stage:'r2-local-nr',id:f.id,observations:local.length,proposals:proposals.length,verified:valid.length});
            if(valid.length===1)p={...valid[0],contentFit:seed.contentFit};
          }
        }
        if(!bestContent||p.score>bestContent.score||p.geometry.verified&&!bestContent.geometry.verified)bestContent=p;
        if(p.geometry.verified){
          const identity=inspectSemanticIdentity(gray,profile,p),landmarks=checkPrintedLandmarks(gray,profile,p);
          guidedRecovery.push({stage:'identity',seedSupport:seed.geometry.supported,semanticStatus:identity.status,landmarkStatus:landmarks.status,landmarkEvidence:landmarks});
          if(['uncertain','incompatible'].includes(identity.status)||landmarks.status==='incompatible'){
            if(!identityRejected||p.score>identityRejected.pose.score)identityRejected={pose:p,identity,landmarks};
          }
          if(!['uncertain','incompatible'].includes(identity.status)&&landmarks.status!=='incompatible'){
            // Deduplicate only when all actual response locations agree,
            // including the refined per-block transforms.
            const same=q=>profile.components.every(b=>b.items.flatMap(choicesFor).every(c=>{
              const a=project(p.refined?.find(f=>f.id===b.id)?.matrix??p.pageToSource,c.x,c.y),z=project(q.refined?.find(f=>f.id===b.id)?.matrix??q.pageToSource,c.x,c.y);
              return a&&z&&distance(a,z)<1.5;
            }));
            if(!verified.some(same))verified.push({...p,semanticIdentity:identity});
          }
        }
      }catch(error){guidedRecovery.push({stage:'guided',status:'unavailable',reason:String(error.message).slice(0,100)});}
    }
    if(verified.length){path='guided-content-fit';candidates=verified.sort((a,b)=>b.score-a.score);eligible=candidates;}
  }
  if (!eligible.length && !corners && measured) {
    // Try a supported global fit even when the alternate paper detector gives
    // the same corners. All held-out, geometry, orientation and identity gates remain.
    const recovered=measureHypotheses(gray,profile,measured,false,bubblePose).filter(p=>p.geometry.verified&&stableOutlineProjection(profile.page,p.pageToSource,p.corners,gray,p.mirrored,p.witnesses));
    if(recovered.length){path='bubble-fit';candidates=recovered;eligible=recovered;}
  }
  if (!eligible.length && !corners) {
    const faint = pageCorners(gray, true);
    const distinct = faint && (!measured || faint.some((point, index) => distance(point, measured[index]) > 3));
    if (distinct) {
      const alternative = measureHypotheses(gray, profile, faint, false, bubblePose);
      const verified = alternative.filter(({ geometry }) => geometry.verified);
      if (verified.length) {
        path = 'bubble-fit';
        candidates = alternative;
        eligible = verified;
      }
    }
  }
  if (!eligible.length && !corners && (!measured || measured.filter((point, index) =>
    nativeEdge(gray, point, measured[(index + 1) % 4], 5, 9)).length < 3)) {
    const alternative = [];
    const outlines = observeOutlines(gray, profile.page);
    for (const [ratio, shear] of outlines ? outlineAdjustments : []) {
      for (const { transform, mirrored, witnesses } of outlinePoseProposals(gray, profile, ratio, shear, outlines)) {
        const adjusted = pagePoints(profile.page).map(({ x, y }) => project(transform, x, y));
        const virtual = !plausible(adjusted, gray, mirrored);
        const fit = { transform, corners: adjusted, witnesses, virtual };
        if (virtual && !stableOutlineProjection(profile.page, transform, adjusted, gray, mirrored, witnesses)) {
          discardedOutline ??= { ...fit, reason: 'unreliable-virtual-pose', score: -1 };
          continue;
        }
        const samePose = (entry, candidate) => entry.mirrored === candidate.mirrored &&
          entry.corners.every((point, index) => distance(point, candidate.corners[index]) < 5);
        if (alternative.some((entry) => entry.fit && samePose(entry, { mirrored, corners: adjusted }))) continue;
        const pose = inspectPose(gray, profile, transform, mirrored, adjusted);
        if (!pose?.geometry.verified) {
          if (!discardedOutline || (pose?.score ?? -1) > discardedOutline.score) {
            discardedOutline = { ...fit, reason: pose?.inFrame ? 'response-geometry' : 'clipped-content',
              blocks: pose?.geometry.blocks ?? [], score: pose?.score ?? -1 };
          }
          continue;
        }
        const existing = alternative.findIndex((entry) => samePose(entry, pose));
        if (existing < 0) alternative.push({ ...pose, fit, virtual });
        else alternative[existing] = { ...pose, fit, virtual };
        const ordered = mirrored ? [adjusted[0], adjusted[3], adjusted[2], adjusted[1]] : adjusted;
        for (const hypothesis of measureHypotheses(gray, profile, ordered, false, edgePose)) {
          if (hypothesis.geometry.verified && !alternative.some((entry) =>
            samePose(entry, hypothesis))) alternative.push({ ...hypothesis, virtual });
        }
      }
      if (alternative.length) break;
    }
    if (alternative.length) {
      candidates = alternative.sort((a, b) => b.score - a.score || Number(Boolean(b.fit)) - Number(Boolean(a.fit)));
      path = candidates[0].virtual ? 'virtual-corners' : 'bubble-fit';
      eligible = candidates;
    }
  }
  const best = eligible[0];
  if (!best) {
    if(identityRejected){
      const {pose,identity,landmarks}=identityRejected;
      const diagnostics={...stages(pose.corners,'guided-content-fit','recovered','unchecked','verified',pose.geometry),semanticIdentity:identity,printedLandmarks:landmarks,guidedRecovery,contentRecovery,bestAttempt:{path:'guided-content-fit',transform:pose.pageToSource,geometry:pose.geometry,refinedBlocks:pose.refined?.map(({id,matrix})=>({id,matrix}))}};
      return failure(landmarks.status==='incompatible'?'printed-landmark-conflict':'printed-symbol-conflict',{canSetCorners:true,geometry:pose.geometry,diagnostics});
    }
    const original=candidates[0];
    const first=bestContent&&bestContent.score>(original?.score??0)?bestContent:original;
    const attempted=first===bestContent;
    const outlineFailure = { discarded: discardedOutline ?? { reason: 'no-reliable-outline-fit' } };
    if (discardedOutline?.virtual && discardedOutline.blocks && discardedOutline.score > (first?.score ?? 0)) {
      return failure(discardedOutline.reason, { canSetCorners: true,
        diagnostics: stages(discardedOutline.corners, 'virtual-corners', 'review', 'unchecked', 'failed',
          { blocks: discardedOutline.blocks }, outlineFailure),
      });
    }
    if (!first) return failure('page-corners', {
      canSetCorners: true, diagnostics: stages(measured, path, 'failed', 'unchecked', 'unchecked', undefined, outlineFailure),
    });
    const diagnostics = stages(measured, path, first.score >= .55 ? 'verified' : 'review', 'unchecked', 'failed', first.geometry, outlineFailure);
    if(documentFit)diagnostics.documentTextFit={fit:documentFit.fit,heldOut:documentFit.heldOut,meanBefore:documentFit.meanBefore,meanAfter:documentFit.meanAfter};
    if(discardedPrinted)diagnostics.printedRecovery=discardedPrinted;
    if(contentRecovery)diagnostics.contentRecovery=contentRecovery;
    if(guidedRecovery.length)diagnostics.guidedRecovery=guidedRecovery;
    if(attempted){diagnostics.bestAttempt={path:'content-fit',transform:first.pageToSource,geometry:first.geometry,refinedBlocks:first.refined?.map(({id,matrix})=>({id,matrix}))};diagnostics.initialGeometry=original?.geometry;}
    // Partial key suggestions are opt-in and never enter the student read
    // authorization path. A geometric score alone cannot authorize a region.
    if((allowPartialKey||allowPartialStudent)&&first.inFrame&&!first.mirrored&&first.geometry.blocks.some(b=>b.verified)){
      const identity=inspectDocumentIdentity(gray,profile,first),semantic=inspectSemanticIdentity(gray,profile,first);
      diagnostics.documentIdentity=identity;diagnostics.semanticIdentity=semantic;
      const rival=contentSeeds.some(q=>q!==first&&q.score>=first.score-.05&&profile.components.some(b=>b.items.flatMap(choicesFor).some(c=>{
        const a=project(first.refined?.find(f=>f.id===b.id)?.matrix??first.pageToSource,c.x,c.y),z=project(q.pageToSource,c.x,c.y);
        return a&&z&&distance(a,z)>4;
      })));
      if(identity.status==='corroborated'&&!['uncertain','incompatible'].includes(semantic.status)&&partialGeometryCompatible(first.geometry.blocks,semantic)&&!rival&&
        !additionalSheet(gray,profile,first,candidates.filter(q=>q.geometry.verified))){
        const regionIds=first.geometry.blocks.filter(b=>b.verified&&
          (identity.regions.some(r=>r.ids.includes(b.id)&&r.agreement>=1&&!r.conflicts)||
          semantic.blocks.some(r=>r.id===b.id&&r.status==='corroborated'))).map(b=>b.id);
        if(regionIds.length)return {...failure('response-geometry',{canSetCorners:true,geometry:first.geometry,diagnostics}),status:'partial',authorization:allowPartialKey?'key-review-only':'student-review-only',verifiedRegionIds:regionIds,pageToSource:first.pageToSource,refinedBlocks:first.refined??[]};
      }
    }
    if(allowPartialKey&&first.inFrame&&!first.mirrored){
      const identity=diagnostics.documentIdentity??inspectDocumentIdentity(gray,profile,first);
      const semantic=diagnostics.semanticIdentity??inspectSemanticIdentity(gray,profile,first);
      const text=corroborateDocumentPose(profile,documentEvidence,first);
      const admission=provisionalKeyRegions(profile,first.geometry,identity,semantic,text,Boolean(documentFit));
      const displacedRows=admission.ids.length?inspectFailedNrRows(gray,profile,first):[];
      if(displacedRows.length){admission.ids=[];admission.reason='independently observed displaced NR row conflicts with the enrolled lattice';}
      // Rival poses are compared at the proposed verified regions, not at the
      // unresolved grid. Any close rival changing question identity vetoes it.
      const rivals=contentSeeds.filter(q=>q!==first&&q.score>=first.score-.05&&admission.ids.some(id=>{
        const b=profile.components.find(b=>b.id===id);
        return b.items.flatMap(choicesFor).some(c=>{
          const a=project(first.refined?.find(f=>f.id===id)?.matrix??first.pageToSource,c.x,c.y),z=project(q.refined?.find(f=>f.id===id)?.matrix??q.pageToSource,c.x,c.y),edge=project(first.refined?.find(f=>f.id===id)?.matrix??first.pageToSource,c.x+c.radius,c.y);
          return !a||!z||!edge||distance(a,z)>.65*distance(a,edge);
        });
      }));
      // A global text fit is only supporting evidence. No partial suggestion
      // may be exposed when a close rival has independently matching labels.
      const conflictingRival=rivals.some(q=>corroborateDocumentPose(profile,documentEvidence,q).status!=='incompatible');
      const multi=additionalSheet(gray,profile,first,candidates.filter(q=>q.geometry.verified));
      diagnostics.progressiveKey={...admission,text,rivals:rivals.length,conflictingRival,multipleSheets:multi,displacedRows};
      if(admission.ids.length&&!conflictingRival&&!multi){
        return {...failure('response-geometry',{canSetCorners:true,geometry:first.geometry,diagnostics}),status:'partial',authorization:'key-provisional-review',verifiedRegionIds:admission.ids,pageToSource:first.pageToSource,refinedBlocks:first.refined??[]};
      }
    }
    if (first.inFrame && !first.mirrored && first.score >= .45) {
      const local = diagnoseNrOffsets(gray,profile,first);
      if (local?.attempted) diagnostics.localNrRecovery = local;
    }
    return failure(first?.inFrame ? 'response-geometry' : 'clipped-content', {canSetCorners:true,geometry:first?.geometry,diagnostics});
  }
  // Multiple fits for the same physical response locations are not separate
  // orientations. Compare actual projected symbols, not just paper corners.
  // Require agreement within a small fraction of each bubble radius; a row,
  // column or mirrored rival remains a genuine competitor.
  const equivalent=q=>q.mirrored===best.mirrored&&profile.components.every(b=>b.items.flatMap(choicesFor).every(c=>{
    const a=best.refined?.find(f=>f.id===b.id)?.matrix??best.pageToSource,z=q.refined?.find(f=>f.id===b.id)?.matrix??q.pageToSource;
    const p=project(a,c.x,c.y),r=project(z,c.x,c.y),edge=project(a,c.x+c.radius,c.y);
    return p&&r&&edge&&distance(p,r)<=Math.max(1.5,distance(p,edge)*.25);
  }));
  // A near-rival may describe the same lattice with a slightly different
  // center estimate. Preserve it for mark consensus, but never conflate a
  // displaced row, column, mirror, or different physical sheet.
  const nearSame=q=>sameResponseLattice(profile,best,q);
  const nearby=eligible.slice(1).filter(q=>!equivalent(q)&&nearSame(q)&&
    !['uncertain','incompatible'].includes((q.semanticIdentity??inspectSemanticIdentity(gray,profile,q)).status)&&
    checkPrintedLandmarks(gray,profile,q).status!=='incompatible');
  const competitor = eligible.slice(1).find(q=>!equivalent(q)&&!nearby.includes(q));
  const tied = competitor && best.score - competitor.score < .075;
  const evidence = { geometry: best.geometry, canSetCorners: true, orientationMargin: competitor ? best.score - competitor.score : null };
  const poseStatus = path === 'bubble-fit' || path === 'virtual-corners' || path === 'printed-feature-fit' || path === 'content-fit' || path === 'guided-content-fit' || path==='document-text-fit' || best.refined ? 'recovered' : 'verified';
  const fitDetail = best.fit ? { ...best.fit, discarded: discardedOutline } : best.semanticFit?{virtual:best.virtual,printedFit:best.semanticFit}:undefined;
  if (additionalSheet(gray, profile, best, eligible)) return failure('multiple-sheets', {
    geometry: best.geometry, canSetCorners: false, diagnostics: stages(null, path, 'review', 'unchecked', 'verified', best.geometry),
  });
  if ((tied || (path === 'virtual-corners' && !best.fit)) && !corners) return failure('ambiguous-orientation', {
    ...evidence, diagnostics: {...stages(best.corners, path, poseStatus, 'ambiguous', 'verified', best.geometry, fitDetail),
      competingPoses:eligible.slice(1).map(q=>({sameLattice:nearSame(q),equivalent:equivalent(q),mirrored:q.mirrored,score:q.score,maximumRadiusFraction:responseLatticeDistance(profile,best,q)})),
      ...(guidedRecovery.length?{guidedRecovery}:{})},
  });
  if (best.mirrored && !(tied && corners && !competitor.mirrored)) return failure('mirrored-registration', {
    ...evidence, diagnostics: stages(best.corners, path, poseStatus, 'mirrored', 'verified', best.geometry, fitDetail),
  });
  // Manually ordered corners resolve orientation only. The direct hypothesis
  // must have passed exactly the same complete response-geometry checks.
  const aligned = best.mirrored ? competitor : best;
  const printedLandmarks = checkPrintedLandmarks(gray, profile, aligned);
  const semanticIdentity=aligned.semanticIdentity??inspectSemanticIdentity(gray,profile,aligned);
  const diagnostics = {
    ...stages(aligned.corners, path, poseStatus, 'verified', 'verified', aligned.geometry, fitDetail),
    printedLandmarks,semanticIdentity,...(documentFit?{documentTextFit:{fit:documentFit.fit,heldOut:documentFit.heldOut,meanBefore:documentFit.meanBefore,meanAfter:documentFit.meanAfter}}:{}),...(aligned.semanticFit?{semanticFit:aligned.semanticFit}:{}),...(contentRecovery?{contentRecovery}:{}),...(aligned.contentFit?{contentFit:aligned.contentFit}:{}),...(guidedRecovery.length?{guidedRecovery}:{}),
  };
  if (printedLandmarks.status === 'incompatible') {
    return failure('printed-landmark-conflict', { ...evidence, diagnostics });
  }
  if(semanticIdentity.status==='incompatible'||semanticIdentity.status==='uncertain')return failure('printed-symbol-conflict',{...evidence,diagnostics});
  return {
    status: 'registered', strategy: registrationStrategy, reasons: [],
    pageToSource: aligned.pageToSource, sourceToPage: aligned.sourceToPage,
    ...(aligned.refined && { refinedBlocks: aligned.refined }),
    ...(aligned===best&&nearby.length?{consensusPoses:nearby.slice(0,4).map(q=>({pageToSource:q.pageToSource,refinedBlocks:q.refined??[]}))}:{}),
    authorization: 'teacher-confirmed-batch', orientationMargin: evidence.orientationMargin,
    cornerPath: path, corners: aligned.corners, geometry: aligned.geometry,
    diagnostics,
  };
}

// Manual correction identifies an orientation, not an irrevocable geometric
// choice. On a recoverable geometry failure compare the compatible automatic
// prior; never override explicit mirror, identity or multiple-sheet rejection.
export function registerMarkerless(image,profile,options={}){
 const first=registerMarkerlessAttempt(image,profile,options);
 if(!options.corners||first.status==='registered'||!first.reasons?.every(r=>['response-geometry','clipped-content'].includes(r)))return first;
 const auto=proposePageCorners(image);
 if(!compatibleCornerHypotheses(options.corners,auto,image.width,image.height))return first;
 const other=registerMarkerlessAttempt(image,profile,{...options,corners:auto,orientationPrior:options.corners});
 const score=r=>r.status==='registered'?Infinity:r.geometry?.supported??0;
 const hard=other.reasons?.some(r=>!['response-geometry','clipped-content'].includes(r));
 const chosen=!hard&&score(other)>score(first)?other:first;
 const provenance={manual:{status:first.status,supported:first.geometry?.supported??0},automatic:{status:other.status,supported:other.geometry?.supported??0},selected:chosen===first?'manual':'automatic'};
 return {...chosen,diagnostics:{...chosen.diagnostics,cornerHypotheses:provenance,manualCorners:options.corners,automaticCorners:auto}};
}

// Compare same-symbol projected centers in both directions. A competing
// estimate must remain within the same physical bubble interior everywhere;
// this bound is well below one row/column pitch.
export function responseLatticeDistance(profile,a,b){
 if(!a||!b||a.mirrored!==b.mirrored)return Infinity;
 let worst=0;
 for(const block of profile.components){
  const u=a.refined?.find(f=>f.id===block.id)?.matrix??a.pageToSource,v=b.refined?.find(f=>f.id===block.id)?.matrix??b.pageToSource;
  for(const c of block.items.flatMap(choicesFor)){
   const p=project(u,c.x,c.y),q=project(v,c.x,c.y),pe=project(u,c.x+c.radius,c.y),qe=project(v,c.x+c.radius,c.y);
   if(!p||!q||!pe||!qe)return Infinity;
   const radius=Math.min(distance(p,pe),distance(q,qe));if(!(radius>0))return Infinity;
   worst=Math.max(worst,distance(p,q)/radius);
  }
 }
 return worst;
}
export function sameResponseLattice(profile,a,b){return responseLatticeDistance(profile,a,b)<=.65;}

// R5 only: teacher-reviewed key proposals. Never weaken the student gate.
// Unassigned patch offsets are not proof of a different template, but
// independently located printed labels and local patch agreement are required.
export function provisionalKeyRegions(profile,geometry,identity,semantic,text,hasTextFit){
 const reject=reason=>({ids:[],reason});
 const blocks=geometry.blocks??[],verified=blocks.filter(b=>b.verified);
 if(!hasTextFit||text.status!=='corroborated')return reject('printed text has not corroborated the selected pose');
 if(['incompatible','uncertain'].includes(semantic.status))return reject('printed digit identity conflict');
 if(verified.length<Math.ceil(blocks.length*.75)||geometry.supported<.80*geometry.checked)return reject('insufficient verified geometry');
 if(blocks.some(b=>b.extraRows||b.relocatedChoices||b.spacingMismatch))return reject('structural conflict');
 if(identity.agreed<12||identity.regions.some(r=>r.conflicts>0)||identity.conflicts!==identity.unassignedConflicts?.length)return reject('response-region landmark conflict or insufficient independent evidence');
 if(identity.conflicts>Math.floor(identity.agreed/4))return reject('excessive document landmark disagreement');
 const patch=id=>identity.regions.find(r=>r.ids.includes(id)),label=id=>text.regions.find(r=>r.id===id);
 if(blocks.filter(b=>!b.verified).some(b=>profile.components.find(c=>c.id===b.id)?.kind!=='nr'||!(patch(b.id)?.agreement>=2||label(b.id)?.agreement>=1)))return reject('unresolved region lacks identity evidence');
 const ids=verified.filter(b=>(patch(b.id)?.agreement>=1||label(b.id)?.agreement>=1)&&!label(b.id)?.conflicts).map(b=>b.id);
 return {ids,reason:ids.length?'teacher must verify assessment and every suggested answer':'no independently corroborated region'};
}

// Explicit four labelled bubble centers refine one NR region only. This
// result is a key suggestion, never a student registration authorization.
export function retryKeyNrRegion(image,profile,{registration,blockId,anchors}={}){
 const block=profile.components.find(b=>b.id===blockId&&b.kind==='nr'&&b.items.length===1);
 const prior=registration?.diagnostics?.bestAttempt;
 if(!block||!prior?.transform||registration?.reasons?.some(r=>r!=='response-geometry')||!Array.isArray(anchors)||anchors.length!==4)return null;
 const original=prior.refinedBlocks?.find(b=>b.id===blockId)?.matrix??prior.transform;
 const slots=block.items[0].slots,choice=(i,s)=>slots[i]?.choices.find(c=>c.symbol===s);
 const source=[choice(0,'0'),choice(3,'0'),choice(3,'9'),choice(0,'9')];
 if(source.some(c=>!c)||anchors.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>=image.width||p.y<0||p.y>=image.height))return null;
 if(anchors.some((p,i)=>cross(p,anchors[(i+1)%4],anchors[(i+2)%4])<=0))return null;
 const matrix=fitProjective(source,anchors),inverse=invertProjective(original);
 if(!matrix||!inverse)return null;
 const choices=block.items.flatMap(choicesFor);
 const pitch=Math.min(...choices.flatMap((c,i)=>choices.slice(i+1).map(q=>distance(c,q))));
 if(!Number.isFinite(pitch)||choices.some(c=>{const p=project(matrix,c.x,c.y),q=p&&project(inverse,p.x,p.y);return !q||distance(q,c)>pitch*.48;}))return null;
 const gray=toGrayImage(image),geometry=blockGeometry(gray,profile,block,matrix);
 if(!containsBlock(gray,block,matrix)||!geometry.verified)return {status:'unresolved',geometry};
 const refined=[...(prior.refinedBlocks??[]).filter(b=>b.id!==blockId),{id:blockId,matrix}];
 const pose=inspectPose(gray,profile,prior.transform,false,registration.diagnostics.pagePose?.corners,refined);
 const identity=inspectSemanticIdentity(gray,profile,pose);
 if(['uncertain','incompatible'].includes(identity.status))return {status:'unresolved',geometry};
 return {status:'review',geometry,matrix};
}

// R5: a missing outline is not equivalent to a displaced printed row.
// The original extra-row guard omits closely spaced rings and the original
// relocation check runs only after basic geometry passes. For a failed NR
// block inspect its own raster for coherent off-lattice ring centers.
export function displacedNrRows(block,observed,weak,support){
 const findings=[];
 for(const item of block.items){
  if(item.slots.length!==4)continue;
  const digits=item.slots.map(s=>s.choices.filter(c=>/^[0-9]$/.test(c.symbol)).sort((a,b)=>Number(a.symbol)-Number(b.symbol)));
  if(digits.some(s=>s.length!==10))continue;
  const choices=item.slots.flatMap(s=>s.choices);
  for(let row=0;row<10;row++){
   const sites=digits.map(s=>s[row]);
   if(sites.filter(weak).length<2)continue;
   const offsets=sites.map((c,i)=>{
    const slot=digits[i],other=slot[row===9?8:row+1],sign=row===9?-1:1;
    return {x:sign*(other.x-c.x),y:sign*(other.y-c.y)};
   });
   // Probe fractions strictly between adjacent rows. A coherent quarter-
   // to three-quarter-pitch row in >=3 columns is positive contradictory
   // evidence; erasures cannot create these independently witnessed rings.
   let best;
   for(const f of [-.65,-.55,-.45,-.35,.35,.45,.55,.65]){
    const used=new Set(),hits=[];
    for(let i=0;i<4;i++){
     const c=sites[i],v=offsets[i],p={...c,x:c.x+f*v.x,y:c.y+f*v.y};
     const pitch=Math.hypot(v.x,v.y),tolerance=Math.min(1.8,pitch*.15);
     const rings=observed.filter(o=>!used.has(o)&&o.radius>=c.radius*.68&&o.radius<=c.radius*1.38&&distance(o,p)<=tolerance&&
       choices.every(q=>distance(o,q)>=Math.max(2.1,pitch*.24)));
     rings.sort((a,b)=>distance(a,p)-distance(b,p));
     const ring=rings.find(o=>support({...c,x:o.x,y:o.y,radius:o.radius})>=8);
     if(ring){used.add(ring);hits.push({column:i+1,x:ring.x,y:ring.y});}
    }
    if(hits.length>=3&&(!best||hits.length>best.hits.length))best={item:item.id,symbol:String(row),pitchFraction:f,hits};
   }
   if(best)findings.push(best);
  }
 }
 return findings;
}
function inspectFailedNrRows(gray,profile,pose){
 const findings=[];
 for(const failed of pose.geometry.blocks.filter(b=>!b.verified)){
  const block=profile.components.find(b=>b.id===failed.id&&b.kind==='nr');if(!block)continue;
  const matrix=pose.refined?.find(b=>b.id===block.id)?.matrix??pose.pageToSource;
  const observed=guidedObservations(gray,profile,matrix,{blockIds:[block.id],padding:4});
  const support=c=>outlineSupport(gray,matrix,c);
  const rows=displacedNrRows(block,observed,c=>support(c)<8,support);
  if(rows.length)findings.push({id:block.id,rows});
 }
 return findings;
}
