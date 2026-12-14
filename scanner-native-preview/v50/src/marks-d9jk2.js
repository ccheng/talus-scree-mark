import { grayAt, quantile } from './omr-image.js';
import { project } from './projective.js';
import { captureMcEvidence,captureNrEvidence } from './scanner-bubble-audit.js';
import { evaluateMcRecovery,qualifyMcRecovery } from './scanner-mc-dominance-shadow.js';
import {tolerantGlyphMask,qualifyNrMaskRecovery} from './scanner-nr-mask-tolerance-v17.js';
import {weightedGlyphModes,glyphWitnessCohort,weightedGlyphMeasurement} from './scanner-nr-weighted-shadow-v18.js';

export const thresholdVersion = 'reference-v1';
export const thresholds = Object.freeze({
  maximumBlankFill: .105,
  minimumClearFill: .265,
  maximumRivalFill: .144,
  minimumSeparation: .15,
  minimumOutlineContrast: 28,
  minimumOutlineSupport: .5,
});

const angles = Array.from({ length: 24 }, (_, index) => {
  const radians = index * Math.PI / 12;
  return [Math.cos(radians), Math.sin(radians)];
});
const coreOffsets = [];
for (let y = -.66; y < .67; y += .22) {
  for (let x = -.66; x < .67; x += .22) {
    if (Math.hypot(x, y) <= .68) coreOffsets.push([x, y]);
  }
}

export function observeBubble(image, matrix, option) {
  const { x, y, radius, symbol } = option;
  const source = project(matrix, x, y);
  const edge = project(matrix, x + radius, y);
  const sourceRadius = source && edge ? Math.hypot(edge.x - source.x, edge.y - source.y) : 0;
  const evidence = { x, y, radius, source, sourceRadius };
  if (!source || sourceRadius < 2.5) return { symbol, score: null, quality: { usable: false }, evidence };

  function sample(dx, dy) {
    const point = project(matrix, x + dx * radius, y + dy * radius);
    return point ? grayAt(image, point.x, point.y) : NaN;
  }

  const backgroundSamples = angles.map(([cos, sin]) => sample(cos * 1.55, sin * 1.55));
  const outlineSamples = angles.map(([cos, sin]) => Math.min(
    sample(cos * .84, sin * .84), sample(cos * .96, sin * .96),
    sample(cos * 1.08, sin * 1.08), sample(cos * 1.20, sin * 1.20),
  ));
  const coreSamples = coreOffsets.map(([dx, dy]) => sample(dx, dy));
  if ([...backgroundSamples, ...outlineSamples, ...coreSamples].some((value) => !Number.isFinite(value))) {
    return { symbol, score: null, quality: { usable: false }, evidence };
  }

  const background = quantile(backgroundSamples, .53);
  const outline = quantile(outlineSamples, .27);
  const contrast = background - outline;
  const support = outlineSamples.filter((sample) => background - sample >= Math.max(20, contrast * .30)).length / angles.length;
  const usable = contrast >= thresholds.minimumOutlineContrast && support >= thresholds.minimumOutlineSupport;
  const quality = { usable, contrast, outlineSupport: support, background };

  if (!usable) return { symbol, score: null, quality, evidence };
  const darkness = coreSamples.reduce((sum, sample) =>
    sum + Math.max(0, Math.min(1, (background - sample) / contrast)), 0);
  const rawScore = darkness / coreSamples.length;
  if (option.blankInk === undefined) return { symbol, score: rawScore, quality, evidence };
  // Measure the added fill against the paper area the printed glyph leaves.
  const score = Math.max(0, (rawScore - option.blankInk) / (1 - option.blankInk));
  return { symbol, score, quality, evidence, rawScore, blankInk: option.blankInk };
}

export const maximumPrintedBlankInk = .72;
const isolatedBlankInkLimit = .55;

export function measureNumericalBlankInk(image, matrix, components) {
  return components.map((block) => block.kind === 'mc' ? block : {
    ...block,
    items: block.items.map((item) => {
      const uncalibrated = item.slots.map(({ choices, ...slot }) => ({
        ...slot, choices: choices.map(({ blankInk: _, ...choice }) => choice),
      }));
      const slots = uncalibrated.map(({ choices }) => choices.map((choice) => {
        const { score } = observeBubble(image, matrix, choice);
        return score >= .035 && score <= maximumPrintedBlankInk ? Number(score.toFixed(3)) : null;
      }));
      // A printed grid has ink in many different digits and positions. A
      // stray mark or an isolated printed dot must never become a baseline.
      const printedSlots = item.slots.filter(({ choices }, position) => choices.filter(({ symbol }, choice) =>
        /^[0-9]$/.test(symbol) && slots[position][choice] !== null).length >= 6).length;
      if (printedSlots < 3) return { ...item, slots: uncalibrated };
      // A dense glyph can cover more than half the sampled center. Only
      // allow that baseline when the same digit is dark in several slots.
      const denseDigits = new Set('0123456789'.split('').filter((digit) =>
        item.slots.filter(({ choices }, position) => {
          const index = choices.findIndex(({ symbol }) => symbol === digit);
          return slots[position][index] >= .42;
        }).length >= 3));
      return { ...item, slots: uncalibrated.map(({ choices, ...slot }, position) => ({
        ...slot,
        choices: choices.map((choice, index) => {
          const blankInk = slots[position][index];
          return blankInk === null || (blankInk > isolatedBlankInkLimit && !denseDigits.has(choice.symbol))
            ? choice : { ...choice, blankInk };
        }),
      })) };
    }),
  });
}

function observeGroup(image, matrix, choices) {
  const scores = choices.map((option) => observeBubble(image, matrix, option));
  const ranked = scores.filter(({ score }) => score !== null).sort((a, b) => b.score - a.score);
  const best = ranked[0];
  const runner = ranked[1];
  const rivalFill = runner?.score ?? 0;
  const margin = best ? best.score - rivalFill : null;
  const evidence = { choices: scores, margin };

  if (ranked.length !== scores.length) {
    return { status: 'unreadable', symbol: null, review: true, reasons: ['insufficient-region-evidence'], ...evidence };
  }
  if (runner && runner.score >= thresholds.minimumClearFill) {
    return { status: 'multiple', symbol: null, review: true, reasons: ['multiple-marks'], ...evidence };
  }
  if (best.score <= thresholds.maximumBlankFill) {
    return { status: 'blank', symbol: null, review: false, reasons: [], ...evidence };
  }
  if (best.score >= thresholds.minimumClearFill && rivalFill <= thresholds.maximumRivalFill && margin >= thresholds.minimumSeparation) {
    return { status: 'single', symbol: best.symbol, review: false, reasons: [], ...evidence };
  }
  const reason = rivalFill > thresholds.maximumRivalFill ? 'competing-mark' : 'weak-mark';
  return { status: 'ambiguous', symbol: null, review: true, reasons: [reason], ...evidence };
}

export function readBubbleRegions(image, pageToSource, items, { allowLeadingZeros = false } = {}) {
  const numericalFormat = allowLeadingZeros ? /^[0-9]+(?:\.[0-9]+)? *$/ : /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/;
  return items.map((item) => {
    const fields = { id: item.id, kind: item.kind, bounds: item.bounds };
    if (item.kind === 'mc') {
      const observation = observeGroup(image, pageToSource, item.choices);
      return { ...fields, rawText: observation.symbol, ...observation };
    }

    const slots = item.slots.map(({ id, choices }) => ({ id, ...observeGroup(image, pageToSource, choices) }));
    const unresolved = ['unreadable', 'multiple', 'ambiguous'].find((state) => slots.some(({ status }) => status === state));
    if (unresolved) {
      return { ...fields, slots, status: unresolved, rawText: null, review: true, reasons: [...new Set(slots.flatMap(({ reasons }) => reasons))] };
    }
    const rawText = slots.map(({ symbol }) => symbol ?? ' ').join('');
    const blank = rawText === '    ';
    const review = !blank && !numericalFormat.test(rawText);
    return { ...fields, slots, status: blank ? 'blank' : 'single', rawText, review, reasons: review ? ['nr-format'] : [] };
  });
}

