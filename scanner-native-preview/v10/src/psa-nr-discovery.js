import { validateAlbertaMapping } from './alberta-nr-grid.js';
import { orderBlocks } from './layout-discovery.js';
import { intersects } from './profile-authoring.js';
import { grayAt, toGrayImage } from './omr-image.js';
import { project } from './projective.js';
import { resolveSemanticOutput } from './semantic-review.js';
import { NRWorker } from './psa-nr/worker-client.js';

const regionScale = 3;
export const pageScale = 2.4;

export function rectifiedRegion(image, matrix, region, scale) {
  const width = Math.ceil(region.width * scale);
  const height = Math.ceil(region.height * scale);
  const source = toGrayImage(image);
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const point = project(matrix, region.x + x / scale, region.y + y / scale);
      const gray = point && grayAt(source, point.x, point.y);
      pixels[y * width + x] = Number.isFinite(gray) ? Math.round(gray) : 255;
    }
  }
  return { pixels, width, height };
}

export function mapPsaGrid({ proposals }, region) {
  const candidates = proposals.filter(({ decision, centers, decimals }) =>
    (decision === 'accept' || decision === 'review') && centers?.length === 40 && decimals?.length === 2);
  if (candidates.length !== 1 || !verifiedStructure(candidates[0])) return null;
  const slots = gridSlots(candidates[0], region, regionScale);
  validateAlbertaMapping(slots, region);
  return slots;
}

function verifiedStructure({ completeOutlines, evidence }) {
  return completeOutlines === true && Number.isFinite(evidence?.svm_margin) && evidence.svm_margin >= 0;
}

function provisionalStructure({ path, decision, completeOutlines, evidence }) {
  return path === 'header' && decision === 'accept' && completeOutlines === false &&
    evidence?.status === 'mapped' && evidence.support === 40 &&
    Number.isFinite(evidence.svm_margin) && evidence.svm_margin >= 0 &&
    Number.isInteger(evidence.svm_wins) && evidence.svm_wins >= 8;
}

function gridSlots({ centers, decimals, rasterShape, decision }, region, scale) {
  const radius = Math.min(...(rasterShape ?? [])) / scale;
  return Array.from({ length: 4 }, (_, column) => {
    const choice = ([x, y], symbol) => ({
      x: region.x + x / scale,
      y: region.y + y / scale,
      radius, symbol, observed: decision === 'accept',
    });
    const choices = Array.from({ length: 10 }, (_, row) => choice(centers[row * 4 + column], String(row)));
    if (column === 1 || column === 2) choices.unshift(choice(decimals[column - 1], '.'));
    return { choices };
  });
}

const hasGrid = ({ centers, decimals, rasterShape }) =>
  centers?.length === 40 && decimals?.length === 2 && rasterShape?.length === 2;

