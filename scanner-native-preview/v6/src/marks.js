import { grayAt, quantile } from './omr-image.js';
import { project } from './projective.js';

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
export function promoteScannerMc(gray,item,primary){
 const {reading,comparison}=evaluateScannerMc(gray,item,primary);
 const {inferred,confidence,...base}=primary;
 const trace={...primary.recognitionTrace,lowConfidence:reading?.review===true||!reading};
 const fields={...base,mcShadow:comparison,recognitionEngine:'scanner-independent-mc',recognitionTrace:trace};
 if(!reading||comparison.conflict||primary.recognitionTrace?.unobservable){
  return {...fields,status:'ambiguous',symbol:null,rawText:null,review:true,reasons:[comparison.conflict?'mc-engine-disagreement':'insufficient-region-evidence']};
 }
 return {...fields,status:reading.status,symbol:reading.symbol,rawText:reading.rawText,review:reading.review,reasons:reading.reasons};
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
export function compareScannerNumerical(gray,items,observations){
 const candidates=readScannerNumerical(gray,nrIdentity,scannerNumericalSourceItems(items,observations));
 const byId=new Map(candidates.map(i=>[i.id,i]));
 return observations.map(o=>{
  if(o.kind!=='nr')return o;
  const r=byId.get(o.id),available=r?.nrIndependentTrace?.available===true;
  const a=available&&!r.review,b=!o.review;
  const agree=a&&b&&r.status===o.status&&r.rawText===o.rawText;
  return {...o,nrShadow:{available,independentReview:available&&r.review,primaryReview:o.review===true,agree,conflict:a&&b&&!agree,independentOnly:a&&!b,primaryOnly:available&&!a&&b,bothReview:available&&!a&&!b}};
 });
}