// Scanner-only shadow reading using the already verified local pose.
// No reference pixel or provisional CP29 answer is used in the classifier.
export function evaluateScannerMc(gray,item,primary){
 const out={available:false,independentReview:false,primaryReview:primary.review===true,agree:false,conflict:false,independentOnly:false,primaryOnly:false,bothReview:false};
 const choices=primary.choices??[];
 if(!gray||item.kind!=='mc'||choices.length!==item.choices.length||choices.length<2)return {comparison:out,reading:null};
 const regions=choices.map((c,k)=>({symbol:c.symbol,x:c.evidence?.source?.x,y:c.evidence?.source?.y,radius:c.evidence?.sourceRadius,expected:item.choices[k].symbol}));
 if(regions.some(c=>c.symbol!==c.expected||![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<2.5||c.x-1.55*c.radius<0||c.y-1.55*c.radius<0||c.x+1.55*c.radius>=gray.width||c.y+1.55*c.radius>=gray.height))return {comparison:out,reading:null};
 if(regions.some((c,k)=>regions.slice(k+1).some(d=>Math.hypot(c.x-d.x,c.y-d.y)<=c.radius+d.radius)))return {comparison:out,reading:null};
 const [r]=readBubbleRegions(gray,[1,0,0,0,1,0,0,0,1],[{...item,choices:regions}]);
 const a=!r.review,b=!primary.review;
 const agree=a&&b&&r.status===primary.status&&r.rawText===primary.rawText;
 return {reading:r,comparison:{...out,available:true,independentReview:!a,agree,conflict:a&&b&&!agree,independentOnly:a&&!b,primaryOnly:!a&&b,bothReview:!a&&!b}};
}

export function compareScannerMcShadow(gray,item,primary){return evaluateScannerMc(gray,item,primary).comparison;}
export function promoteScannerMc(gray,item,primary,{recover=true}={}){
 const {reading,comparison}=evaluateScannerMc(gray,item,primary);
 const {inferred,confidence,...base}=primary;
 const trace={...primary.recognitionTrace,lowConfidence:reading?.review===true||!reading};
 const mcRecovery=evaluateMcRecovery(gray,reading,primary);
 const fields={...base,mcShadow:comparison,recognitionEngine:'scanner-independent-mc',recognitionTrace:trace,bubbleAudit:captureMcEvidence(primary,reading),mcRecovery};
 if(!reading||comparison.conflict||primary.recognitionTrace?.unobservable){
  return {...fields,status:'ambiguous',symbol:null,rawText:null,review:true,reasons:[comparison.conflict?'mc-engine-disagreement':'insufficient-region-evidence']};
 }
 const mcOperationalRecovery=qualifyMcRecovery(mcRecovery,reading);
 if(recover&&mcOperationalRecovery.accepted){const symbol=mcRecovery.candidate;return {...fields,mcOperationalRecovery,status:'single',symbol,rawText:symbol,review:false,reasons:['dominant-mark-recovery',mcOperationalRecovery.method],recognitionEngine:'scanner-dominant-mark-recovery',recognitionTrace:{...trace,lowConfidence:false}};}
 return {...fields,...(recover?{mcOperationalRecovery}:{}),status:reading.status,symbol:reading.symbol,rawText:reading.rawText,review:reading.review,reasons:reading.reasons};
}

// D9k: derive printed-glyph evidence from repeated symbols on the SAME scan.
// No student reference or answer key is used as a photometric baseline.
const nrIdentity=[1,0,0,0,1,0,0,0,1];
function glyphSite(gray,matrix,c){
 const {blankInk:_,...choice}=c;
 const o=observeBubble(gray,matrix,choice);
 if(!o.quality?.usable||!Number.isFinite(o.score)||!o.evidence?.source)return null;
 const {background,contrast}=o.quality;
 const pattern=coreOffsets.map(([dx,dy])=>{
  const p=project(matrix,c.x+dx*c.radius,c.y+dy*c.radius);
  return p?Math.max(0,Math.min(1,(background-grayAt(gray,p.x,p.y))/contrast)):NaN;
 });
 if(pattern.some(v=>!Number.isFinite(v)))return null;
 return {choice,score:o.score,pattern,radius:o.evidence.sourceRadius,paper:pattern.filter(v=>v<=.18).length/pattern.length};
}
function glyphBaseline(target,sites){
 // Require two mutually similar, sparse witnesses; do not use a universal dark fill as print.
 const cohort=sites.filter(s=>s.choice.symbol===target.choice.symbol&&s.radius/target.radius>=.75&&s.radius/target.radius<=1.34&&s.score<=.65&&s.paper>=.24).sort((a,b)=>a.score-b.score);
 for(const a of cohort.slice(0,3)){
  const near=cohort.filter(b=>Math.abs(a.score-b.score)<=.09&&a.pattern.reduce((sum,v,k)=>sum+Math.abs(v-b.pattern[k]),0)/a.pattern.length<=.20);
  if(near.length>=2){
   const scores=near.map(s=>s.score).sort((a,b)=>a-b);
   return scores[Math.floor((scores.length-1)/2)];
  }
 }
 return null;
}
export function readScannerNumerical(gray,matrix,items){
 const validItems=items.filter(i=>i.kind==='nr'&&i.slots?.length===4&&i.slots.every(s=>s.choices.length>=10&&new Set(s.choices.map(c=>c.symbol)).size===s.choices.length&&'0123456789'.split('').every(d=>s.choices.some(c=>c.symbol===d))));
 const byChoice=new Map(),sites=[];
 for(const i of validItems)for(const slot of i.slots)for(const c of slot.choices){
  const site=glyphSite(gray,matrix,c);byChoice.set(c,site);if(site)sites.push(site);
 }
 return items.map(item=>{
  const unavailable=()=>({id:item.id,kind:'nr',status:'unreadable',rawText:null,review:true,reasons:['nr-print-cohort-unavailable'],nrIndependentTrace:{available:false,independentReview:true}});
  if(!validItems.includes(item))return unavailable();
  let missing=false;
  const slots=item.slots.map(s=>({...s,choices:s.choices.map(c=>{
   const site=byChoice.get(c),baseline=site?glyphBaseline(site,sites):null;
   if(baseline===null){missing=true;return c;}
   const {blankInk:_,...choice}=c;return {...choice,blankInk:baseline};
  })}));
  if(missing)return unavailable();
  const [r]=readBubbleRegions(gray,matrix,[{...item,slots}]);
  return {...r,nrIndependentTrace:{available:true,independentReview:r.review===true}};
 });
}
export function scannerNumericalSourceItems(items,observations){
 const byId=new Map(observations.map(i=>[i.id,i]));
 return items.filter(i=>i.kind==='nr').flatMap(i=>{
  const o=byId.get(i.id);
  if(!o||o.recognitionTrace?.unobservable||o.slots?.length!==i.slots.length)return [];
  const slots=i.slots.map((s,j)=>{
   const choices=o.slots[j].choices??[];
   if(choices.length!==s.choices.length)return null;
   const regions=choices.map((c,k)=>({symbol:c.symbol,x:c.evidence?.source?.x,y:c.evidence?.source?.y,radius:c.evidence?.sourceRadius,expected:s.choices[k].symbol}));
   if(regions.some(c=>c.symbol!==c.expected||![c.x,c.y,c.radius].every(Number.isFinite)||c.radius<2.5))return null;
   return {...s,choices:regions};
  });
  if(slots.some(s=>!s))return [];
  const all=slots.flatMap(s=>s.choices);
  if(all.some((a,k)=>all.slice(k+1).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<=a.radius+b.radius)))return [];
  return [{...i,slots}];
 });
}
// v12 scanner student selection. No key or reference answer enters this function.
export function selectOperationalScannerNr(primary,combined,ensemble,mask){
 if(primary.kind!=='nr')return primary;
 const {confidence,inferred,provisionalText,provisionalWrong,...base}=primary;
 const trace={...primary.recognitionTrace};
 const multiple=r=>!!r&&(r.status==='multiple'||r.provisionalWrong===true||r.nrEnsembleTrace?.multiple===true||r.slots?.some(s=>s.status==='multiple'));
 const conflict=r=>!!r&&(r.nrEnsembleTrace?.conflict===true||r.nrJointTrace?.initialConflict===true);
 const decisive=r=>!!r&&r.review===false&&['single','blank'].includes(r.status);
 const refuse=(reason,multi=false)=>({...base,bubbleAudit:captureNrEvidence(primary,null,null,null,null,null),status:multi?'multiple':'ambiguous',rawText:null,review:true,reasons:[reason],slots:(primary.slots??[]).map(s=>({...s,symbol:null,status:'ambiguous',review:true,reasons:[reason]})),recognitionEngine:'scanner-nr-mask-ensemble',recognitionTrace:{...trace,lowConfidence:true},nrOperational:{accepted:false,reason}});
 if(trace.unobservable)return refuse('nr-unobservable-geometry');
 if([primary,combined,ensemble,mask].some(multiple))return refuse('multiple-marks',true);
 if([combined,ensemble,mask].some(conflict))return refuse('nr-engine-disagreement');
 if(!decisive(combined))return refuse('nr-ensemble-unresolved');
 const raw=combined.rawText;
 if(typeof raw!=='string'||raw.length!==4||(combined.status==='blank'?raw!=='    ':! /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(raw))||primary.slots?.length!==4||combined.slots?.length!==4)return refuse('nr-invalid-reading');
 if(primary.slots.some((s,j)=>!s.choices?.length||(raw[j]!==' '&&!s.choices.some(c=>c.symbol===raw[j]))||combined.slots[j].review!==false||combined.slots[j].status!==(raw[j]===' '?'blank':'single')||(combined.slots[j].symbol??' ')!==raw[j]))return refuse('nr-invalid-reading');
 if(decisive(primary)&&((primary.status==='blank'?'    ':primary.rawText)!==raw||primary.status!==combined.status))return refuse('nr-engine-disagreement');
 const slots=primary.slots.map((s,j)=>({...s,symbol:raw[j]===' '?null:raw[j],status:raw[j]===' '?'blank':'single',review:false,reasons:[]}));
 return {...base,status:combined.status,rawText:raw,review:false,reasons:[],slots,recognitionEngine:'scanner-nr-mask-ensemble',recognitionTrace:{...trace,lowConfidence:false},nrOperational:{accepted:true,reason:'accepted'}};
}

export function compareScannerNumerical(gray,items,observations,bank=[],exclude=null,{promote=false,weightedShadow=promote}={}){
 const source=scannerNumericalSourceItems(items,observations);
 const candidates=readScannerNumerical(gray,nrIdentity,source);
 const joint=new Map(readScannerNumericalJoint(gray,nrIdentity,source).map(r=>[r.id,r]));
 const residual=readScannerNumericalJoint(gray,nrIdentity,source,nrAblationOptions.residual);
 const ablations=compareNrAblation(gray,nrIdentity,source,candidates,{residual});
 const ensemble=readNrEnsemble(gray,nrIdentity,source,candidates,bank,exclude,residual);
 const masks=readStudentNrMask(gray,source);
 const tolerantMasks=promote&&[...masks.values()].some(r=>r.status==='multiple')?readStudentNrMask(gray,source,{tolerant:true}):new Map();
 // Run independent shadow measurements after the frozen baseline readers.
 // Any research failure leaves the v17 operational decision untouched.
 let weighted=new Map(),weightedError=false;
 if(promote&&weightedShadow){try{weighted=readStudentNrWeightedShadow(gray,source);}catch{weightedError=true;}}
 const byId=new Map(candidates.map(i=>[i.id,i]));
 return observations.map(o=>{
  if(o.kind!=='nr')return o;
  const r=byId.get(o.id),available=r?.nrIndependentTrace?.available===true;
  const a=available&&!r.review,b=!o.review;
  const agree=a&&b&&r.status===o.status&&r.rawText===o.rawText;
  const j=joint.get(o.id);
  const e=ensemble.get(o.id),m=masks.get(o.id);
  const combined=arbitrateNrReadings([e?.combined,m]);
  let operational=promote?selectOperationalScannerNr(o,combined,e?.combined,m):o;
  const tolerant=tolerantMasks.get(o.id);
  let nrMaskRecovery=null;
  if(promote&&operational.nrOperational?.reason==='multiple-marks'&&m?.status==='multiple'){
   nrMaskRecovery=qualifyNrMaskRecovery(o,r,e?.margin,e?.cross,e?.combined,m,tolerant);
   if(nrMaskRecovery.accepted){const revised=arbitrateNrReadings([e?.combined,tolerant]),next=selectOperationalScannerNr(o,revised,e?.combined,tolerant);if(next.nrOperational?.accepted)operational={...next,recognitionEngine:'scanner-nr-tolerant-mask',nrOperational:{accepted:true,reason:'glyph-mask-tolerance-recovery'}};else nrMaskRecovery={accepted:false,reason:'operational-veto'};}
  }
  const shadow=weighted.get(o.id),extra=promote&&weightedShadow?{tolerant:shadow?.tolerant,feathered:shadow?.feathered,empirical:shadow?.empirical}:null;
  const weightedTrials=extra?Object.fromEntries(weightedGlyphModes.map(name=>{const reader=extra[name],trial=qualifyNrMaskRecovery(o,r,e?.margin,e?.cross,e?.combined,m,reader);return [name,{...compareNrJoint(reader,operational),wouldRecover:!operational.nrOperational?.accepted&&trial.accepted===true,trialReason:trial.reason}];})):null;
  return {...operational,...(promote?{nrMaskRecovery,bubbleAudit:captureNrEvidence(o,combined,r,e?.margin,e?.cross,m,tolerant,nrMaskRecovery?.accepted===true,extra),...(extra?{nrWeightedShadow:{...weightedTrials,tolerant:compareNrJoint(extra.tolerant,operational),error:weightedError}}:{})}:{}),nrStudentMask:compareNrJoint(m,e?.combined),nrStudentMaskEnsemble:compareNrEnsemble(combined,e?.combined),nrStudentAudit:{...studentNrAuditReadings(o,r,j,e,m,combined),operational:nrAuditReading(operational),...(extra?Object.fromEntries(Object.entries(extra).map(([name,v])=>[name,nrAuditReading(v)])):{})},nrCross:e?.crossTrace,nrEnsembleLocal:e?.localTrace,nrEnsembleCross:e?.combinedTrace,nrAblations:ablations.get(o.id)??{},nrJoint:compareNrJoint(j,r),nrJointCp29:compareNrJoint(j,o),nrShadow:{available,independentReview:available&&r.review,primaryReview:o.review===true,agree,conflict:a&&b&&!agree,independentOnly:a&&!b,primaryOnly:available&&!a&&b,bothReview:available&&!a&&!b}};
 });
}

