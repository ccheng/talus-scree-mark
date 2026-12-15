import {takeTrial} from './scanner-research-v56.js';
import {validatedTrial} from './scanner-overlap-v58.js';
import { portrait,fullPageEvidence,filterValidatedRows,rebuildLanes } from './scanner-full-page-v50.js';
import { validateAlbertaMapping } from './alberta-nr-grid.js';
import { proposedWritingBoxes, validatedWritingBoxes } from './completed-handwriting.js';
import { proposeNrReview } from './cp29/nr-convergence.js';
import { requestCandidate, serializeImage } from './cp29/local.js';
import { discoverBlankLayout, orderBlocks } from './layout-discovery.js';
import { pageTransform } from './markerless-registration.js';
import { grayAt, toGrayImage } from './omr-image.js';
import { createMarkerlessProfile, intersects } from './profile-authoring.js';
import { project } from './projective.js';
import { pagePsaProposals } from './psa-nr-discovery.js';
import { recoverScannerMcRow, expandScannerMcBlock } from './scanner-mc-recovery.js';
import {guideStudents} from './scanner-key-first.js';
import { corroborateScannerMc } from './scanner-marked-consensus.js';
import { recoverScannerTargets,resolveScannerTargets,makeItem } from './scanner-targeted-recovery.js';
import {reconcileScannerSemantics} from './scanner-spatial-semantics.js';

function layoutError(message,code='unclassified') {
  const error=new Error(message + ' Download the scanner diagnostics for investigation.');
  error.scannerCode=code;return error;
}

function blankDigitInteriors(slots, gray, matrix) {
  // Some forms give each row its digit outside the rings. This is only a
  // fallback when the rings themselves give no evidence of a conflicting
  // digit order. It must not override partially observed interior labels.
  const digits = slots.flatMap(({ choices }) => choices.filter(({ symbol }) => symbol !== '.'));
  return digits.every(({ x, y, radius }) => {
    const center = project(matrix, x, y);
    if (!center) return false;
    const values = [[0, 0], [-.25, 0], [.25, 0], [0, -.25], [0, .25]].map(([dx, dy]) => {
      const point = project(matrix, x + dx * radius, y + dy * radius);
      return point ? grayAt(gray, point.x, point.y) : NaN;
    });
    return values.every(value => value >= 210);
  });
}

function numericalBlocks(established, native, page, gray, matrix, recovered=new Map()) {
  const mapped = !recovered.size ? pagePsaProposals(native,page) : native.proposals.flatMap((proposal,i)=>{
    const id='psa-nr-'+(i+1);
    if(recovered.has(id))return [{block:recovered.get(id),usable:true}];
    return pagePsaProposals({proposals:[proposal]},page).map(e=>{
      if(e.block)e.block.id=id;
      return e;
    });
  });
  const picks = [];
  for (const [i, proposal] of native.proposals.entries()) {
    // pagePsaProposals preserves each plausible proposal with either its
    // mapping or the bounds of the invalid proposal.
    const entry = mapped.find(({ block }) => block?.id === `psa-nr-${i + 1}`);
    if (!entry?.block || !proposal.completeOutlines && !recovered.has(entry.block.id)) continue;
    const item = entry.block.items[0];
    if (!entry.usable && !blankDigitInteriors(item.slots, gray, matrix)) continue;
    validateAlbertaMapping(item.slots, item.bounds);
    picks.push(entry.block);
  }
  if (mapped.some(({ invalidBounds, block }) => invalidBounds || block && !picks.includes(block)) ||
      established.some(block => !picks.some(pick => intersects(pick.bounds, block.bounds)))) {
    throw layoutError('I could not verify the complete Alberta numerical-response grids.','nr-validation');
  }
  return orderBlocks(picks).map((block, index) => {
    const id = `NR${index + 1}`;
    const [item] = block.items;
    return { ...block, items: [{ ...item, id, slots: item.slots.map((slot, column) =>
      ({ ...slot, id: `${id}.${column + 1}` })) }] };
  });
}

function matchedOutlineRow(item, row, scale) {
  return row.observed?.every(Boolean) && item.choices.length === row.points.length &&
    item.choices.every(({ x, y, radius }, i) =>
      Math.hypot(x - row.points[i][0] / scale, y - row.points[i][1] / scale) <= Math.max(.9, radius * .65));
}