export function pagePsaProposals({ proposals }, page) {
  return proposals.flatMap((proposal, index) => {
    const credible = ['accept', 'review'].includes(proposal.decision);
    const source = Array.isArray(proposal.centers) ? proposal.centers : [];
    const points = source.filter(point => Array.isArray(point) && point.length === 2 &&
      point.every(Number.isFinite) && point[0] >= 0 && point[1] >= 0 &&
      point[0] <= page.width * pageScale && point[1] <= page.height * pageScale);
    const invalid = () => {
      if (!credible) return [];
      const left = points.length ? Math.max(0, Math.min(...points.map(point => point[0])) / pageScale - 4) : 0;
      const top = points.length ? Math.max(0, Math.min(...points.map(point => point[1])) / pageScale - 4) : 0;
      const right = points.length ? Math.min(page.width, Math.max(...points.map(point => point[0])) / pageScale + 4) : page.width;
      const bottom = points.length ? Math.min(page.height, Math.max(...points.map(point => point[1])) / pageScale + 4) : page.height;
      return [{ invalidBounds: { x: left, y: top, width: right - left, height: bottom - top }, unlocalized: !points.length }];
    };
    if (!hasGrid(proposal) || points.length !== 40 || !Array.from(proposal.decimals).every(point =>
        Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)) ||
        !Array.from(proposal.rasterShape).every(radius => Number.isFinite(radius) && radius > 0)) return invalid();
    const slots = gridSlots(proposal, { x: 0, y: 0 }, pageScale);
    const choices = slots.flatMap((slot) => slot.choices);
    const x = Math.max(0, Math.min(...choices.map((cell) => cell.x - cell.radius)) - 1);
    const y = Math.max(0, Math.min(...choices.map((cell) => cell.y - cell.radius)) - 1);
    const right = Math.min(page.width, Math.max(...choices.map((cell) => cell.x + cell.radius)) + 1);
    const bottom = Math.min(page.height, Math.max(...choices.map((cell) => cell.y + cell.radius)) + 1);
    const bounds = { x, y, width: right - x, height: bottom - y };
    try { validateAlbertaMapping(slots, bounds); }
    catch { return invalid(); }
    const id = `psa-nr-${index + 1}`;
    const item = { id: `NR${index + 1}`, kind: 'nr', bounds,
      slots: slots.map(({ choices }, i) => ({
        id: `NR${index + 1}.${i + 1}`, choices: choices.map(({ observed, ...choice }) => ({
          ...choice, provenance: proposal.completeOutlines ? 'observed' : 'inferred',
        })),
      })),
    };
    const provisional = provisionalStructure(proposal);
    return [{
      block: { id, kind: 'nr', bounds, items: [item] },
      usable: credible && verifiedStructure(proposal) || provisional,
      needsReview: proposal.decision === 'review' || provisional,
      incomplete: credible && proposal.completeOutlines !== true,
    }];
  });
}

function sameGrid(a, b) {
  const choices = (block) => block.items.flatMap(({ slots }) => slots.flatMap((slot) => slot.choices));
  const first = choices(a);
  const second = choices(b);
  return first.filter((cell) => second.some((other) =>
    Math.hypot(cell.x - other.x, cell.y - other.y) <= Math.min(cell.radius, other.radius))).length >= 32;
}

export function reconcilePsaPage(result, psa, exclusions) {
  const candidates = psa.filter(({ block }) => block && !exclusions.some((zone) => intersects(zone, block.bounds)));
  const matched = new Set();
  const added = [];
  const diagnostics = [...(result.diagnostics ?? [])];
  const conflictRegions = psa.flatMap(({ invalidBounds, unlocalized }) =>
    invalidBounds && (unlocalized || !exclusions.some(zone => intersects(zone, invalidBounds))) ? [{
      bounds: invalidBounds, reason: 'A numerical response proposal could not be mapped. Inspect this area.',
      requiresResolution: true, unlocalized, ...(!unlocalized && { recovery: 'nr' }),
    }] : []);
  let reviewCount = 0;

  for (const { block, usable, needsReview, incomplete } of candidates) {
    const overlap = result.components.filter((existing) => intersects(existing.bounds, block.bounds));
    const equivalents = overlap.filter((existing) => existing.kind === 'nr' && sameGrid(block, existing));
    const competing = candidates.some((other) => other.block !== block && intersects(other.block.bounds, block.bounds));
    if (!usable) {
      // A localized PSA disagreement requires review instead of silently falling back to the same NR grid.
      if (equivalents.length) {
        equivalents.forEach((existing) => matched.add(existing));
        conflictRegions.push({ bounds: block.bounds, reason: 'PSA and Established disagree on the printed NR symbols', requiresResolution: true });
      } else if (incomplete) {
        conflictRegions.push({ bounds: block.bounds, reason: 'An incomplete NR candidate needs bounded review', requiresResolution: true, recovery: 'nr' });
      }
      continue;
    }
    if (competing || overlap.length !== equivalents.length || equivalents.length > 1) {
      conflictRegions.push({ bounds: block.bounds, reason: 'The PSA NR grid overlaps another interpretation', requiresResolution: true,
        ...( !competing && equivalents.length===0 && overlap.length>0 && overlap.every(b=>b.kind==='mc') ? {nrMcOverlap:true} : {}) });
      continue;
    }
    equivalents.forEach((existing) => matched.add(existing));
    added.push(block);
    if (needsReview) reviewCount++;
    const previous = diagnostics.find(({ id }) => id === equivalents[0]?.id);
    diagnostics.push({ ...previous, id: block.id, bounds: block.bounds, kind: 'nr', mappingReview: needsReview, psaReview: needsReview, ...(needsReview ? { provisionalNr: true } : {}) });
  }

  const components = orderBlocks([...result.components.filter((block) => !matched.has(block)), ...added]);
  const issues = result.issues.filter((issue) => issue !== 'no-grid' || !components.length);
  if (conflictRegions.length) issues.push('psa-conflicting-grids');
  if (reviewCount) issues.push('psa-provisional-grids');
  return { ...result, status: issues.length ? 'review' : 'proposed', components, issues, diagnostics,
    conflictRegions, psa: { added: added.length, reviewCount, conflicts: conflictRegions.length } };
}