// D9k.2–3: coupled Bernoulli bubble inference. No softmax or forced slot winner.
// Scores are model probabilities, not empirically calibrated confidence.
const clamp01=x=>Math.min(1,Math.max(0,x));
const sigmoid=x=>1/(1+Math.exp(-x));
const patternDistance=(a,b)=>a.reduce((n,v,k)=>n+Math.abs(v-b[k]),0)/a.length;
function weightedMedian(values,weights){
 const ordered=values.map((v,k)=>[v,weights[k]]).sort((a,b)=>a[0]-b[0]);
 const half=weights.reduce((a,b)=>a+b,0)/2;let sum=0;
 for(const [v,w] of ordered){sum+=w;if(sum>=half)return v;}
 return ordered.at(-1)?.[0];
}
export function inferNumericalGrid(sites,{maxIterations=12,vertical=true,tolerance=.012,spatial=true,anchorOnePass=false}={}){
 const rows=new Map(),columns=new Map();
 for(const s of sites){const row=rows.get(s.symbol)??[];row.push(s);rows.set(s.symbol,row);const col=columns.get(s.slot)??[];col.push(s);columns.set(s.slot,col);}
 const usable=s=>s&&Number.isFinite(s.score)&&s.score>=0&&s.score<=1&&Number.isFinite(s.radius)&&s.radius>0&&Array.isArray(s.pattern)&&s.pattern.length>0&&s.pattern.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&Number.isFinite(s.paper);
 const sparse=s=>usable(s)&&s.score<=.65&&s.paper>=.24;
 const peers=(s)=>rows.get(s.symbol).filter(t=>sparse(t)&&t.radius/s.radius>=.75&&t.radius/s.radius<=1.34&&t.pattern.length===s.pattern.length);
 let state=new Map(sites.map(s=>[s,{p:.5,photo:.5,baseline:null,pattern:null,witnesses:0}]));
 const otherStrong=(s,old)=>columns.get(s.slot).some(t=>t!==s&&(old.get(t)?.photo??.5)>=.95);
 function fit(s,old,initial){
  if(!usable(s))return null;
  if(anchorOnePass){
   const candidates=peers(s).sort((a,b)=>a.score-b.score);
   for(const a of candidates.slice(0,3)){
    const near=candidates.filter(b=>Math.abs(a.score-b.score)<=.09&&patternDistance(a.pattern,b.pattern)<=.20);
    if(new Set(near.map(t=>t.slot)).size>=2)return {baseline:weightedMedian(near.map(t=>t.score),near.map(()=>1)),pattern:a.pattern.map((_,k)=>weightedMedian(near.map(t=>t.pattern[k]),near.map(()=>1))),witnesses:near.length};
   }
   return null;
  }
  const candidates=peers(s).filter(t=>initial||(old.get(t)?.photo??.5)<.85);
  const anchors=candidates.slice().sort((a,b)=>a.score-b.score);
  let best=null;
  for(const a of anchors){
   // Slightly wider cohorts require independent vertical evidence, not merely a low row rank.
   const cohort=candidates.filter(b=>{
    const backed=vertical&&!initial&&otherStrong(a,old)&&otherStrong(b,old);
    return Math.abs(a.score-b.score)<=(backed?.16:.09)&&patternDistance(a.pattern,b.pattern)<=(backed?.30:.20);
   });
   if(new Set(cohort.map(t=>t.slot)).size<2)continue;
   const weights=cohort.map(t=>initial?1:Math.max(.025,(1-old.get(t).p)**2)*(vertical&&otherStrong(t,old)?1.6:1));
   const baseline=weightedMedian(cohort.map(t=>t.score),weights);
   const pattern=a.pattern.map((_,k)=>weightedMedian(cohort.map(t=>t.pattern[k]),weights));
   if(!best||baseline<best.baseline-.015||Math.abs(baseline-best.baseline)<=.015&&cohort.length>best.witnesses)best={baseline,pattern,witnesses:cohort.length};
  }
  return best;
 }
 function step(old,initial){
  const next=new Map();
  for(const s of sites){
   const f=fit(s,old,initial);
   if(!f){next.set(s,{p:.5,photo:.5,baseline:null,pattern:null,witnesses:0});continue;}
   const residual=Math.max(0,(s.score-f.baseline)/Math.max(.35,1-f.baseline));
   // Spatial added ink is supplementary; small shifts of a printed glyph are not a mark.
   const extra=s.pattern.reduce((n,v,k)=>n+Math.max(0,v-f.pattern[k]-.12),0)/s.pattern.length;
   const signal=spatial?Math.max(residual,Math.max(0,extra-.07)):residual;
   const logit=(signal-.185)/.045,photo=sigmoid(logit);
   // A soft negative message only for uncertain evidence. Strong marks are never suppressed.
   const rivals=columns.get(s.slot).filter(t=>t!==s).map(t=>old.get(t)?.photo??.5);
   const pressure=vertical&&!initial&&photo>.15&&photo<.85?Math.min(.55,rivals.reduce((n,p)=>n+Math.max(0,p-.85),0)*3):0;
   const proposal=sigmoid(logit-pressure);
   const previous=old.get(s),p=initial||previous.baseline===null?proposal:photo>=.85||photo<=.15?proposal:.5*previous.p+.5*proposal;
   next.set(s,{...f,p,photo,signal,residual,extra});
  }
  return next;
 }
 state=step(state,true);const initial=state;let converged=false,iterations=0,delta=1,acquired=0;
 for(let t=0;t<maxIterations;t++){
  const next=step(state,false);delta=0;
  for(const s of sites){
   const a=state.get(s),b=next.get(s);
   delta=Math.max(delta,Math.abs(a.p-b.p),a.baseline===null!== (b.baseline===null)?1:Math.abs((a.baseline??0)-(b.baseline??0)),a.pattern&&b.pattern?patternDistance(a.pattern,b.pattern):0);
  }
  state=next;iterations=t+1;if(delta<=tolerance){converged=true;break;}
 }
 for(const s of sites)if(initial.get(s).baseline===null&&state.get(s).baseline!==null)acquired++;
 return {state,initial,iterations,converged,delta,acquired};
}
export function interpretNumericalGrid(items,byChoice,inference,{initial=false,slotRule='strict'}={}){
 const states=initial?inference.initial:inference.state;
 return items.map(item=>{
  let unknown=0,calibrated=0,filled=0,uncertainBubbles=0,spatialElevated=0,baselineChanged=0,weakSlots=0,rivalSlots=0,marginSlots=0;
  const slots=item.slots.map(slot=>{
   const choices=slot.choices.map(c=>{
    const s=byChoice.get(c),v=states.get(s);
    const supported=v?.baseline!==null&&v?.baseline!==undefined;
    if(supported)calibrated++;else unknown++;
    const state=!supported?'unknown':v.p>=.85?'filled':v.p<=.15&&v.photo<=.20?'unfilled':'uncertain';
    if(state==='filled')filled++;if(state==='uncertain')uncertainBubbles++;
    if(supported&&v.signal-v.residual>.025)spatialElevated++;
    const first=inference.initial.get(s);if(supported&&first?.baseline!=null&&Math.abs(first.baseline-v.baseline)>.025)baselineChanged++;
    return {symbol:c.symbol,probability:supported?v.p:null,state,signal:supported?v.signal:null};
   });
   const marks=choices.filter(c=>c.state==='filled');
   const uncertain=choices.some(c=>c.state==='unknown'||c.state==='uncertain');
   if(marks.length>=2)return {id:slot.id,status:'multiple',symbol:null,review:true,choices};
   if(slotRule==='margin'){
    // Same conservative residual thresholds as the frozen one-pass classifier.
    // Independent probabilities remain intact: no winner normalization, and
    // two strong signals always win over any singleton proposal.
    const ranked=choices.filter(c=>c.signal!=null).sort((a,b)=>b.signal-a.signal);
    const top=ranked[0],rival=ranked[1]?.signal??0;
    if(rival>=thresholds.minimumClearFill)return {id:slot.id,status:'multiple',symbol:null,review:true,choices};
    if(ranked.length!==choices.length)return {id:slot.id,status:'ambiguous',symbol:null,review:true,choices};
    if(top.signal<=thresholds.maximumBlankFill)return {id:slot.id,status:'blank',symbol:null,review:false,choices};
    if(top.signal>=thresholds.minimumClearFill&&rival<=thresholds.maximumRivalFill&&top.signal-rival>=thresholds.minimumSeparation)return {id:slot.id,status:'single',symbol:top.symbol,review:false,choices};
    if(top.signal<thresholds.minimumClearFill)weakSlots++;if(rival>thresholds.maximumRivalFill)rivalSlots++;if(top.signal-rival<thresholds.minimumSeparation)marginSlots++;
    return {id:slot.id,status:'ambiguous',symbol:null,review:true,choices};
   }
   if(uncertain){const ranked=choices.filter(c=>c.signal!=null).sort((a,b)=>b.signal-a.signal);const top=ranked[0]?.signal??0,rival=ranked[1]?.signal??0;if(top>thresholds.maximumBlankFill&&top<thresholds.minimumClearFill)weakSlots++;if(rival>thresholds.maximumBlankFill)rivalSlots++;if(top-rival<thresholds.minimumSeparation)marginSlots++;return {id:slot.id,status:'ambiguous',symbol:null,review:true,choices};}
   return {id:slot.id,status:marks.length?'single':'blank',symbol:marks[0]?.symbol??null,review:false,choices};
  });
  const multiple=slots.some(s=>s.status==='multiple');
  const stable=initial||inference.converged;
  const raw=slots.map(s=>s.symbol??' ').join('');
  const blank=raw==='    ';
  const invalid=!blank&&!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(raw);
  const review=multiple||!stable||slots.some(s=>s.review)||invalid;
  const status=multiple?'multiple':review?'ambiguous':blank?'blank':'single';
  return {id:item.id,kind:'nr',bounds:item.bounds,slots,status,rawText:review?null:raw,review,reasons:multiple?['multiple-marks']:!stable?['nr-inference-not-converged']:unknown?['nr-print-cohort-unavailable']:slots.some(s=>s.review)?['nr-uncertain-bubble']:invalid?['nr-format']:[],
   provisionalWrong:multiple,
   nrJointTrace:{available:calibrated>0,converged:stable,iterations:inference.iterations,unknown,calibrated,filled,multiple,review,uncertainBubbles,spatialElevated,baselineChanged,weakSlots,rivalSlots,marginSlots,unknownReview:unknown>0,nonconvergedReview:!stable,uncertainReview:slots.some(s=>s.status==='ambiguous'),formatReview:invalid&&!slots.some(s=>s.review),acquired:item.slots.flatMap(s=>s.choices).filter(c=>{const s=byChoice.get(c);return inference.initial.get(s)?.baseline===null&&states.get(s)?.baseline!=null;}).length}};
 });
}
export function readScannerNumericalJoint(gray,matrix,items,options={}){
 const valid=items.filter(i=>i.kind==='nr'&&i.slots?.length===4&&i.slots.every(s=>s.choices.length>=10&&new Set(s.choices.map(c=>c.symbol)).size===s.choices.length&&'0123456789'.split('').every(d=>s.choices.some(c=>c.symbol===d))));
 const sites=[],byChoice=new Map();
 for(const i of valid)for(const [j,slot] of i.slots.entries())for(const c of slot.choices){
  const measurement=glyphSite(gray,matrix,c);
  const s={...measurement,symbol:c.symbol,slot:i.id+':'+j};
  byChoice.set(c,s);sites.push(s);
 }
 const inference=inferNumericalGrid(sites,options);
 const output=interpretNumericalGrid(valid,byChoice,inference,{slotRule:options.slotRule});
 const initial=interpretNumericalGrid(valid,byChoice,inference,{initial:true,slotRule:options.slotRule});
 const start=new Map(initial.map(i=>[i.id,i]));
 return items.map(i=>{
  const r=output.find(o=>o.id===i.id);
  if(!r)return {id:i.id,kind:'nr',status:'unreadable',rawText:null,review:true,reasons:['nr-geometry-unavailable'],nrJointTrace:{available:false,review:true,converged:false}};
  const a=start.get(i.id);
  return {...r,nrJointTrace:{...r.nrJointTrace,initialReview:a.review,initialConflict:!a.review&&!r.review&&(a.status!==r.status||a.rawText!==r.rawText)}};
 });
}
export function compareNrJoint(joint,control){
 const available=joint?.nrJointTrace?.available===true;
 const a=available&&!joint.review,b=!!control&&!control.review;
 return {...joint?.nrJointTrace,available,review:!a,controlReview:!b,agree:a&&b&&joint.status===control.status&&joint.rawText===control.rawText,conflict:a&&b&&(joint.status!==control.status||joint.rawText!==control.rawText),jointOnly:a&&!b,controlOnly:!a&&b,bothReview:!a&&!b};
}