function multipleChoiceBlocks(established, native, numerical, scale, page) {
  const blocks = orderBlocks(established.filter(block => !numerical.some(nr => intersects(nr.bounds, block.bounds)))).map(block=>{
    const items=block.items.map(item=>{
      if([4,5].includes(item.choices.length))return item;
      const recovered=recoverScannerMcRow(item,native.rows,native.outlines??[],scale,page);
      if(!recovered)throw layoutError('Incomplete multiple-choice row: '+item.choices.length+' outlines detected; no uniquely numbered complete structured row could corroborate it.','incomplete-mc-row');
      return recovered;
    });
    const expanded=expandScannerMcBlock(block,items);
    if(numerical.some(nr=>intersects(nr.bounds,expanded.bounds)))throw layoutError('Recovered multiple-choice row overlaps a numerical grid.','mc-overlap');
    return expanded;
  });
  let expected = 0;
  const supported = new Set();
  for (const block of blocks) {
    const rows = block.items.map(item => {
      if (![4, 5].includes(item.choices.length)) throw layoutError('I found an incomplete multiple-choice row.','incomplete-mc-row');
      const matches = native.rows.filter(row => matchedOutlineRow(item, row, scale));
      if (matches.length !== 1 || supported.has(matches[0]) || matches[0].arbitration) {
        throw layoutError('I could not verify every multiple-choice row.','mc-corroboration');
      }
      supported.add(matches[0]);
      const number = ++expected;
      if (matches[0].number !== undefined && matches[0].number !== number) {
        throw layoutError('The printed multiple-choice numbers disagree with the detected rows.','mc-numbering');
      }
      return matches[0].number !== undefined;
    });
    // A single unreadable label inside an otherwise consecutive block can
    // be recovered by both its neighbors. Never infer a missing edge row.
    if (rows.some((observed, i) => !observed && !(rows[i - 1] && rows[i + 1]))) {
      throw layoutError('I could not verify the printed multiple-choice numbering.','mc-numbering');
    }
  }
  if (native.rows.some(row => row.number !== undefined && row.observed.filter(Boolean).length >= 3 &&
      !supported.has(row) && !numerical.some(({ bounds }) => row.points.every(([x, y]) =>
        x >= bounds.x * scale && x <= (bounds.x + bounds.width) * scale &&
        y >= bounds.y * scale && y <= (bounds.y + bounds.height) * scale)))) {
    throw layoutError('I found another numbered response row outside the detected layout.','extra-mc-row');
  }
  // Established assigns numbers before NR ambiguity has been resolved.
  // Renumber from the corroborated physical and printed sequence.
  let next = 0;
  return blocks.map(block => ({ ...block, items: block.items.map(item => ({ ...item, id: `MC${++next}` })) }));
}

function scannerWritingBoxes(gray, page, components, matrix) {
  const registration = { status: 'registered', pageToSource: matrix };
  const profile = { page, components };
  const frames = {
    ...proposedWritingBoxes(gray, profile, registration, { extendedFrame: true, robustFrame: true, stableInterior: true }),
    ...proposedWritingBoxes(gray, profile, registration, { extendedFrame: true, stableInterior: true }),
  };
  const missing = components.filter(block => block.kind === 'nr' &&
    block.items.some(item => item.slots.some(({ id }) => !frames[id])));
  if (!missing.length) return frames;

  // Use the existing robust-axis recovery to look for missing printed edges
  // while keeping all measured bubble centers fixed.
  const fixed = missing.map(block => ({ ...block, items: block.items.map(item => ({ ...item,
    slots: item.slots.map(slot => ({ ...slot,
      choices: slot.choices.map(choice => ({ ...choice, provenance: 'manual' })),
    })),
  })) }));
  const trial = proposeNrReview(gray, page, fixed, registration, { blankDraft: true });
  for (const { items: [item] } of missing) {
    if (!trial.frameDiagnostics.some(d => d.id === item.id && d.status === 'review-only' && d.path === 'robust-axis')) continue;
    if (item.slots.some(({ id }) => !trial.frames[id])) continue;
    const added = Object.fromEntries(item.slots.map(({ id }) => [id, trial.frames[id]]));
    try {
      validatedWritingBoxes({ ...frames, ...added }, page, components);
      Object.assign(frames, added);
    } catch {
      // Inconsistent geometry must be reviewed as part of manual setup.
    }
  }
  return frames;
}

