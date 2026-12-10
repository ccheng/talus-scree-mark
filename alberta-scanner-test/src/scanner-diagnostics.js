// Diagnostic exports are intentionally limited to aggregate structural evidence.
// Never serialize files, raster data, OCR tokens, question identities, marks,
// error text, coordinates, profile IDs or recognition results.
const finite=n=>typeof n==='number'&&Number.isFinite(n)?Math.round(n*1000)/1000:null;
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000?n:null;
const histogram=(values,max=13)=>Array.from({length:max+1},(_,k)=>values.filter(v=>v===k).length);
const range=a=>{const v=a.filter(Number.isFinite).sort((x,y)=>x-y);return v.length?{min:finite(v[0]),median:finite(v[Math.floor(v.length/2)]),max:finite(v.at(-1))}:null;};
const rowsOf=mc=>Array.isArray(mc?.rows)?mc.rows:[];
export function mcSummary(mc,scale){
 const rows=rowsOf(mc),rings=Array.isArray(mc?.outlines)?mc.outlines:[];
 return {outlines:count(mc?.observations?.outlines??rings.length),glyphs:count(mc?.observations?.glyphs),headers:count(mc?.headers?.length),rows:rows.length,numberedRows:rows.filter(r=>Number.isSafeInteger(r.number)).length,completeRows:rows.filter(r=>[4,5].includes(r.points?.length)&&r.observed?.length===r.points.length&&r.observed.every(Boolean)).length,
  numberedCompleteRows:rows.filter(r=>Number.isSafeInteger(r.number)&&[4,5].includes(r.points?.length)&&r.observed?.length===r.points.length&&r.observed.every(Boolean)&&!r.arbitration).length,
  choiceCountHistogram:histogram(rows.map(r=>r.points?.length)),observedCountHistogram:histogram(rows.map(r=>r.observed?.filter(Boolean).length)),
  arbitrationCount:rows.filter(r=>Boolean(r.arbitration)).length,choiceConflictCount:rows.filter(r=>r.source==='choice-count-conflict').length,
  outlineRadiusPt:range(rings.map(p=>p?.[2]/scale))};
}
export function layoutSummary(established,native,scale){
 const blocks=established?.components??[],mc=blocks.filter(b=>b.kind==='mc').flatMap(b=>b.items),rows=rowsOf(native?.mc);
 // Count geometry corroboration without exporting locations or row numbers.
 const overlap=(item,row)=>item.choices.filter(c=>row.points?.some(([x,y])=>Math.hypot(c.x-x/scale,c.y-y/scale)<=Math.max(.9,.65*c.radius))).length;
 const incomplete=mc.filter(i=>![4,5].includes(i.choices.length));
 return {established:{mcBlocks:blocks.filter(b=>b.kind==='mc').length,nrBlocks:blocks.filter(b=>b.kind==='nr').length,mcRows:mc.length,choiceCountHistogram:histogram(mc.map(i=>i.choices.length)),issueCount:count(established?.issues?.length),outlineRadiusPt:range(mc.flatMap(i=>i.choices.map(c=>c.radius)))},
 structured:mcSummary(native?.mc,scale),nr:{proposals:count(native?.nr?.proposals?.length),complete:count(native?.nr?.proposals?.filter(p=>p.completeOutlines===true).length),incomplete:native?.nr?.incomplete===true},
 corroboration:{incompleteRows:incomplete.length,withAnyNativeRow:incomplete.filter(i=>rows.some(r=>overlap(i,r)>=Math.min(2,i.choices.length))).length,withUniqueCompleteNumberedRow:incomplete.filter(i=>rows.filter(r=>Number.isSafeInteger(r.number)&&[4,5].includes(r.points?.length)&&r.observed?.length===r.points.length&&r.observed.every(Boolean)&&!r.arbitration&&overlap(i,r)===i.choices.length).length===1).length}};
}
export function pageSummary(image){return {widthPt:finite(image?.pdfPage?.width),heightPt:finite(image?.pdfPage?.height),rasterWidth:count(image?.width),rasterHeight:count(image?.height)};}
export function reconstructionSummary({count:sampled,matched,scores,dimensionRejected,alignmentRejected,mode,changed,dark,darkLost,total}){
 return {sampled:count(sampled),matched:count(matched),dimensionRejected:count(dimensionRejected),alignmentRejected:count(alignmentRejected),alignmentScore:range(scores),mode:mode==='second-brightest'?'second-brightest':'brightest',brightenedFraction:finite(changed/total),firstPageDarkFraction:finite(dark/total),firstPageDarkToLightFraction:dark?finite(darkLost/dark):null};
}
export function createScannerDiagnostics(build){
 const report={schema:'scree-scanner-diagnostics-v1',build:/^[a-f0-9]{8,24}$/.test(build)?build:'unknown',stage:'opening',outcome:'running',pages:null,reconstruction:null,layout:null,probes:[],failure:null};
 const stages=['opening','marked-discovery','guided-reference','reconstruction','discovery','nr-validation','mc-validation','profile-validation','enrollment','key-registration','key-recovery','key-confirmation','marking','complete'];
 const reasons=['invalid-page','native-search-incomplete','nr-validation','incomplete-mc-row','mc-overlap','mc-corroboration','mc-numbering','extra-mc-row','no-layout','profile-validation','marked-mc-consensus','unclassified'];
 return {stage(s){if(stages.includes(s))report.stage=s;},pages(key,student){report.pages={key:key?pageSummary(key):report.pages?.key??null,student:student?pageSummary(student):report.pages?.student??null};},reference(v){report.reconstruction=reconstructionSummary(v);},markedPages(v){report.markedPages={sampled:count(v.sampled),detected:count(v.detected),aligned:count(v.aligned),rowCounts:v.rows.slice(0,5).map(count),heldOutRms:range(v.fitRms)};},consensus(v){const s=v.stats??{};report.consensus={status:v.status==='corroborated'?'corroborated':'unresolved',reason:['insufficient-aligned-pages','ambiguous-spatial-cluster','duplicate-spatial-row','unresolved-marked-row','no-corroborated-mc','nonconsecutive-printed-identities','overlapping-mc-blocks'].includes(v.reason)?v.reason:null,clusters:count(s.clusters),accepted:count(s.accepted),unresolved:count(s.unresolved),transient:count(s.transient),labelConflicts:count(s.labelConflicts),missingLabelVotes:count(s.missingLabelVotes),missingHeaderVotes:count(s.missingHeaderVotes),missingSiteVotes:count(s.missingSiteVotes),partialNrOverlap:count(s.partialNrOverlap),targetedRecovered:count(s.targetedRecovered),teacherRecovered:count(s.teacherRecovered),teacherDiscarded:count(s.teacherDiscarded),semanticDiscarded:count(s.semanticDiscarded),semanticRecovered:count(s.semanticRecovered),finalAccepted:count(s.finalAccepted)};},ocr(v){report.ocr={readers:v.readers.filter(r=>['Tesseract','Tiny OCR'].includes(r.name)).map(r=>({name:r.name,status:['ok','empty','unavailable'].includes(r.status)?r.status:'unavailable',ms:finite(r.ms),tokens:count(r.tokens),headings:count(r.headings),numbers:count(r.numbers),confirmedLabels:count(r.confirmedLabels),conflictingLabels:count(r.conflictingLabels),headingCandidates:count(r.headingCandidates)})),headingAgreements:count(v.headingAgreements),numberAgreements:count(v.numberAgreements),headerAgreements:count(v.headerAgreements),conflicts:count(v.conflicts),semanticDiscarded:count(v.semanticDiscarded)};},targetSearch(v){report.targetSearch={sites:count(v.sites),pages:count(v.pages),measured:count(v.measured)};},guided(v){report.guidedReference={samples:count(v.samples),rows:count(v.rows),replaced:count(v.replaced),beforeUsable:count(v.beforeUsable),afterUsable:count(v.afterUsable),beforeBlank:count(v.beforeBlank),afterBlank:count(v.afterBlank)};},layout(e,n,s){report.layout=layoutSummary(e,n,s);},probe(label,status,mc,scale,basis,marked){
  if(!['reference-native','reference-letter-prior','first-native','first-marked-native'].includes(label))return;
  if(report.probes.length>=4)return;
  report.probes.push({label,status:status==='ok'?'ok':'unavailable',pixelScale:finite(scale),referenceBasisPx:finite(basis),marked:marked===true,...(status==='ok'?{mc:mcSummary(mc,scale)}:{})});
 },fail(reason){report.failure=reasons.includes(reason)?reason:'unclassified';},finish(ok,canceled=false){report.outcome=ok?'complete':canceled?'canceled':'failed';if(ok)report.stage='complete';},json(){return JSON.stringify(report,null,2)+'\n';}};
}