// D9k.3a–b: isolate interpretation, spatial likelihood, glyph estimator,
// and vertical feedback. Frozen D9k and D9k23 outputs remain controls.
export const nrAblationOptions=Object.freeze({
 margin:{slotRule:'margin'},
 residual:{slotRule:'margin',spatial:false},
 anchored:{slotRule:'margin',spatial:false,anchorOnePass:true},
 noVertical:{slotRule:'margin',vertical:false}
});
export function compareNrAblation(gray,matrix,items,control,precomputed={}){
 const controls=new Map(control.map(r=>[r.id,r]));
 const out=new Map(items.map(i=>[i.id,{}]));
 for(const [name,options] of Object.entries(nrAblationOptions)){
  for(const r of precomputed[name]??readScannerNumericalJoint(gray,matrix,items,options)){
   const c=controls.get(r.id);out.get(r.id)[name]=compareNrJoint(r,c);
  }
 }
 return out;
}

// D9k.4: batch-local glyph witnesses. No answer strings, IDs, coordinates,
// page rasters or reference images in the witness bank. Page ordinal is used
// only to exclude the target page from its own cross-page calibration.
export function collectNrWitnessPage(gray,matrix,items,page){
 const measured=[];
 for(const i of items.filter(i=>i.kind==='nr'))for(const [j,slot] of i.slots.entries())for(const c of slot.choices){
  const v=glyphSite(gray,matrix,c);
  if(v&&v.score<=.65&&v.paper>=.24)measured.push({...v,symbol:c.symbol,slot:i.id+':'+j});
 }
 const records=[];
 for(const symbol of new Set(measured.map(v=>v.symbol))){
  const row=measured.filter(v=>v.symbol===symbol).sort((a,b)=>a.score-b.score);
  for(const a of row.slice(0,3)){
   const near=row.filter(b=>Math.abs(a.score-b.score)<=.09&&patternDistance(a.pattern,b.pattern)<=.20&&b.radius/a.radius>=.75&&b.radius/a.radius<=1.34);
   if(new Set(near.map(v=>v.slot)).size<2)continue;
   const weights=near.map(()=>1);
   records.push({symbol,page,score:weightedMedian(near.map(v=>v.score),weights),radius:weightedMedian(near.map(v=>v.radius),weights),pattern:a.pattern.map((_,k)=>weightedMedian(near.map(v=>v.pattern[k]),weights)),witnesses:near.length});
   break;
  }
 }
 return records;
}
export function collectScannerNrWitnesses(gray,items,observations,page){
 return collectNrWitnessPage(gray,nrIdentity,scannerNumericalSourceItems(items,observations),page);
}
function crossPageCohort(symbol,radius,bank,exclude){
 const eligible=bank.filter(v=>v.symbol===symbol&&v.page!==exclude&&v.witnesses>=2&&v.radius/radius>=.75&&v.radius/radius<=1.34&&Number.isFinite(v.score)&&v.score>=0&&v.score<=.65&&Array.isArray(v.pattern)&&v.pattern.length===coreOffsets.length&&v.pattern.every(x=>Number.isFinite(x)&&x>=0&&x<=1)).sort((a,b)=>a.score-b.score);
 // Use one record per page, with a mutually compatible majority (at least 3).
 for(const a of eligible.slice(0,3)){
  const near=[...new Map(eligible.filter(b=>Math.abs(a.score-b.score)<=.08&&patternDistance(a.pattern,b.pattern)<=.18).map(b=>[b.page,b])).values()];
  const pages=new Set(eligible.map(v=>v.page)).size;
  if(near.length<3||near.length<Math.ceil(pages*.6))continue;
  const w=near.map(()=>1);
  return {baseline:weightedMedian(near.map(v=>v.score),w),pattern:a.pattern.map((_,k)=>weightedMedian(near.map(v=>v.pattern[k]),w)),pages:near.length};
 }
 return null;
}
export function readScannerNumericalCross(gray,matrix,items,bank=[],exclude=null){
 const valid=items.filter(i=>i.kind==='nr'&&i.slots?.length===4&&i.slots.every(s=>s.choices.length>=10&&new Set(s.choices.map(c=>c.symbol)).size===s.choices.length&&'0123456789'.split('').every(d=>s.choices.some(c=>c.symbol===d))));
 const byChoice=new Map(),sites=[];
 for(const i of valid)for(const [j,slot] of i.slots.entries())for(const c of slot.choices){
  const site=glyphSite(gray,matrix,c);
  const s={...site,symbol:c.symbol,slot:i.id+':'+j};sites.push(s);byChoice.set(c,s);
 }
 const cohorts=new Map(sites.map(s=>[s,Number.isFinite(s.radius)?crossPageCohort(s.symbol,s.radius,bank,exclude):null]));
 // Verify that the target form uses compatible print, using multiple
 // distinct digits with locally sparse evidence. No target answer is used.
 const compatible=new Set(sites.filter(s=>{const c=cohorts.get(s);return c&&s.score<=.65&&s.paper>=.24&&Math.abs(s.score-c.baseline)<=.10&&patternDistance(s.pattern,c.pattern)<=.22;}).map(s=>s.symbol));
 const verified=compatible.size>=6;
 const state=new Map();
 for(const s of sites){
  const c=verified?cohorts.get(s):null;
  if(!c||!Number.isFinite(s.score)){state.set(s,{baseline:null,p:.5,photo:.5});continue;}
  const signal=Math.max(0,(s.score-c.baseline)/(1-c.baseline));
  const p=sigmoid((signal-.185)/.045);
  state.set(s,{...c,p,photo:p,signal,residual:signal});
 }
 const inf={state,initial:state,converged:true,iterations:0};
 const r=interpretNumericalGrid(valid,byChoice,inf,{slotRule:'margin'});
 return items.map(i=>{
  const x=r.find(v=>v.id===i.id);
  if(!x)return {id:i.id,kind:'nr',status:'unreadable',rawText:null,review:true,reasons:['nr-cross-geometry-unavailable'],nrJointTrace:{available:false,review:true,crossCompatible:false}};
  return {...x,nrJointTrace:{...x.nrJointTrace,crossCompatible:verified,compatibleGlyphs:compatible.size,externalSites:x.nrJointTrace.calibrated}};
 });
}
// D9k.5: no majority vote or forced answer. Preserve every strong
// multiple-mark observation and every decisive disagreement.
export function arbitrateNrReadings(readings){
 const candidates=readings.filter(r=>r);
 const multiple=candidates.some(r=>r.status==='multiple'||r.provisionalWrong||r.slots?.some(s=>s.status==='multiple'));
 const decisive=candidates.filter(r=>!r.review&&['single','blank'].includes(r.status)&&typeof r.rawText==='string');
 const conflict=candidates.some(r=>r.nrJointTrace?.initialConflict===true)||decisive.some(r=>r.status!==decisive[0].status||r.rawText!==decisive[0].rawText);
 const base=decisive[0]??candidates[0]??{};
 const selected=multiple?{...base,status:'multiple',rawText:null,review:true,provisionalWrong:true,reasons:['multiple-marks']}:conflict?{...base,status:'ambiguous',rawText:null,review:true,provisionalWrong:false,reasons:['nr-engine-disagreement']}:decisive.length?{...base,review:false}: {...base,status:'ambiguous',rawText:null,review:true,reasons:['nr-ensemble-unresolved']};
 return {...selected,nrEnsembleTrace:{available:candidates.some(r=>r.nrJointTrace?.available||r.nrIndependentTrace?.available),review:selected.review===true,multiple,conflict,decisive:decisive.length,consensus:decisive.length>=2&&!multiple&&!conflict}};
}
export function readNrEnsemble(gray,matrix,items,onePass,bank=[],exclude=null,precomputedMargin=null){
 const margin=precomputedMargin??readScannerNumericalJoint(gray,matrix,items,{slotRule:'margin',spatial:false});
 const cross=readScannerNumericalCross(gray,matrix,items,bank,exclude);
 const map=(rs)=>new Map(rs.map(r=>[r.id,r]));
 const a=map(onePass),b=map(margin),c=map(cross);
 return new Map(items.map(i=>{
  const o=a.get(i.id),m=b.get(i.id),x=c.get(i.id);
  const local=arbitrateNrReadings([o,m]),combined=arbitrateNrReadings([o,m,x]);
  return [i.id,{local,combined,cross:x,margin:m,localTrace:compareNrEnsemble(local,o),combinedTrace:compareNrEnsemble(combined,o),crossTrace:compareNrJoint(x,o)}];
 }));
}
export function compareNrEnsemble(r,control){
 const t=r?.nrEnsembleTrace??{},a=!r?.review&&!!r,b=!!control&&!control.review;
 return {...t,controlReview:!b,agree:a&&b&&r.rawText===control.rawText&&r.status===control.status,decisionConflict:a&&b&&(r.rawText!==control.rawText||r.status!==control.status),ensembleOnly:a&&!b,controlOnly:!a&&b,bothReview:!a&&!b};
}