export async function discoverScannerProfile(image, page, corners, signal, diagnostics, markedPages, reviewRows, searchRows, readSemantics, blankRows=[], pdf=null,keyRows=[]) {
  signal?.throwIfAborted();
  const matrix = pageTransform(page, corners);
  if (!matrix) throw layoutError('The scanner page has unusable bounds.','invalid-page');
  const native = await requestCandidate('discover', {
    image: serializeImage(image), corners, page, nativePage: image.pdfPage ? page : undefined, options: { matrix },
  }, signal);
  const established = discoverBlankLayout(image, page, corners);
  diagnostics?.layout(established,native,native.pixelScale);
  if (native.nr?.status !== 'ok' || native.nr.incomplete || (!markedPages&&!native.mc)) {
    throw layoutError('The automatic scanner layout search could not finish.','native-search-incomplete');
  }
  const gray = toGrayImage(image);
  diagnostics?.stage('nr-validation');
  const evidence=portrait(page)&&markedPages&&pdf?.renderRegion?
    await fullPageEvidence(native.nr,page,markedPages,pdf,signal,diagnostics,true):null;
  let numerical;
  try{
    numerical=numericalBlocks(established.components.filter(block=>block.kind==='nr'),native.nr,page,gray,matrix,evidence?.recovered);
  }finally{
    if(evidence){
      // Only final validated grids may own MC rings in the grading path.
      // On rejection retain a diagnostic pass without issuing a profile.
      const grids=numerical??evidence.qualified;
      const aligned=filterValidatedRows(markedPages,grids,diagnostics);
      const shadow=corroborateScannerMc(aligned,page,grids,{blankRows});
      diagnostics?.fullPage?.({mcClusters:shadow.stats.clusters,mcAccepted:shadow.stats.accepted,mcPending:shadow.stats.unresolved,
        shadowOverlap:shadow.stats.partialNrOverlap,shadowAmbiguous:Number(shadow.reason==='ambiguous-spatial-cluster'),
        shadowDuplicate:Number(shadow.reason==='duplicate-spatial-row')});
      // Compare the structural hypothesis without passing it to enrollment.
      if(numerical&&shadow.status==='unresolved'&&diagnostics?.v55){
        try{
          const stats={};
          const trial=rebuildLanes(markedPages,grids,stats,true);
          const candidate=corroborateScannerMc(filterValidatedRows(trial,grids),page,grids,{blankRows});
          diagnostics.v55('layout',{baselineRows:shadow.stats.accepted,trialRows:candidate.stats.accepted,
            inferredVotes:stats.inferredVotes??0,trialComplete:Number(candidate.status==='corroborated'),
            unresolvedOverlap:candidate.stats.partialNrOverlap});
        }catch{diagnostics.v55('layout',{measurementError:1});}
      }
      if(numerical&&diagnostics?.v58){
        try{
          const trial=takeTrial(diagnostics);
          diagnostics.v58(validatedTrial(trial??markedPages,grids,page,!!trial));
        }catch{diagnostics.v58({trialError:1});}
      }
      if(numerical)markedPages=aligned;
    }
  }
  diagnostics?.stage('mc-validation');
  let multipleChoice;
  if(markedPages){
    let consensus=corroborateScannerMc(markedPages,page,numerical,{blankRows,recover:recoverScannerTargets});
    if(consensus.reason==='overlapping-mc-blocks'&&keyRows.length){
      const guided=guideStudents(keyRows,markedPages,page,numerical);
      diagnostics?.v59?.({...guided.stats,guide:guided.reason});
      if(guided.result)consensus=guided.result;
    }
    diagnostics?.consensus(consensus);
    if(consensus.status==='unresolved'&&consensus.pending?.length&&searchRows){
      markedPages=await searchRows(markedPages,consensus,signal);
      consensus=corroborateScannerMc(markedPages,page,numerical,{blankRows,recover:recoverScannerTargets});
      diagnostics?.consensus(consensus);
    }
    const readers=readSemantics?await readSemantics(consensus,signal):[];
    const semantic=context=>reconcileScannerSemantics(context,readers,makeItem);
    if(consensus.status==='unresolved'&&consensus.pending?.length){
      consensus=corroborateScannerMc(markedPages,page,numerical,{blankRows,recover:recoverScannerTargets,semantic});
      diagnostics?.consensus(consensus);
    }
    if(consensus.status==='unresolved'&&consensus.pending?.length&&reviewRows){
      const decisions=await reviewRows(consensus,signal);
      signal.throwIfAborted();
      consensus=corroborateScannerMc(markedPages,page,numerical,{blankRows,recover:recoverScannerTargets,semantic,decisions:context=>resolveScannerTargets(context,decisions)});
      diagnostics?.consensus(consensus);
    }
    if(consensus.status==='corroborated')multipleChoice=consensus.blocks;
    else if(numerical.length&&markedPages.length&&
      markedPages[0].rows.every(r=>numerical.some(n=>r.points.every(p=>p.x>=n.bounds.x&&p.x<=n.bounds.x+n.bounds.width&&p.y>=n.bounds.y&&p.y<=n.bounds.y+n.bounds.height)))&&
      !established.components.some(b=>b.kind==='mc'&&!numerical.some(n=>intersects(n.bounds,b.bounds)))&&
      !(native.mc?.rows??[]).some(r=>r.observed?.filter(Boolean).length>=3&&!numerical.some(n=>r.points.every(([x,y])=>x/native.pixelScale>=n.bounds.x&&x/native.pixelScale<=n.bounds.x+n.bounds.width&&y/native.pixelScale>=n.bounds.y&&y/native.pixelScale<=n.bounds.y+n.bounds.height))))multipleChoice=[];
    else throw layoutError('Marked student-page discovery could not corroborate the complete multiple-choice layout ('+consensus.reason+').','marked-mc-consensus');
  }else multipleChoice = multipleChoiceBlocks(established.components.filter(block => block.kind === 'mc'),
    native.mc, numerical, native.pixelScale, page);
  const components = [...multipleChoice, ...numerical];
  if (!components.length) throw layoutError('I could not locate a complete response layout.','no-layout');
  diagnostics?.stage('profile-validation');
  const writingBoxes = scannerWritingBoxes(gray, page, components, matrix);
  return createMarkerlessProfile({
    id: `scanner-${crypto.randomUUID()}`, revision: 1, name: 'Scanner PDF assessment', page, components, writingBoxes,
  });
}