function startSearch(image, matrix, region, page, scale, map) {
  const worker = new NRWorker();
  const result = (async () => {
    try {
      await worker.init();
      const { pixels, width, height } = rectifiedRegion(image, matrix, region, scale);
      const output = await worker.discover(pixels.buffer, width, height,
        { referenceWidth: Math.min(page.width, page.height) * scale });
      return map(output);
    } finally {
      worker.close();
    }
  })();
  return { result, terminate: () => worker.close() };
}

// Semantic-first bounded recovery; retain the existing PSA and Established fallback.
export function startPsaDiscovery(image,matrix,region,page,{anchors,referenceBlocks=[]}={}){
 let current=new NRWorker({semantic:true}),cancelled=false;
 const result=(async()=>{
  try{
   await current.init();
   const {pixels,width,height}=rectifiedRegion(image,matrix,region,regionScale);
   const peers=peerNrRasters(image,matrix,region,referenceBlocks);
   const output=await current.discover(pixels.buffer,width,height,{peers,anchors:anchors?.map(p=>[(p.x-region.x)*regionScale,(p.y-region.y)*regionScale])});
   if(cancelled)throw Error('Worker cancelled');
   const mapped=resolveSemanticOutput(output,region,regionScale);
   if(mapped)return mapped;
  }catch(error){if(cancelled)throw error;}finally{current.close();}
  if(cancelled)throw Error('Worker cancelled');
  if(anchors)return null;
  const legacy=startSearch(image,matrix,region,page,regionScale,output=>mapPsaGrid(output,region));
  current={close:legacy.terminate};
  try{return await legacy.result;}finally{current.close();}
 })();
 return {result,terminate:()=>{cancelled=true;current.close();}};
}

export function startPsaPageDiscovery(image, matrix, page) {
  const region = { x: 0, y: 0, width: page.width, height: page.height };
  return startSearch(image, matrix, region, page, pageScale, (result) => {
    if (result.status !== 'ok') throw new Error('Search limit reached');
    return pagePsaProposals(result, page);
  });
}

// All pixels stay in the local worker. Never include peer crops in diagnostics.
export function peerNrRasters(image,matrix,target,blocks){
 return blocks.filter(b=>b.kind==='nr'&&!intersects(b.bounds,target)&&b.items.length===1).slice(0,2).flatMap(b=>{
  const cells=b.items[0].slots.flatMap(s=>s.choices).filter(c=>/^[0-9]$/.test(c.symbol));
  if(cells.length!==40||b.bounds.width>205||b.bounds.height>310)return [];
  const r=b.bounds,{pixels,width,height}=rectifiedRegion(image,matrix,r,regionScale);
  return [{pixels,width,height,cells:cells.map(c=>({x:(c.x-r.x)*regionScale,y:(c.y-r.y)*regionScale,radius:c.radius*regionScale,digit:Number(c.symbol)}))}];
 });
}