// D9k.4d–g: key-native outer-edge refinement and glyph-exterior ink.
// Geometry is fitted in source pixels, not transferred from student positions.
const keyAngles=Array.from({length:32},(_,i)=>[Math.cos(i*Math.PI/16),Math.sin(i*Math.PI/16)]);
const keyCore=[];
for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(Math.hypot(x,y)<=6)keyCore.push([x/8,y/8]);
const keyMean=a=>a.reduce((n,v)=>n+v,0)/a.length;
export function refineKeyNrRing(gray,matrix,c){
 const p=project(matrix,c.x,c.y),e=project(matrix,c.x+c.radius,c.y);
 const radius=p&&e?Math.hypot(e.x-p.x,e.y-p.y):0;
 const original=observeBubble(gray,matrix,c);
 const fail=reason=>({region:null,reason,originalUsable:original.quality?.usable===true});
 if(!p||radius<2.5||radius>40)return fail('source-radius');
 const limit=Math.min(2.8,.36*radius),step=Math.max(.35,limit/4),offsets=[0];
 for(let d=step;d<=limit+.001;d+=step)offsets.push(-d,d);
 const candidates=[];
 for(const dx of offsets)for(const dy of offsets){
  if(Math.hypot(dx,dy)>limit+.001)continue;
  const x=p.x+dx,y=p.y+dy,edges=[],quadrants=[0,0,0,0];
  for(const [i,[u,v]] of keyAngles.entries()){
   const at=k=>grayAt(gray,x+k*radius*u,y+k*radius*v);
   const paper=at(1.52);if(!Number.isFinite(paper)||paper<110)continue;
   let best=null;
   for(let k=.72;k<=1.401;k+=.04){
    const inner=at(k-.10),outer=at(k+.10),gap=outer-inner;
    if(gap>=Math.max(24,paper*.14)&&outer>=paper-35&&(!best||gap>best.gap))best={k,gap};
   }
   if(best){edges.push(best);quadrants[Math.floor(i/8)]++;}
  }
  if(edges.length<24||quadrants.some(n=>n<5))continue;
  const r=quantile(edges.map(v=>v.k),.5),rms=Math.sqrt(keyMean(edges.map(v=>(v.k-r)**2)));
  if(rms>.105||r<.78||r>1.32)continue;
  const score=edges.length/32+keyMean(edges.map(v=>Math.min(200,v.gap)))/200-4*rms-.06*Math.hypot(dx,dy)/limit;
  candidates.push({x,y,radius:r*radius,score,rms,shift:Math.hypot(dx,dy),ratio:r});
 }
 candidates.sort((a,b)=>b.score-a.score);const q=candidates[0];
 if(!q)return fail('outer-edge');
 if(candidates.some(v=>Math.hypot(v.x-q.x,v.y-q.y)>Math.max(1,.20*radius)&&v.score>=q.score-.035))return fail('ambiguous-edge');
 // Outer edge is not the nominal outline centre. Keep both measures distinct.
 const region={symbol:c.symbol,x:q.x,y:q.y,radius:q.radius*.90};
 return {region,outerRadius:q.radius,originalUsable:original.quality?.usable===true,shift:q.shift,ratio:q.ratio*.90,edgeRms:q.rms};
}
function keyInkSite(gray,s){
 const {x,y}=s.region,r=s.outerRadius;
 const at=(u,v)=>grayAt(gray,x+u*r,y+v*r);
 const bg=keyAngles.map(([u,v])=>at(u*1.45,v*1.45));
 const edge=keyAngles.map(([u,v])=>Math.min(at(u*.82,v*.82),at(u*.91,v*.91),at(u*.98,v*.98)));
 const core=keyCore.map(([u,v])=>at(u,v));
 if([...bg,...edge,...core].some(v=>!Number.isFinite(v)))return null;
 const paper=quantile(bg,.55),contrast=paper-quantile(edge,.25);
 if(contrast<28)return null;
 const pattern=core.map(v=>clamp01((paper-v)/contrast)),score=keyMean(pattern);
 return {pattern,score,paperFraction:pattern.filter(v=>v<=.22).length/pattern.length,paper,contrast};
}
function keyPrintCohort(s,sites){
 const candidates=sites.filter(v=>v.ink&&v.symbol===s.symbol&&v.ink.paperFraction>=.20&&v.ink.score<=.70&&v.region.radius/s.region.radius>=.75&&v.region.radius/s.region.radius<=1.34).sort((a,b)=>a.ink.score-b.ink.score);
 for(const a of candidates.slice(0,4)){
  const near=candidates.filter(b=>Math.abs(a.ink.score-b.ink.score)<=.12&&patternDistance(a.ink.pattern,b.ink.pattern)<=.22);
  if(new Set(near.map(v=>v.slot)).size<2)continue;
  const plain=keyCore.map((_,i)=>near.every(v=>v.ink.pattern[i]<=.30));
  const halo=plain.map((v,i)=>v&&near.every(s=>keyCore.every(([u,w],j)=>Math.hypot(u-keyCore[i][0],w-keyCore[i][1])>.126||s.ink.pattern[j]<=.48)));
  const minimum=Math.max(10,.10*keyCore.length);
  const mask=halo.filter(Boolean).length>=minimum?halo:plain;
  if(mask.filter(Boolean).length<minimum)continue;
  const baseline=quantile(near.map(v=>keyMean(v.ink.pattern.filter((_,i)=>mask[i]))),.5);
  return {mask,baseline,witnesses:near.length};
 }
 return null;
}
export function readKeyNrRefined(gray,matrix,items,bank=[],{selective=false,maskOnly=false,tolerant=false,weightedShadow=false}={}){
 const sites=[],byChoice=new Map(),originalSites=[];
 for(const i of items)for(const [j,slot] of i.slots.entries())for(const c of slot.choices){
  const original=glyphSite(gray,matrix,c);if(original)originalSites.push(original);
  const observed=original?observeBubble(gray,matrix,c):null;
  const keep=selective&&original&&observed?.evidence?.source;
  const fit=keep?{region:{symbol:c.symbol,...observed.evidence.source,radius:original.radius},outerRadius:original.radius/.90,originalUsable:true,shift:0,ratio:1,retained:true}:refineKeyNrRing(gray,matrix,c);
  const s={...fit,original,symbol:c.symbol,slot:i.id+':'+j,ink:fit.region?keyInkSite(gray,fit):null};
  sites.push(s);byChoice.set(c,s);
 }
 const collisions=new Set(sites.filter(s=>s.region&&sites.some(t=>t!==s&&t.region&&Math.hypot(t.region.x-s.region.x,t.region.y-s.region.y)<=t.region.radius+s.region.radius)));
 for(const s of collisions){s.region=null;s.ink=null;s.reason='overlap';}
 const refined=items.map(i=>({...i,slots:i.slots.map(slot=>({...slot,choices:slot.choices.map(c=>byChoice.get(c).region??{symbol:c.symbol,x:NaN,y:NaN,radius:0})}))}));
 const complete=refined.filter(i=>i.slots.every(s=>s.choices.every(c=>Number.isFinite(c.x))));
 const one=maskOnly?[]:readScannerNumerical(gray,nrIdentity,complete),cross=maskOnly?[]:readScannerNumericalCross(gray,nrIdentity,complete,bank);
 const byId=new Map(one.map(r=>[r.id,r])),crossId=new Map(cross.map(r=>[r.id,r]));
 const state=new Map();
 for(const s of sites){
  const cohort=s.ink&&s.region?(tolerant?tolerantGlyphMask(s,sites,keyCore):keyPrintCohort(s,sites)):null;
  if(!cohort){state.set(s,{baseline:null,p:.5,photo:.5});continue;}
  const signal=tolerant?cohort.signal:clamp01((keyMean(s.ink.pattern.filter((_,i)=>cohort.mask[i]))-cohort.baseline)/(1-cohort.baseline));
  const p=sigmoid((signal-.185)/.045);
  state.set(s,{baseline:cohort.baseline,p,photo:p,signal,residual:signal});
 }
 const masked=interpretNumericalGrid(items,byChoice,{state,initial:state,converged:true,iterations:0},{slotRule:'margin'});
 const shadows={};
 if(weightedShadow){
  const cohorts=new Map(sites.map(s=>[s,glyphWitnessCohort(s,sites,keyCore)]));
  for(const mode of ['tolerant',...weightedGlyphModes]){
   const shadowState=new Map(),metrics=new Map();
   for(const s of sites){
    const v=mode==='tolerant'?(s.ink&&s.region?tolerantGlyphMask(s,sites,keyCore):null):(cohorts.get(s)?weightedGlyphMeasurement(s,sites,keyCore,mode,cohorts.get(s)):null);
    if(!v){shadowState.set(s,{baseline:null,p:.5,photo:.5});continue;}
    const p=sigmoid((v.signal-.185)/.045);
    shadowState.set(s,{baseline:v.baseline,p,photo:p,signal:v.signal,residual:v.signal});
    if(mode!=='tolerant')metrics.set(s,v);
   }
   shadows[mode]=interpretNumericalGrid(items,byChoice,{state:shadowState,initial:shadowState,converged:true,iterations:0},{slotRule:'margin'}).map((r,k)=>({...r,slots:r.slots.map((slot,j)=>({...slot,choices:slot.choices.map((c,z)=>{const v=metrics.get(byChoice.get(items[k].slots[j].choices[z]));return v?{...c,weightMass:v.weightMass,effectiveSamples:v.effectiveSamples,weightedCapacity:v.capacity,weightedPrint:v.baseline,weightedUncertainty:v.uncertainty,weightedBias:v.bias,weightedWitnesses:v.witnesses}:c;})}))}));
  }
 }
 return new Map(items.map((i,k)=>{
  const r=masked[k],a=byId.get(i.id),b=crossId.get(i.id),selected=arbitrateNrReadings([r,a,b]);
  const local=i.slots.flatMap(s=>s.choices.map(c=>byChoice.get(c))),fitted=local.filter(s=>s.region),ink=fitted.filter(s=>s.ink);
  const comparisons=maskOnly?[]:local.flatMap(s=>{const o=s.original;if(!o)return [];const own=glyphBaseline(o,originalSites),ext=crossPageCohort(s.symbol,o.radius,bank,null);return [{own,ext,compatible:own!==null&&ext!==null,difference:own!==null&&ext!==null?own-ext.baseline:null}];});
  const differences=comparisons.filter(c=>c.compatible).map(c=>c.difference);
  const trace={sites:local.length,originalUnusable:local.filter(s=>!s.originalUsable).length,originalGlyphUnavailable:local.filter(s=>!s.original).length,originalLocalCohortMissing:comparisons.filter(c=>c.own===null).length,originalExternalCohortMissing:comparisons.filter(c=>c.ext===null).length,photometricCompared:differences.length,photometricShifted:differences.filter(d=>Math.abs(d)>.08).length,meanBaselineDifference:differences.length?keyMean(differences):null,meanAbsoluteBaselineDifference:differences.length?keyMean(differences.map(Math.abs)):null,edgeMissing:local.filter(s=>s.reason==='outer-edge').length,edgeAmbiguous:local.filter(s=>s.reason==='ambiguous-edge').length,overlap:local.filter(s=>s.reason==='overlap').length,sourceRadiusFailure:local.filter(s=>s.reason==='source-radius').length,retained:fitted.filter(s=>s.retained).length,refined:fitted.length,refinedInk:ink.length,recoveredOutline:ink.filter(s=>!s.originalUsable).length,shifted:fitted.filter(s=>s.shift>=.65).length,radiusChanged:fitted.filter(s=>Math.abs(s.ratio-1)>=.10).length,maskCalibrated:r.nrJointTrace.calibrated,maskMissing:r.nrJointTrace.unknown,meanShift:fitted.length?keyMean(fitted.map(s=>s.shift)):null,meanRadiusRatio:fitted.length?keyMean(fitted.map(s=>s.ratio)):null,meanContrast:ink.length?keyMean(ink.map(s=>s.ink.contrast)):null,meanPaper:ink.length?keyMean(ink.map(s=>s.ink.paper)):null};
  return [i.id,{selected,mask:r,one:a,cross:b,trace,...(weightedShadow?{shadow:Object.fromEntries(Object.entries(shadows).map(([mode,rs])=>[mode,rs[k]]))}:{})}];
 }));
}

// A failed outline check must not be bypassed. A refined proposal can
// supersede an abstention, but not a prior decisive answer or multiple mark.
export function selectRefinedNrKey(prior,refined){
 const r=refined?.selected,t=refined?.trace;
 if(!r||!t||t.refinedInk!==t.sites)return prior;
 const a=arbitrateNrReadings([prior,r]);
 if(a.nrEnsembleTrace.multiple||a.nrEnsembleTrace.conflict)return a;
 if(!r.review&&r.status==='single')return a;
 return prior;
}

// D9k.4k: source-documented V4.1 measurement/decision control.
// The Python program uses known key labels for NR baselines; this key-only
// adaptation estimates them BEFORE confirmation from repeated local glyphs.
// Never import assessment-specific coordinates, answers, or tuning values.
const pythonMedian=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?(b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2:NaN;};
const pythonMad=a=>{const m=pythonMedian(a);return 1.4826*pythonMedian(a.map(v=>Math.abs(v-m)));};
export function pythonDiskFeatures(gray,region){
 const {x,y,radius}=region;if(![x,y,radius].every(Number.isFinite)||radius<2.5)return null;
 // Python renders at 4 pixels/point; 7 px digits, 5 px decimal.
 // Caller supplies source-pixel scale. This samples the documented disk
 // at the same normalized lattice, not a new rasterization or ECC warp.
 const R=region.symbol==='.'?5:7,points=[],quadrants=[[],[],[],[]];
 for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++)if(i*i+j*j<=R*R){
  const v=1-grayAt(gray,x+i*radius/R,y+j*radius/R)/255;
  if(!Number.isFinite(v))return null;
  points.push({i,j,v});quadrants[(j>=0?2:0)+(i>=0?1:0)].push(v);
 }
 const values=points.map(p=>p.v),mean=keyMean(values),dark=points.filter(p=>p.v>.55),remaining=new Set(dark.map(p=>p.i+','+p.j));let largest=0;
 while(remaining.size){const seed=remaining.values().next().value;remaining.delete(seed);const queue=[seed];for(let k=0;k<queue.length;k++){const [a,b]=queue[k].split(',').map(Number);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){const key=(a+u)+','+(b+v);if(remaining.delete(key))queue.push(key);}}largest=Math.max(largest,queue.length);}
 return {mean,median:pythonMedian(values),coverage:dark.length/values.length,sd:Math.sqrt(keyMean(values.map(v=>(v-mean)**2))),quadrant:Math.min(...quadrants.map(keyMean)),connected:largest/values.length};
}
export function pythonDocumentedChoose(features,residuals,noise,S){
 const T=Math.max(.20,5*noise,.22*S),peak=Math.max(...residuals.filter(Number.isFinite));
 return features.map((f,i)=>{const r=residuals[i];if(!f||!Number.isFinite(r))return {selected:false,review:true,state:'unknown'};
 const strong=r>=Math.max(.35,T),spatial=(f.coverage>=.10||f.quadrant>=.12)&&(f.connected>=.04||f.median>=.15)&&f.sd<=.48;
 const selected=strong||r>=T&&r>=.55*peak&&spatial;
 return {selected,review:r>=.12&&r<.35,state:selected?'filled':r>=.12||r>=T?'uncertain':'unfilled'};});
}
// The published Python method searches ring contrast at integer offsets
// without imposing a second mandatory outline gate. Use a measured key
// site as an independent diagnostic control even if the v5 edge fit fails.
export function pythonLocalDiskCenter(gray,p,scale,R){
 if(!p||!Number.isFinite(scale)||scale<=0)return null;
 let best=null;const unit=scale/4;
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  const x=p.x+dx*unit,y=p.y+dy*unit,ring=[],outer=[];
  for(let j=-R-4;j<=R+4;j++)for(let i=-R-4;i<=R+4;i++){
   const d=Math.hypot(i,j);if(!(d>=R&&d<=R+2||d>=R+3&&d<=R+4))continue;
   const ink=1-grayAt(gray,x+i*unit,y+j*unit)/255;if(!Number.isFinite(ink))continue;
   (d<=R+2?ring:outer).push(ink);
  }
  if(!ring.length||!outer.length)continue;
  const objective=keyMean(ring)-keyMean(outer)-.025*(dx*dx+dy*dy);
  if(!best||objective>best.objective)best={x,y,objective};
 }
 return best;
}
export function readKeyNrPythonControl(gray,matrix,items){
 const sites=[],byChoice=new Map();
 for(const item of items)for(const [j,slot] of item.slots.entries())for(const c of slot.choices){
  const p=project(matrix,c.x,c.y),edge=project(matrix,c.x+1,c.y),scale=p&&edge?Math.hypot(p.x-edge.x,p.y-edge.y):0;
  const original=glyphSite(gray,matrix,c),fit=original?null:refineKeyNrRing(gray,matrix,c);
  const R=c.symbol==='.'?5:7,radius=R*scale/4;
  const trusted=original||fit?.region||c.provenance==='measured';
  const center=trusted?pythonLocalDiskCenter(gray,fit?.region??p,scale,R):null;
  const f=center?pythonDiskFeatures(gray,{...center,radius,symbol:c.symbol}):null;
  const site={f,symbol:c.symbol,slot:item.id+':'+j};sites.push(site);byChoice.set(c,site);
 }
 const rows=new Map(),columns=new Map();for(const s of sites){const row=rows.get(s.symbol)??[];row.push(s);rows.set(s.symbol,row);const col=columns.get(s.slot)??[];col.push(s);columns.set(s.slot,col);}
 // Label-free lower-half same-glyph baseline: explicitly differs from
 // Python's known-negative-key calibration. A full row of marks is not
 // assumed blank: require at least two sparse witnesses.
 for(const row of rows.values()){
  const low=row.filter(s=>s.f&&s.f.mean<=.65&&s.f.coverage<=.65).sort((a,b)=>a.f.mean-b.f.mean);
  const witness=low.filter(s=>s.f.mean-low[0]?.f.mean<=.10);
  const base=witness.length>=2?pythonMedian(witness.slice(0,Math.max(2,Math.floor(witness.length/2))).map(s=>s.f.mean)):NaN;
  for(const s of row)s.d1=s.f?s.f.mean-base:NaN;
 }
 for(const col of columns.values()){const med=pythonMedian(col.map(s=>s.d1).filter(Number.isFinite));for(const s of col)s.d2=s.d1-med;}
 for(const row of rows.values()){const values=row.map(s=>s.d2).filter(Number.isFinite).sort((a,b)=>a-b);const h=pythonMedian(values.slice(0,Math.max(1,Math.floor(values.length/2))));for(const s of row)s.d3=s.d2-Math.max(-.15,Math.min(.15,h));}
 const all=sites.map(s=>s.d3).filter(Number.isFinite),med=pythonMedian(all),noise=Math.max(.012,pythonMad(all.filter(v=>v<med))||0);
 // S is not available from the Python key controls. Use a fixed neutral
 // value so the published .20 floor is the operative threshold.
 const S=.5;
 const decisions=new Map();
 for(const col of columns.values()){const d=pythonDocumentedChoose(col.map(s=>s.f),col.map(s=>s.d3),noise,S);col.forEach((s,k)=>decisions.set(s,d[k]));}
 return items.map(item=>{
  const slots=item.slots.map(slot=>{const choices=slot.choices.map(c=>({symbol:c.symbol,...decisions.get(byChoice.get(c))}));const selected=choices.filter(c=>c.selected),review=selected.length>1||choices.some(c=>c.review||c.state==='unknown');return {id:slot.id,choices,status:selected.length>1?'multiple':review?'ambiguous':selected.length?'single':'blank',symbol:selected.length===1?selected[0].symbol:null,review};});
  const raw=slots.map(s=>s.symbol??' ').join(''),multiple=slots.some(s=>s.status==='multiple'),review=slots.some(s=>s.review)||raw!=='    '&&!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(raw);
  return {id:item.id,kind:'nr',slots,rawText:review?null:raw,status:multiple?'multiple':review?'ambiguous':raw==='    '?'blank':'single',review,provisionalWrong:multiple};
 });
}
// Post-confirmation scoring uses frozen observations only. Unknown and
// uncertain are abstentions, never silently counted as negatives.
export function auditConfirmedNr(items,answers){
 const names=['onePass','joint','cross','strictMask','selectiveMask','selectiveScalar','pythonControl','recoveredMask','final'];
 const result=Object.fromEntries(names.map(n=>[n,{items:0,exact:0,incorrect:0,review:0,tp:0,tn:0,fp:0,fn:0,unknownPositive:0,unknownNegative:0,uncertainPositive:0,uncertainNegative:0,unsupportedItems:0,proposed:0,proposalExact:0,proposalIncorrect:0}]));
 for(const item of items.filter(i=>i.kind==='nr')){
  const truth=typeof answers[item.id]==='string'?answers[item.id].trim().padEnd(4,' '):null;if(!truth||truth.length!==4)continue;
  for(const name of names){
   const a=result[name],r=item.nrAudit?.[name];a.items++;
   if(!r||r.review)a.review++;else if(r.rawText===truth)a.exact++;else a.incorrect++;
   if(r?.review&&typeof r.provisionalText==='string'){a.proposed++;if(r.provisionalText===truth)a.proposalExact++;else a.proposalIncorrect++;}
   const grid=item.nrAudit?.grid;
   if(!r?.slots)a.unsupportedItems++;
   for(const [j,slot] of (grid??[]).entries())for(const symbol of slot){
    const c=r?.slots?.[j]?.choices?.find(c=>c.symbol===symbol),positive=truth[j]===symbol;
    let state=c?.state;
    if(!state&&Number.isFinite(c?.score))state=c.score>=thresholds.minimumClearFill?'filled':c.score<=thresholds.maximumBlankFill?'unfilled':'uncertain';
    if(state==='filled')a[positive?'tp':'fp']++;else if(state==='unfilled')a[positive?'fn':'tn']++;else if(state==='uncertain')a[positive?'uncertainPositive':'uncertainNegative']++;else a[positive?'unknownPositive':'unknownNegative']++;
   }
  }
 }
 return result;
}

// D9k.4l–o: retain the selective mask and recover only unsupported sites.
// A measured grid gives a location, not proof of an unfilled bubble.
// Weak-outline sites use independently measured same-glyph print witnesses
// and a fixed local paper/ink scale. They never supply the witness cohort.
function keyRecoverySample(gray,p,r,paper,contrast){
 const core=keyCore.map(([u,v])=>grayAt(gray,p.x+u*r,p.y+v*r));
 if(core.some(v=>!Number.isFinite(v))||!Number.isFinite(paper)||contrast<28)return null;
 const pattern=core.map(v=>clamp01((paper-v)/contrast));
 return {pattern,score:keyMean(pattern),paperFraction:pattern.filter(v=>v<=.22).length/pattern.length,paper,contrast};
}
export function recoverKeyNrMask(gray,matrix,items,selective,bank=[]){
 const sites=[],byChoice=new Map();
 for(const item of items)for(const [j,slot] of item.slots.entries())for(const c of slot.choices){
  const old=selective.get(item.id)?.mask?.slots?.[j]?.choices?.find(v=>v.symbol===c.symbol);
  const o=glyphSite(gray,matrix,c),p=project(matrix,c.x,c.y),e=project(matrix,c.x+c.radius,c.y);
  const r=p&&e?Math.hypot(p.x-e.x,p.y-e.y):0;
  const fit=o&&p?{region:{...p,radius:r},outerRadius:r/.90}:refineKeyNrRing(gray,matrix,c);
  const ink=fit.region?keyInkSite(gray,fit):null;
  const site={choice:c,old,symbol:c.symbol,itemId:item.id,column:j,slot:item.id+':'+j,p,r,region:fit.region,ink};
  sites.push(site);byChoice.set(c,site);
 }
 // No unresolved site, filled site, or synthetic sample can train recovery.
 const witnesses=sites.filter(s=>s.old?.state==='unfilled'&&s.ink&&s.region);
 const state=new Map(),recovery=new Map();
 for(const s of sites){
  const old=s.old;
  if(old&&old.state!=='unknown'&&Number.isFinite(old.signal)){
   state.set(s,{baseline:0,p:old.probability,photo:old.probability,signal:old.signal,residual:old.signal});continue;
  }
  const stop=reason=>{state.set(s,{baseline:null,p:.5,photo:.5});recovery.set(s,{reason,attempted:false});};
  if(!s.p||!Number.isFinite(s.r)||s.r<2.5){stop('invalidGeometry');continue;}
  if(!['measured','fitted'].includes(s.choice.provenance)){stop('unverifiedGeometry');continue;}
  // Independently discovered grid must support a weak fitted site in both
  // directions. Only original measured neighbours count, not recovered sites.
  if(!s.region&&s.choice.provenance==='fitted'&&!supportedKeyGridSite(s,sites)){stop('gridUnsupported');continue;}
  const region=s.region??{...s.p,radius:s.r};
  // Adjacent fitted radii may touch by small rounding errors. Require the
  // sampling disks (not nominal outline edges) to remain disjoint, and
  // prevent sampling into a neighbour even at the largest perturbation.
  if(sites.some(t=>t!==s&&t.p&&Math.hypot(t.p.x-region.x,t.p.y-region.y)<=.90*(t.r+region.radius)+.5)){stop('overlap');continue;}
  const cohort=keyPrintCohort({...s,region},witnesses);
  const peers=witnesses.filter(t=>t.symbol===s.symbol&&t.region.radius/region.radius>=.75&&t.region.radius/region.radius<=1.34);
  if(new Set(peers.map(t=>t.slot)).size<2){
   const fallback=externalKeyBlankWitness(gray,s,region,witnesses,bank);
   if(fallback.accepted){const signal=fallback.signal,p=sigmoid((signal-.185)/.045);state.set(s,{baseline:0,p,photo:p,signal,residual:signal});recovery.set(s,{attempted:true,recovered:true,blank:true,weakOutline:!s.region,printMatch:true,external:true});continue;}
   stop('insufficientWitnesses');recovery.get(s).externalReason=fallback.reason;continue;
  }
  if(!cohort){stop('maskUnavailable');continue;}
  const contrast=pythonMedian(peers.map(t=>t.ink.contrast)),paper=pythonMedian(peers.map(t=>t.ink.paper));
  const samples=[];
  // Use modest centre/radius perturbations and require stability rather
  // than selecting the darkest or lightest candidate.
  for(const [dx,dy,scale] of [[0,0,1],[.45,0,1],[-.45,0,1],[0,.45,1],[0,-.45,1],[0,0,.94],[0,0,1.06]]){
   const v=keyRecoverySample(gray,{x:region.x+dx,y:region.y+dy},region.radius/.90*scale,paper,contrast);
   if(v)samples.push({v,signal:clamp01((keyMean(v.pattern.filter((_,i)=>cohort.mask[i]))-cohort.baseline)/(1-cohort.baseline))});
  }
  const center=samples[0]?.v,lo=Math.min(...samples.map(v=>v.signal)),hi=Math.max(...samples.map(v=>v.signal));
  // For a blank recovery, the actual printed glyph must match at least
  // one independently observed glyph; a missing/white crop is not evidence.
  const printMatch=center&&peers.some(t=>patternDistance(center.pattern,t.ink.pattern)<=.16&&Math.abs(center.score-t.ink.score)<=.10&&center.score>=.60*t.ink.score&&center.score>=.025);
  const blank=samples.length===7&&printMatch&&hi<=thresholds.maximumBlankFill;
  const filled=!!s.region&&samples.length===7&&lo>=Math.max(.35,thresholds.minimumClearFill);
  if(!blank&&!filled){state.set(s,{baseline:null,p:.5,photo:.5});recovery.set(s,{attempted:true,printMatch:!!printMatch,reason:samples.length!==7?'incompleteSamples':!printMatch?'printMismatch':'unstableSignal'});continue;}
  const signal=blank?hi:lo,p=sigmoid((signal-.185)/.045);
  state.set(s,{baseline:cohort.baseline,p,photo:p,signal,residual:signal});
  recovery.set(s,{attempted:true,printMatch:!!printMatch,recovered:true,filled,blank,weakOutline:!s.region});
 }
 const output=interpretNumericalGrid(items,byChoice,{state,initial:state,converged:true,iterations:0},{slotRule:'margin'});
 return new Map(output.map((r,k)=>{
  const local=items[k].slots.flatMap(slot=>slot.choices.map(c=>recovery.get(byChoice.get(c)))).filter(Boolean);
  return [r.id,{...r,nrRecoveryTrace:{candidates:local.length,externalRecovered:local.filter(v=>v.external).length,externalNoCohort:local.filter(v=>v.externalReason==='noCohort').length,externalNoLocalScale:local.filter(v=>v.externalReason==='noLocalScale').length,externalIncompatible:local.filter(v=>v.externalReason==='incompatible').length,externalUnstable:local.filter(v=>v.externalReason==='unstable').length,attempted:local.filter(v=>v.attempted).length,invalidGeometry:local.filter(v=>v.reason==='invalidGeometry').length,unverifiedGeometry:local.filter(v=>v.reason==='unverifiedGeometry').length,gridUnsupported:local.filter(v=>v.reason==='gridUnsupported').length,overlap:local.filter(v=>v.reason==='overlap').length,insufficientWitnesses:local.filter(v=>v.reason==='insufficientWitnesses').length,maskUnavailable:local.filter(v=>v.reason==='maskUnavailable').length,incompleteSamples:local.filter(v=>v.reason==='incompleteSamples').length,printMismatch:local.filter(v=>v.reason==='printMismatch').length,unstableSignal:local.filter(v=>v.reason==='unstableSignal').length,recovered:local.filter(v=>v.recovered).length,blank:local.filter(v=>v.blank).length,filled:local.filter(v=>v.filled).length,weakOutline:local.filter(v=>v.weakOutline).length,printMatched:local.filter(v=>v.printMatch).length}}];
 }));
}
// Proposals are not classifications or grading authorization. A key-only
// proposal may leave an unknown competitor (or trailing blank) unresolved.
// Never propose over a known multiple or an uncertain positive competitor.
export function provisionalNrKeyReading(primary){
 if(!primary?.slots||primary.slots.length!==4||primary.status==='multiple'||primary.provisionalWrong)return null;
 let unknown=0,raw='',selected=0;
 for(const slot of primary.slots){
  if(slot.status==='multiple'||!slot.choices?.length)return null;
  const marks=slot.choices.filter(c=>c.state==='filled'&&c.signal>=thresholds.minimumClearFill);
  if(marks.length>1||slot.choices.some(c=>c.state==='uncertain'||c.state==='filled'&&!marks.includes(c)))return null;
  const missing=slot.choices.filter(c=>c.state==='unknown').length;
  unknown+=missing;
  if(marks.length){raw+=marks[0].symbol;selected++;}
  else{
   // A blank is only suggested when most bubbles are independently
   // negative; keep the missing competitors explicitly unresolved.
   if(slot.choices.filter(c=>c.state==='unfilled').length<Math.ceil(.75*slot.choices.length))return null;
   raw+=' ';
  }
 }
 if(!selected||! /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(raw))return null;
 return {rawText:raw,unknown};
}
export function selectLeadingNrKey(primary,controls=[]){
 if(!primary?.slots)return null;
 const multiple=primary.status==='multiple'||primary.provisionalWrong||primary.slots.some(s=>s.status==='multiple'||s.choices?.filter(c=>c.state==='filled').length>=2);
 const proposal=provisionalNrKeyReading(primary);
 const otherMultiple=controls.some(r=>r&&(r.status==='multiple'||r.provisionalWrong||r.slots?.some(s=>s.status==='multiple')));
 const otherConflict=!!proposal&&controls.some(r=>r&&!r.review&&['single','blank'].includes(r.status)&&r.rawText!==proposal.rawText);
 const trace={proposed:false,unknown:proposal?.unknown??0,controlMultiple:otherMultiple,controlConflict:otherConflict,primaryMultiple:multiple};
 if(multiple)return {...primary,status:'multiple',rawText:null,review:true,provisionalWrong:true,nrKeyProposalTrace:trace};
 if(!proposal)return {...primary,rawText:null,review:true,nrKeyProposalTrace:trace};
 if(!primary.review&&primary.status==='single'&&!otherMultiple&&!otherConflict)return {...primary,nrKeyProposalTrace:trace};
 // Weaker engines cannot discard a useful prefill, but contradictions
 // and missing evidence force explicit review and remain visible.
 return {...primary,status:'ambiguous',rawText:null,review:true,provisionalText:proposal.rawText,provisionalWrong:false,reasons:['nr-provisional-key',...(otherMultiple?['nr-control-multiple']:[]),...(otherConflict?['nr-control-disagreement']:[])],nrKeyProposalTrace:{...trace,proposed:true}};
}

// Two-direction geometric corroboration on the independently discovered
// grid. Decimal sites have their own row and are not extrapolated from digits.
export function supportedKeyGridSite(s,sites){
 if(!s?.p||!Number.isFinite(s.r)||s.r<2.5)return false;
 const trusted=sites.filter(t=>t!==s&&t.itemId===s.itemId&&t.choice.provenance==='measured'&&t.p&&t.region&&t.ink);
 const row=trusted.filter(t=>t.symbol===s.symbol),col=trusted.filter(t=>t.column===s.column&&/^\d$/.test(t.symbol));
 function corroborate(peers,index){
  const target=index(s);if(!Number.isFinite(target))return false;
  for(let i=0;i<peers.length;i++)for(let j=i+1;j<peers.length;j++){
   const a=peers[i],b=peers[j],u=index(a),v=index(b);
   if(u===v||Math.min(Math.abs(target-u),Math.abs(target-v))>1)continue;
   const dx=(b.p.x-a.p.x)/(v-u),dy=(b.p.y-a.p.y)/(v-u),pitch=Math.hypot(dx,dy);
   if(pitch<1.7*s.r||pitch>6*s.r)continue;
   const q={x:a.p.x+(target-u)*dx,y:a.p.y+(target-u)*dy};
   if(Math.hypot(q.x-s.p.x,q.y-s.p.y)<=Math.max(.6,.18*s.r))return true;
  }
  return false;
 }
 return corroborate(row,t=>t.column)&&(/^\d$/.test(s.symbol)?corroborate(col,t=>Number(t.symbol)):col.filter(t=>Number(t.symbol)<=2).length>=2);
}
// Student masks supply scanner-only ensemble evidence. No key values or grades enter
// photometry. Preserve geometry from the already registered CP29 source.
export function readStudentNrMask(gray,source,{tolerant=false}={}){
 return new Map([...readKeyNrRefined(gray,nrIdentity,source,[],{selective:true,maskOnly:true,tolerant})].map(([id,v])=>[id,v.mask]));
}
export function readStudentNrWeightedShadow(gray,source){
 return new Map([...readKeyNrRefined(gray,nrIdentity,source,[],{selective:true,maskOnly:true,weightedShadow:true})].map(([id,v])=>[id,v.shadow]));
}
function nrAuditReading(r){
 return r?{status:r.status,review:r.review===true,rawText:typeof r.rawText==='string'?r.rawText:null}:null;
}
export function studentNrAuditReadings(primary,one,joint,ensemble,mask,combined){
 return Object.fromEntries(Object.entries({primary,onePass:one,joint,cross:ensemble?.cross,ensemble:ensemble?.combined,mask,maskEnsemble:combined}).map(([k,r])=>[k,nrAuditReading(r)]));
}

// D9k.4s: a separate blank-only fallback, never a source of positive
// classifications. External scalar baselines alone are insufficient.
// A same-symbol cohort from >=3 student pages must match the actual key
// glyph AND paper exterior at all predetermined sampling perturbations.
// Use local paper/contrast from independently negative neighbours. Radius
// variation is diagnosed, not relaxed: only the existing compatible cohort.
export function externalKeyBlankWitness(gray,target,region,local,bank){
 const ext=crossPageCohort(target.symbol,region.radius,bank,null);
 if(!ext)return {accepted:false,reason:'noCohort'};
 const neighbours=local.filter(t=>t.itemId===target.itemId&&t.column===target.column&&t.region&&t.ink&&t.symbol!==target.symbol);
 if(neighbours.length<3)return {accepted:false,reason:'noLocalScale'};
 const paper=pythonMedian(neighbours.map(t=>t.ink.paper)),contrast=pythonMedian(neighbours.map(t=>t.ink.contrast));
 if(!Number.isFinite(paper)||!Number.isFinite(contrast)||contrast<28)return {accepted:false,reason:'noLocalScale'};
 // Only locations confidently paper in the external glyph. Require
 // substantial printed content as well: a white crop is not a match.
 const mask=ext.pattern.map(v=>v<=.20),print=ext.pattern.map(v=>v>=.50);
 if(mask.filter(Boolean).length<8||print.filter(Boolean).length<1)return {accepted:false,reason:'incompatible'};
 const samples=[];
 for(const [dx,dy,k] of [[0,0,1],[.35,0,1],[-.35,0,1],[0,.35,1],[0,-.35,1],[0,0,.95],[0,0,1.05]]){
  const pattern=coreOffsets.map(([u,v])=>clamp01((paper-grayAt(gray,region.x+dx+u*region.radius*k,region.y+dy+v*region.radius*k))/contrast));
  if(pattern.some(x=>!Number.isFinite(x)))return {accepted:false,reason:'unstable'};
  const score=keyMean(pattern),exterior=keyMean(pattern.filter((_,i)=>mask[i]));
  const printed=keyMean(pattern.filter((_,i)=>print[i]));
  const expectedPrint=keyMean(ext.pattern.filter((_,i)=>print[i]));
  const expectedExterior=keyMean(ext.pattern.filter((_,i)=>mask[i]));
  if(patternDistance(pattern,ext.pattern)>.13||Math.abs(score-ext.baseline)>.08||printed<.75*expectedPrint||score<.025)return {accepted:false,reason:'incompatible'};
  const signal=Math.max(0,(exterior-expectedExterior)/(1-expectedExterior));
  if(signal>thresholds.maximumBlankFill||exterior>.17)return {accepted:false,reason:'unstable'};
  samples.push(signal);
 }
 return {accepted:true,signal:Math.max(...samples)};
}
