import { normalizeAnswer } from './grading.js';

// Local-only optional reference import. A Python audit is a comparator,
// not ground truth. The teacher must confirm page identity/order.
export const studentAuditEngines=['primary','onePass','joint','cross','ensemble','mask','maskEnsemble','operational','tolerant','feathered','empirical','ocrWitness','ocrInk','aperture68Whole','aperture68Soft','aperture85Whole','aperture85Soft','aperture100Whole','aperture100Soft','aperture115Whole','aperture115Soft','aperture125Whole','aperture125Soft','aperture140Whole','aperture140Soft','hierarchical68Whole','hierarchical68Soft','hierarchical85Whole','hierarchical85Soft','hierarchical100Whole','hierarchical100Soft','hierarchical115Whole','hierarchical115Soft','hierarchical125Whole','hierarchical125Soft','hierarchical140Whole','hierarchical140Soft','v22Relative115','v22Common125','v22Common140','v22Relative125','v22Relative140','v22Recovered115','v22RecoveredRelative115','v24Adaptive20','v24Adaptive18','v24Normalized20','v24Normalized18','v24Geometry115','v24GeometryAdaptive18','v24PythonFixedKey','v24PythonLocalKey','v24PythonLocalPeer','v25FixedCandidate','v25LocalCandidate','v25PeerCandidate','v25SpatialConsensus','v25StrictGeometry','v25GridGeometry','v26Integrated','v27ObservableGeometry','v27TranslatedGeometry','v27Integrated','v28LastRing','v28LastEnvelope','v28WeakCorroboration','handwritingShadow','handwritingPoseA','handwritingPoseB','handwritingGlobal','handwritingRelaxedConsensus','tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB','tinyHandEnhancedConsensus','handFusionTwo','handFusionOne','handFusionSpatial','tinyHandRowA','tinyHandRowB','handRect80','handRect90','handRowFusionTwo','handRowFusionOne','handRowRectFusion','handMultimodalWeak','handRectWeighted','handRowWeightedFusion','handRectCentral','handRowCentralFusion','handRectResidual','handRowTrailingFusion','handRectFitted','handRowFittedFusion','handRectHalo','handRowHaloFusion','handHaloCnn','handHaloTiny','handHaloOcrFusion','handRowComplement','v40Integrated','handCenteredRecovery','handBoundaryFusion','v43GeometryRing','v43GeometryEnvelope','handStripStitchedA','handStripStitchedB','handStripRawA','handStripRawB','handStripRawConsensus','handStripPaddedA','handStripPaddedB','handStripPaddedConsensus','handStripAttenuatedA','handStripAttenuatedB','handStripAttenuatedConsensus','v45GeometryRing','v45GeometryEnvelope','handMultiApertureAgreement','handMultiApertureGeometry','v46GeometryRing','v46GeometryEnvelope','handV46EdgeCorroborated','handV46BubbleCorroborated','v47GeometryRing','v47GeometryEnvelope','v48Projected','v49Integrated','handV47TransferCorroborated'];
export const studentAuditFields=['compared','exact','incorrect','review','gradeAgree','falseCredit','falseDenial'];
function csvRows(text){
 if(typeof text!=='string'||text.length>12000000)throw Error('Invalid or oversized NR comparison CSV.');
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c==='"'&&!cell&&!closed){quoted=true;continue;}
  if(c===','||c==='\n'||c==='\r'){
   row.push(cell);cell='';closed=false;
   if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(v=>v!==''))rows.push(row);row=[];}
   continue;
  }
  if(closed||c==='"')throw Error('Malformed NR comparison CSV.');
  cell+=c;
 }
 if(quoted)throw Error('Malformed NR comparison CSV.');
 row.push(cell);if(row.some(v=>v!==''))rows.push(row);
 return rows;
}
function refResponse(raw){
 const v=String(raw??'').trim().replace(/-+$/g,m=>' '.repeat(m.length));
 if(v===''||v==='    ')return '    ';
 if(v.length>4||!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(v))return null;
 return v.padEnd(4,' ');
}
// Python NRbox audit contains one record per physical slot, not per answer.
// Retain order explicitly, verify complete groups against discovered template.
const referenceError=(code,message)=>Object.assign(new Error(message),{referenceCode:code});
const reviewed=v=>!['0','false','no',''].includes(String(v??'').trim().toLowerCase());
function pageNumber(v,offset){if(!/^\d+$/.test(v.trim()))throw referenceError('csv-page','Invalid CSV page index.');const n=Number(v)+offset;if(!Number.isSafeInteger(n)||n<1)throw referenceError('csv-page','Invalid CSV page index.');return n;}
function slotResponse(v){const x=String(v??'').trim();return x===''||x==='-'?' ':/^[0-9.]$/.test(x)?x:null;}
export function parseStudentNrReference(text){
 const rows=csvRows(text),header=rows.shift()?.map(s=>s.trim().toLowerCase())??[];
 if(new Set(header).size!==header.length)throw referenceError('csv-header','Duplicate comparison CSV headers.');
 const ix=k=>header.indexOf(k),has=(...ks)=>ks.every(k=>ix(k)>=0);
 const python=has('page','type','question','detected','review'),manual=has('page','question','response')&&!python;
 const score=has('page','dv','pr_mc','pr_nr')||has('page','dv','pr_mc','pr_nr_confirmed','pr_nr_pending');
 const handwriting=has('page','nr','handwriting','confidence','bubbles','key','status');
 if(!python&&!manual&&!score&&!handwriting)throw referenceError('csv-header','CSV format not recognized. Choose a Python bubble audit, score summary, handwriting audit, or teacher response CSV.');
 // Actual Python exports use one-based pages. Legacy exports with an explicit page zero retain zero-based compatibility. Never shift based on answer agreement.
 const pageBase=manual?1:rows.some(row=>row[ix('page')]?.trim()==='0')?0:1;
 const records=new Map(),boxes=new Map();let skipped=0;const kind=score?'python-score':handwriting?'python-handwriting':python?'python-comparator':'teacher-reference';
 for(const row of rows){
  if(row.length!==header.length)throw referenceError('csv-columns','Inconsistent comparison CSV columns.');
  const get=k=>row[ix(k)]??'';
  const type=get('type').trim().toUpperCase();
  if(python&&!['NR','NRBOX'].includes(type))continue;
  const page=pageNumber(get('page'),1-pageBase);
  if(score){
   const confirmed=get(has('pr_nr')?'pr_nr':'pr_nr_confirmed').trim(),pending=has('pr_nr_pending')?get('pr_nr_pending').trim():'0';
   if(!/^\d+$/.test(confirmed)||!/^\d+$/.test(pending)||records.has(page))throw referenceError('csv-score','Invalid or duplicate score row.');
   const response=Number(confirmed),unresolved=Number(pending);
   if(!Number.isSafeInteger(response)||!Number.isSafeInteger(unresolved))throw referenceError('csv-score','Invalid NR score.');
   records.set(page,{page,response,unresolved});continue;
  }
  if(python&&type==='NRBOX'){
   const entries=boxes.get(page)??[];
   entries.push({label:get('question').trim().toUpperCase(),symbol:reviewed(get('review'))?null:slotResponse(get('detected'))});boxes.set(page,entries);continue;
  }
  const q=get(handwriting?'nr':'question').trim().toUpperCase();
  if(!/^(?:NR)?[1-9]\d*$/.test(q))throw referenceError('csv-question','Invalid comparison question identifier.');
  const id=q.startsWith('NR')?q:'NR'+q,k=page+':'+id;
  if(records.has(k))throw referenceError('csv-duplicate','Duplicate NR comparison row.');
  // Handwriting output is a separate unverified OCR comparator, not truth.
  let response=refResponse(get(handwriting?'handwriting':python?'detected':'response'));
  if(python&&reviewed(get('review')))response=null;
  if(handwriting&&!get('handwriting').trim())response=null;
  if(response===null)skipped++;records.set(k,{page,id,response});
 }
 if(!records.size&&!boxes.size)throw referenceError('csv-no-nr','No NR rows found in comparison CSV.');
 if(records.size&&boxes.size)throw referenceError('csv-mixed','Mixed NR answer and NRbox rows are not supported.');
 return {kind,records,boxes,skipped,pageBase};
}
export function validateStudentNrReference(reference,template,pageCount){
 if(!reference)return null;
 const items=template.items.filter(i=>i.kind==='nr'),nr=new Map(items.map(i=>[i.id,i]));
 if(reference.kind==='python-score'){
  for(const r of reference.records.values())if(r.page>pageCount)throw referenceError('csv-page-range','Score CSV has pages outside the student stack.');else if(r.response+r.unresolved>nr.size)throw referenceError('csv-score-range','NR score exceeds the number of discovered NR questions.');
  return {kind:reference.kind,rows:reference.records.size,skipped:0,expected:pageCount,pageBase:reference.pageBase};
 }
 if(reference.boxes?.size){
  let labels=null;const grouped=new Map();let skipped=0;
  for(const [page,entries] of reference.boxes){
   if(page>pageCount)throw referenceError('csv-page-range','NRbox CSV contains pages outside the student stack.');
   if(entries.length!==items.length*4)throw referenceError('csv-slot-count','NRbox CSV must contain four slots per discovered NR question on each included page.');
   if(entries.some(e=>!e.label))throw referenceError('csv-slot-order','NRbox slot identifiers are missing.');
   if(entries.every(e=>/^\d+$/.test(e.label))&&!entries.every((e,j)=>Number(e.label)===j+1))throw referenceError('csv-slot-order','Numbered NRbox slots must be consecutive and ordered starting at 1.');
   const signature=JSON.stringify(entries.map(e=>e.label));
   if(labels!==null&&labels!==signature)throw referenceError('csv-slot-order','NRbox question/slot labels change between pages.');
   labels=signature;
   // The Python audit contract is position order. Explicitly verify repeated
   // question labels if present; sequential slot indices are also accepted.
   const groups=items.map((item,j)=>entries.slice(j*4,j*4+4));
   const repeated=groups.every(g=>g.every(e=>e.label===g[0].label));
   if(repeated&&new Set(groups.map(g=>g[0].label)).size!==items.length)throw referenceError('csv-slot-order','NRbox question groups are not distinct.');
   for(const [j,g] of groups.entries()){
    const item=items[j],raw=g.some(e=>e.symbol===null)?null:g.map(e=>e.symbol).join('');
    const response=raw===null||raw!=='    '&&!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(raw)?null:raw;
    if(response===null)skipped++;
    grouped.set(page+':'+item.id,{page,id:item.id,response});
   }
  }
  reference.records=grouped;reference.skipped=skipped;
 }
 for(const r of reference.records.values()){
  if(!nr.has(r.id)||r.page>pageCount)throw referenceError('csv-layout','Comparison CSV does not match the student stack or NR question identities.');
  if(r.response!==null&&normalizeAnswer(nr.get(r.id),r.response).status==='invalid')throw referenceError('csv-layout','Comparison CSV contains a response outside the discovered NR layout.');
 }
 return {kind:reference.kind,rows:reference.records.size,skipped:reference.skipped,expected:pageCount*nr.size,pageBase:reference.pageBase};
}
export function auditStudentNrScorePage(reference,page,template,observations,key){
 const row=reference.records.get(page),items=template.items.filter(i=>i.kind==='nr'),byId=new Map((observations??[]).map(i=>[i.id,i]));
 const out={matched:Number(!!row),missing:Number(!row),referenceReview:Number(!!row&&row.unresolved>0),engines:{}};
 for(const name of studentAuditEngines){
  const a={compared:0,agree:0,higher:0,lower:0,review:0};
  if(row&&!row.unresolved){
   a.compared=1;let credit=0,unresolved=false;
   for(const i of items){const r=byId.get(i.id)?.nrStudentAudit?.[name];
    const raw=r?.status==='blank'?'    ':typeof r?.rawText==='string'&&r.rawText.trim()?refResponse(r.rawText):null;
    if(!r||r.review||!['single','blank'].includes(r.status)||raw===null){unresolved=true;continue;}
    const p=normalizeAnswer(i,raw),expected=normalizeAnswer(i,key[i.id]);
    if(p.status==='invalid'||expected.status!=='valid'){unresolved=true;continue;}
    credit+=Number(p.status==='valid'&&p.value===expected.value);
   }
   if(unresolved)a.review=1;else if(credit===row.response)a.agree=1;else if(credit>row.response)a.higher=1;else a.lower=1;
  }
  out.engines[name]=a;
 }
 return out;
}
export function auditStudentNrPage(reference,page,template,observations,key){
 if(reference.kind==='python-score')return auditStudentNrScorePage(reference,page,template,observations,key);
 const fields=()=>Object.fromEntries(studentAuditFields.map(k=>[k,0]));
 const out={matched:0,missing:0,referenceReview:0,engines:Object.fromEntries(studentAuditEngines.map(k=>[k,fields()]))};
 const byId=new Map((observations??[]).map(i=>[i.id,i]));
 for(const item of template.items.filter(i=>i.kind==='nr')){
  const row=reference.records.get(page+':'+item.id);
  if(!row){out.missing++;continue;}
  if(row.response===null){out.referenceReview++;continue;}
  out.matched++;
  const truth=row.response,expected=normalizeAnswer(item,key[item.id]),truthValue=normalizeAnswer(item,truth);
  const truthCredit=expected.status==='valid'&&truthValue.status==='valid'&&truthValue.value===expected.value;
  for(const name of studentAuditEngines){
   const a=out.engines[name],r=byId.get(item.id)?.nrStudentAudit?.[name];a.compared++;
   if(!r||r.review||!['single','blank'].includes(r.status)){a.review++;continue;}
   const raw=r.status==='blank'?'    ':typeof r.rawText==='string'&&r.rawText.trim()?refResponse(r.rawText):null;
   if(raw===null){a.review++;continue;}
   if(raw===truth)a.exact++;else a.incorrect++;
   const parsed=normalizeAnswer(item,raw);
   if(parsed.status==='invalid'){a.review++;if(raw===truth)a.exact--;else a.incorrect--;continue;}
   const credit=expected.status==='valid'&&parsed.status==='valid'&&parsed.value===expected.value;
   if(credit===truthCredit)a.gradeAgree++;else if(credit)a.falseCredit++;else a.falseDenial++;
  }
 }
 return out;
}

// A finite batch qualification result is descriptive, never an automatic
// release gate. A Python comparator alone cannot establish visual truth.
export function summarizeStudentQualification(report,reader='maskEnsemble'){
 if(!report||report.incomplete||!Number.isSafeInteger(report.expected)||report.expected<=0)return null;
 const a=report.engines?.[reader];
 if(!a)return null;
 const consistent=report.matched+report.missing+report.referenceReview===report.expected&&a.compared===report.matched&&a.exact+a.incorrect+a.review===a.compared&&a.gradeAgree+a.falseCredit+a.falseDenial===a.exact+a.incorrect;
 const complete=consistent&&report.matched===report.expected;
 const exact=complete&&a.exact===report.expected&&a.incorrect===0&&a.review===0&&a.falseCredit===0&&a.falseDenial===0;
 return {referenceKind:report.kind,complete,consistent,exact,expected:report.expected,matched:report.matched,resolved:a.exact+a.incorrect,exactResponses:a.exact,incorrect:a.incorrect,review:a.review,falseCredit:a.falseCredit,falseDenial:a.falseDenial};
}

// Descriptive qualification for the frozen leading reader and converged
// candidate. No single batch, comparator, or boolean authorizes promotion.
export function summarizeV25Qualification(report){
 const names=['v24Adaptive18','v25SpatialConsensus','v25StrictGeometry','v25GridGeometry','v26Integrated','v27ObservableGeometry','v27TranslatedGeometry','v27Integrated','v28LastRing','v28LastEnvelope','v28WeakCorroboration'];
 if(!report||report.incomplete||!['python-comparator','teacher-reference'].includes(report.kind)||!Number.isSafeInteger(report.expected)||report.expected<=0)return null;
 const out={referenceKind:report.kind,independentTeacherReference:report.kind==='teacher-reference',expected:report.expected,matched:report.matched,referenceReview:report.referenceReview,missing:report.missing,readers:{}};
 const coverage=[report.matched,report.missing,report.referenceReview].every(n=>Number.isSafeInteger(n)&&n>=0)&&report.matched+report.missing+report.referenceReview===report.expected;
 for(const n of names){
  const a=report.engines?.[n];if(!a)continue;
  const consistent=coverage&&studentAuditFields.every(k=>Number.isSafeInteger(a[k])&&a[k]>=0)&&a.compared===report.matched&&a.exact+a.incorrect+a.review===a.compared&&a.gradeAgree+a.falseCredit+a.falseDenial===a.exact+a.incorrect;
  const complete=consistent&&report.matched===report.expected,zeroObservedErrors=consistent&&a.exact>0&&a.incorrect===0&&a.falseCredit===0&&a.falseDenial===0;
  out.readers[n]={consistent,complete,zeroObservedErrors,exact:a.exact,incorrect:a.incorrect,review:a.review,falseCredit:a.falseCredit,falseDenial:a.falseDenial,allResponsesExact:complete&&zeroObservedErrors&&a.review===0};
 }
 return out;
}

// Shadow transcription: no change to grading, review status, or reader selection.
// Neither answer key nor external reference enters this function.
const handLabels=/^(?:[0-9.]|blank|other)$/;
const validProbability=x=>Number.isFinite(x)&&x>=0&&x<=1;
const strictThreshold=s=>s==='blank'?.95:s==='.'?.9219172932330828:.85;
const relaxedThreshold=s=>s==='blank'?.85:s==='.'?.80:.65;
const handPoseNames=['handwritingPoseA','handwritingPoseB','handwritingGlobal','handwritingRelaxedConsensus'];
const tinyHandNames=['tinyHandRawA','tinyHandRawB','tinyHandEnhancedA','tinyHandEnhancedB','tinyHandEnhancedConsensus'];
function cleanTinyHand(p){
 if(!p||!['glyph','blank-evidence','empty-uncertain','other','unavailable'].includes(p.status))return null;
 const label=p.status==='blank-evidence'&&p.label==='blank'?'blank':p.status==='glyph'&&typeof p.label==='string'&&/^[0-9.]$/.test(p.label)?p.label:null;
 return {label,confidence:validProbability(p.confidence)?p.confidence:null,status:p.status};
}
function tinyHandSymbol(p,t,j){
 if(p?.status==='blank-evidence'&&p.label==='blank')return ' ';
 if(p?.status!=='glyph'||p.confidence===null||p.confidence<.80||!t?.slots[j]?.includes(p.label))return null;
 return p.label;
}
function cleanHandPose(p){
 if(!p||typeof p.label!=='string'||!handLabels.test(p.label)||!validProbability(p.confidence))return null;
 return {label:p.label,confidence:p.confidence,runnerUp:typeof p.runnerUp==='string'&&handLabels.test(p.runnerUp)?p.runnerUp:null,runnerConfidence:validProbability(p.runnerConfidence)?p.runnerConfidence:null,crop:Object.fromEntries(['background','inkFraction','edgeInkFraction'].filter(k=>validProbability(p.crop?.[k])).map(k=>[k,p.crop[k]]))};
}
function poseSymbol(p,t,j,threshold){
 if(!p||p.label==='other'||p.confidence<threshold(p.label))return null;
 return p.label==='blank'?' ':t?.slots[j]?.includes(p.label)?p.label:null;
}
function handReading(symbols,t){
 const word=symbols.length===4&&symbols.every(s=>s!==null)?symbols.join(''):null;
 const parsed=word!==null&&t?normalizeAnswer(t,word):null;
 const ok=parsed?.status==='valid'||parsed?.status==='blank';
 return {rawText:ok?word:null,status:ok?(parsed.status==='blank'?'blank':'single'):'ambiguous',review:!ok};
}
// Unconditioned slot fusion. Any accepted competing label causes abstention.
export function fuseHandSlot(older,tiny,minimum=2){
 const votes=tiny.filter(v=>v!==null),distinct=new Set(votes);
 if(older!==null)distinct.add(older);
 if(distinct.size!==1)return {symbol:null,conflict:distinct.size>1};
 const symbol=[...distinct][0];
 return {symbol:older!==null||votes.length>=minimum?symbol:null,conflict:false};
}
function rowCandidate(row,spatial,t){
 if(!row||typeof row.sequence!=='string'||!/^[0-9.]{1,4}$/.test(row.sequence)||!validProbability(row.confidence)||row.confidence<.80)return handReading([],t);
 // Sequence OCR loses box alignment. Only accept four characters, or
 // uniquely place a shorter sequence using independent blank evidence.
 const active=spatial.map(v=>!v);
 if(active.filter(Boolean).length!==row.sequence.length)return handReading([],t);
 let k=0;const symbols=active.map(v=>v?row.sequence[k++]:' ');
 if(symbols.some((v,j)=>v!==' '&&!t?.slots[j]?.includes(v)))return handReading([],t);
 return handReading(symbols,t);
}
// Combine complete row candidates with partial slot predictions; never
// override an accepted slot or silently resolve competing row strings.
export function combineHandRows(slots,rows,minimum,t){
 const accepted=rows.filter(r=>r?.status==='single'&&!r.review&&typeof r.rawText==='string'&&r.rawText.length===4);
 if(slots.some(s=>s.conflict)||new Set(accepted.map(r=>r.rawText)).size>1)return handReading([],t);
 const row=accepted.length>=minimum?accepted[0].rawText:null;
 if(accepted.some(r=>slots.some((s,j)=>s.symbol!==null&&s.symbol!==r.rawText[j])))return handReading([],t);
 return handReading(slots.map((s,j)=>s.symbol??row?.[j]??null),t);
}
function rectangleEvidence(raw){
 return Array.from({length:2},(_,k)=>Array.from({length:2},(_,a)=>{
  const p=raw?.[k]?.[a],scale=a===0?.8:.9;
  if(p?.scale!==scale)return null;
  const metrics=Object.fromEntries(['rawInk','referenceInk','residualInk','rawPeak','refPeak','residualPeak'].filter(n=>validProbability(p[n])).map(n=>[n,p[n]]));
  if(Object.keys(metrics).length!==6)return null;
  return {scale,qualified:p.qualified===true,blank:p.qualified===true&&p.blank===true,...metrics};
 }));
}
function cleanWeightedRectangle(p){
 const names=['centralInk','centralPeak','centralResidual','edgeInk','edgePeak','edgeResidual','edgeReference','weightedInk','weightedResidual'];
 if(!p||!names.every(k=>validProbability(p[k])))return null;
 return {...Object.fromEntries(names.map(k=>[k,p[k]])),qualified:p.qualified===true,blank:p.qualified===true&&p.blank===true,centralClear:p.centralClear===true,edgeClear:p.edgeClear===true,printSupported:p.printSupported===true};
}
function cleanCentralRectangle(p){
 if(!p||!validProbability(p.coreInk)||!validProbability(p.corePeak)||!['suspicious','matchedPrint','noise'].every(k=>Number.isInteger(p[k])&&p[k]>=0&&p[k]<=1444))return null;
 return {coreInk:p.coreInk,corePeak:p.corePeak,qualified:p.qualified===true,preliminary:p.qualified===true&&p.preliminary===true,blank:p.qualified===true&&p.preliminary===true&&p.blank===true&&p.suspicious===0,suspicious:p.suspicious,matchedPrint:p.matchedPrint,noise:p.noise};
}
// Central ink can propose a blank; it cannot override a plausible
// handwritten symbol, including a high-confidence off-grammar symbol.
export function centralBlankDecision(evidence,poses,tiny,decimalAllowed){
 const preliminary=evidence.length===2&&evidence.every(p=>p?.qualified&&p.preliminary);
 if(!preliminary)return {preliminary:false,blank:false,reason:'central-unresolved'};
 if(evidence.some(p=>!p.blank||p.suspicious!==0))return {preliminary:true,blank:false,reason:'peripheral-or-stroke'};
 const contradiction=poses.some(p=>p&&typeof p.label==='string'&&/^[0-9.]$/.test(p.label)&&p.confidence>=(p.label==='.'?.50:.65))||tiny.some(p=>p?.status==='glyph'&&p.confidence>=.50);
 if(contradiction)return {preliminary:true,blank:false,reason:'ocr-contradiction'};
 // A dot may be small or near the margin; insist on independent
 // affirmative blank evidence for decimal-capable columns.
 const blankPose=poses.length>=2&&poses.slice(0,2).every(p=>p?.label==='blank'&&p.confidence>=.85);
 const blankTiny=tiny[0]?.status==='blank-evidence'&&tiny[1]?.status==='blank-evidence';
 if(decimalAllowed&&!blankPose&&!blankTiny)return {preliminary:true,blank:false,reason:'decimal-unconfirmed'};
 return {preliminary:true,blank:true,reason:'blank'};
}
function cleanResidualBlank(p){
 const fields=['faintNoise','referenceNoise','print','unexplained','compactDark','coreStroke'];
 if(!p||!validProbability(p.coreInk)||!validProbability(p.corePeak)||!fields.every(k=>Number.isInteger(p[k])&&p[k]>=0&&p[k]<=1444))return null;
 return {coreInk:p.coreInk,corePeak:p.corePeak,qualified:p.qualified===true,preliminary:p.qualified===true&&p.preliminary===true,blank:p.qualified===true&&p.preliminary===true&&p.blank===true&&p.unexplained===0,...Object.fromEntries(fields.map(k=>[k,p[k]]))};
}
function cleanHalo(p){
 if(!p||!validProbability(p.removed)||!Array.isArray(p.apertures)||p.apertures.length!==4||!Array.isArray(p.profiles)||p.profiles.length!==4)return null;
 const apertures=p.apertures.map((a,i)=>a?.inset===[0,2,4,6][i]&&validProbability(a.mean)&&validProbability(a.peak)&&Number.isFinite(a.mass)&&a.mass>=0&&a.mass<=1444?{inset:a.inset,mean:a.mean,peak:a.peak,mass:a.mass}:null);
 const profiles=p.profiles.map(a=>a&&validProbability(a.support)&&Array.isArray(a.levels)&&a.levels.length===8&&a.levels.every(validProbability)?{levels:a.levels,support:a.support}:null);
 if(apertures.some(a=>!a)||profiles.some(a=>!a))return null;
 return {ink:cleanResidualBlank(p.ink),removed:p.removed,apertures,profiles};
}
function cleanFittedRectangle(p){
 if(!p)return null;
 const reasons=['fit','student-geometry','student-line-evidence','student-intersection','student-interior-size','student-missing','reference-geometry','reference-line-evidence','reference-intersection','reference-interior-size','reference-missing','sample'];
 const reason=reasons.includes(p.reason)?p.reason:'other';
 if(p.qualified!==true)return {qualified:false,reason};
 if(!Number.isFinite(p.maxShift)||p.maxShift<0||p.maxShift>6||!Number.isFinite(p.referenceShift)||p.referenceShift<0||p.referenceShift>6||!validProbability(p.minSupport))return null;
 return {qualified:true,reason,maxShift:p.maxShift,referenceShift:p.referenceShift,minSupport:p.minSupport,ink:cleanResidualBlank(p.ink)};
}
export function residualBlankDecision(evidence,poses,tiny){
 if(evidence.length!==2||!evidence.every(p=>p?.qualified&&p.preliminary))return {blank:false,reason:'core'};
 if(!evidence.every(p=>p.blank&&p.unexplained===0))return {blank:false,reason:'ink'};
 if(poses.some(p=>p&&/^[0-9.]$/.test(p.label)&&p.confidence>=.50)||tiny.some(p=>p?.status==='glyph'&&p.confidence>=.50))return {blank:false,reason:'ocr'};
 return {blank:true,reason:'blank'};
}
// Grammar supplies alignment, NEVER a missing physical blank. A short
// OCR sequence is left-justified only if every trailing column has
// affirmative physical evidence and no occupied column is known blank.
export function trailingRowCandidate(row,physical,t){
 if(!row||typeof row.sequence!=='string'||!/^[0-9.]{1,4}$/.test(row.sequence)||!validProbability(row.confidence)||row.confidence<.80||physical.length!==4)return handReading([],t);
 const n=row.sequence.length;
 if(physical.slice(0,n).some(Boolean)||!physical.slice(n).every(v=>v===true))return handReading([],t);
 const word=row.sequence.padEnd(4,' ');
 return handReading([...word],t);
}
export function multimodalWeak(i,t,hand,slots){
 const prior=i.nrStudentAudit?.v27Integrated,weak=i.nrStudentAudit?.v28WeakCorroboration;
 if(!t||prior?.review!==true||i.v27Integration?.reason!=='insufficient-corroboration'||weak?.review!==false||weak.status!=='single'||typeof weak.rawText!=='string'||normalizeAnswer(t,weak.rawText).status!=='valid')return null;
 if(i.recognitionTrace?.unobservable||i.recognitionTrace?.multiple||hand?.status!=='single'||hand.review||hand.rawText!==weak.rawText)return null;
 // Require evidence beyond the sequence OCR: three compatible resolved
 // individually sampled symbols, including independently inferred blanks.
 if(slots.filter((s,j)=>s.symbol===weak.rawText[j]).length<3||slots.some((s,j)=>s.conflict||s.symbol!==null&&s.symbol!==weak.rawText[j]))return null;
 return {status:'single',rawText:weak.rawText,review:false};
}

// v40: retain the frozen v27 decision unless both the already-qualified
// weak bubble recovery and independent handwriting corroboration agree.
// No reference CSV or key answer is an input. The legacy toggle is honored.
export function attachV40Integrated(observation,template,{enabled=true}={}){
 const byId=new Map(template.items.map(t=>[t.id,t]));
 const summary={items:0,recovered:0,applied:0,review:0};
 const items=observation.items.map(i=>{
  const t=byId.get(i.id),a=i.nrStudentAudit,prior=a?.v27Integrated;
  if(i.kind!=='nr'||t?.kind!=='nr'||!prior)return i;
  const legacy=i.v27Integration?.legacy,weak=a.v28WeakCorroboration,hand=a.handMultimodalWeak;
  const valid=r=>r?.status==='single'&&r.review===false&&typeof r.rawText==='string'&&r.rawText.length===4&&normalizeAnswer(t,r.rawText).status==='valid';
  const source=i.bubbleAudit?.find(e=>e.engine==='v28-weak-corroboration'&&e.status==='single'&&e.response===weak?.rawText&&e.groups?.length===4);
  const recovered=prior.review===true&&prior.status==='ambiguous'&&i.v27Integration?.reason==='insufficient-corroboration'&&valid(legacy)&&valid(weak)&&valid(hand)&&legacy.rawText===weak.rawText&&hand.rawText===weak.rawText&&i.recognitionTrace?.unobservable!==true&&i.recognitionTrace?.multiple!==true&&i.status!=='multiple'&&i.slots?.length===4&&i.slots.every((g,j)=>g.choices?.length===t.slots[j].length&&t.slots[j].every(sym=>g.choices.some(c=>c.symbol===sym&&c.evidence?.choiceObservable===true)))&&!!source;
  const r=recovered?{status:'single',rawText:weak.rawText,review:false}:prior;
  const applied=recovered&&enabled&&i.v27Integration?.enabled===true;
  summary.items++;summary.recovered+=Number(recovered);summary.applied+=Number(applied);summary.review+=Number(r.review===true);
  const next={...i,nrStudentAudit:{...a,v40Integrated:r}};
  if(!recovered)return next;
  next.bubbleAudit=[...(i.bubbleAudit??[]).map(e=>applied?{...e,selected:false}:e),{...source,engine:'v40-integrated',selected:applied,shadow:!applied}];
  if(!applied)return next;
  return {...next,...r,reasons:[],confidence:null,v40Integration:{enabled:true,accepted:true,recovered:true,reason:'weak-multimodal-corroboration',legacy},
   slots:i.slots.map((g,j)=>({...g,symbol:r.rawText[j]===' '?null:r.rawText[j],status:r.rawText[j]===' '?'blank':'single',review:false,reasons:[]}))};
 });
 return {observation:{...observation,items},summary};
}


// Diagnose failures without using bubble answers or exporting labels.
export function summarizeRectHandFailure(h){
 const v=h?.variants?.handRowRectFusion;
 const out={items:1,resolved:Number(v?.status==='single'&&v.review===false),unresolved:0,weakOrMissingRows:0,conflictingRows:0,unresolvedSlots:0,slotConflicts:0,unqualifiedTrailingBlank:0};
 if(out.resolved)return out;
 out.unresolved=1;
 const slots=h?.poseSlots??[],rows=slots[0]?.rowEvidence??[];
 const accepted=rows.filter(r=>typeof r.sequence==='string'&&/^[0-9.]{1,4}$/.test(r.sequence)&&Number.isFinite(r.confidence)&&r.confidence>=.80);
 out.weakOrMissingRows=Number(accepted.length<2);
 out.conflictingRows=Number(accepted.length===2&&accepted[0].sequence!==accepted[1].sequence);
 for(const s of slots){out.unresolvedSlots+=Number(s.fusion?.one?.symbol==null);out.slotConflicts+=Number(s.fusion?.one?.conflict===true);}
 const last=slots[3],short=accepted.some(r=>r.sequence.length<4);
 const rectBlank=last?.rectangle?.length===2&&last.rectangle.every(p=>p[0]?.qualified&&p[0].blank&&p[1]?.qualified&&p[1].blank);
 if(short&&last?.fusion?.one?.symbol==null&&!last?.fusion?.spatialBlank&&!rectBlank&&!['centralRectangle','residualRectangle','fittedRectangle','haloRectangle'].some(k=>last?.[k]?.blank===true))out.unqualifiedTrailingBlank=1;
 return out;
}


// Full-boundary shadow: affirmative physical blank and two agreeing row
// views. Never infer a blank solely from short OCR sequence length.
export function boundaryHandReading(t,source,poseSlots){
 const physical=poseSlots.map((s,j)=>{
  const evidence=[0,1].map(k=>source?.boundaryEvidence?.[j]?.[k]);
  const reads=[0,1].map(k=>cleanTinyHand(source?.boundaryTiny?.[j]?.[k]));
  const old=[...s.poses,...s.tiny];
  const glyphVeto=old.some(p=>p&&/^[0-9.]$/.test(p.label)&&p.confidence>=.50)||reads.some(p=>p?.status==='glyph'&&p.confidence>=.50);
  const blank=evidence.every(p=>p?.qualified===true&&p.blank===true&&Number.isFinite(p.mass)&&p.mass<=3.5&&Number.isFinite(p.peak)&&p.peak<.085)&&!glyphVeto;
  const [a,b]=reads.map(p=>tinyHandSymbol(p,t,j));
  const symbol=blank?' ':a!==null&&a!==' '&&a===b?a:null;
  s.boundary={evidence:evidence.map(p=>p?.qualified===true?{qualified:true,blank:p.blank===true,mass:p.mass,peak:p.peak,removed:p.removed,retained:p.retained,compact:p.compact,saturated:p.saturated}:null),reads,blank};
  return {blank,symbol,conflict:a!==null&&b!==null&&a!==b};
 });
 const rows=[0,1].map(k=>trailingRowCandidate(source?.boundaryRow?.[k],physical.map(s=>s.blank),t));
 const reading=combineHandRows(physical,rows,2,t);
 if(poseSlots.length)poseSlots[0].boundaryRowEvidence=[0,1].map(k=>{const r=source?.boundaryRow?.[k];return {sequence:typeof r?.sequence==='string'&&/^[0-9.]{1,4}$/.test(r.sequence)?r.sequence:null,confidence:validProbability(r?.confidence)?r.confidence:null};});
 return rows.every(r=>r.status==='single'&&!r.review&&r.rawText===reading.rawText)?reading:handReading([],t);
}
export function multipleMarkSuggestion(i){
 if(i.kind!=='nr'||i.review!==true||i.status!=='multiple'||i.v27Integration?.reason!=='multiple-marks')return null;
 const h=i.handwritingShadow,r=h?.variants?.handRowRectFusion,rows=h?.poseSlots?.[0]?.rowEvidence;
 if(r?.review!==false||r.status!=='single'||typeof r.rawText!=='string'||!/^[0-9.]{1,4}$/.test(r.rawText.trim())||rows?.length!==2||!rows.every(v=>v?.sequence===r.rawText.trim()&&v.confidence>=.90))return null;
 const boundary=h.variants?.handBoundaryFusion;
 if(boundary?.review===false&&boundary.status==='single'&&boundary.rawText!==r.rawText)return null;
 return r.rawText.trim();
}
export function summarizeV43Boundary(i){
 const h=i.handwritingShadow,slots=h?.poseSlots??[],r=h?.variants?.handBoundaryFusion;
 return {items:1,poses:slots.length*2,qualified:slots.flatMap(s=>s.boundary?.evidence??[]).filter(p=>p?.qualified).length,blankSlots:slots.filter(s=>s.boundary?.blank).length,complete:Number(r?.status==='single'&&r.review===false),multipleSuggestions:Number(!!multipleMarkSuggestion(i))};
}


// OCR transcription ablation only: grammar pads a shorter candidate for
// reference comparison, NOT physical proof of a blank or grade authority.
// Individual readings intentionally do not use a confidence gate.
export function stripTranscription(row,t){
 if(typeof row?.sequence!=='string'||!/^[0-9.]{1,4}$/.test(row.sequence))return handReading([],t);
 return handReading([...row.sequence.padEnd(4,' ')],t);
}
export function stripTranscriptions(source,t,poseSlots){
 const variants={},evidence={};
 for(const [mode,cap] of [['stitched','Stitched'],['raw','Raw'],['padded','Padded'],['attenuated','Attenuated']]){
  const rows=mode==='stitched'?source?.tinyRows:source?.stripReads?.[mode];
  const clean=[0,1].map(k=>{const r=rows?.[k];if(!r)return null;return {sequence:typeof r.sequence==='string'&&/^[0-9.]{1,4}$/.test(r.sequence)?r.sequence:null,confidence:validProbability(r.confidence)?r.confidence:null,status:['empty','sequence','other','unavailable'].includes(r.status)?r.status:r.sequence?'sequence':'unavailable',length:Number.isInteger(r.length)&&r.length>=0&&r.length<=32?r.length:null,numericOnly:r.numericOnly===true,changed:Number.isInteger(r.changed)&&r.changed>=0&&r.changed<=18432?r.changed:0};});
  evidence[mode]=clean;
  const [a,b]=clean.map(r=>stripTranscription(r,t));variants['handStrip'+cap+'A']=a;variants['handStrip'+cap+'B']=b;
  if(mode!=='stitched')variants['handStrip'+cap+'Consensus']=a.status==='single'&&b.status==='single'&&a.rawText===b.rawText&&clean.every(r=>r?.confidence>=.80)?a:handReading([],t);
 }
 if(poseSlots.length){poseSlots[0].stripEvidence=evidence;poseSlots[0].stripAcquisition=Object.fromEntries(['raw','padded','attenuated'].map(mode=>[mode,[0,1].map(k=>source?.stripAcquisition?.[mode]?.[k]===true)]));}
 return variants;
}
export function summarizeV44Strip(i){
 const h=i.handwritingShadow,e=h?.poseSlots?.[0]?.stripEvidence??{},v=h?.variants??{};
 return Object.fromEntries([['stitched','Stitched'],['raw','Raw'],['padded','Padded'],['attenuated','Attenuated']].map(([mode,cap])=>{
  const rows=e[mode]??[],a={items:1,expected:2,sampled:mode==='stitched'?rows.filter(Boolean).length:(h?.poseSlots?.[0]?.stripAcquisition?.[mode]??[]).filter(v=>v===true).length,acquired:0,numeric:0,empty:0,other:0,unavailable:0,overlength:0,strong:0,consensus:0,changed:0};
  for(const r of rows){if(!r)continue;a.acquired++;a.numeric+=Number(r.status==='sequence');a.empty+=Number(r.status==='empty');a.other+=Number(r.status==='other');a.unavailable+=Number(r.status==='unavailable');a.overlength+=Number(r.length>4);a.strong+=Number(r.status==='sequence'&&r.confidence>=.80);a.changed+=r.changed??0;}
  a.consensus=Number(v['handStrip'+cap+'Consensus']?.status==='single');return [mode,a];
 }));
}


 // Poses and apertures are correlated views of one model, not independent
 // OCR engines. Group padded/attenuated as one family. All agreeing pairs
 // are retained, including disagreement; a grade is never changed here.
export function multiApertureEvidence(source,t,poseSlots){
 const e=poseSlots[0]?.stripEvidence??{},pairs=[];
 for(const mode of ['stitched','raw','padded','attenuated']){
  const rows=e[mode]??[],a=rows[0],b=rows[1];
  if(a?.confidence>=.80&&b?.confidence>=.80&&a.sequence===b.sequence&&stripTranscription(a,t).status==='single')pairs.push({mode,family:mode==='attenuated'||mode==='padded'?'expanded':mode,sequence:a.sequence,confidence:Math.min(a.confidence,b.confidence)});
 }
 const votes=new Map();for(const p of pairs){const s=votes.get(p.sequence)??new Set();s.add(p.family);votes.set(p.sequence,s);}
 const candidates=[...votes].map(([sequence,f])=>({sequence,families:f.size})).sort((a,b)=>b.families-a.families||a.sequence.localeCompare(b.sequence));
 const distinctStrong=new Set(Object.values(e).flat().filter(r=>r?.confidence>=.80&&stripTranscription(r,t).status==='single').map(r=>r.sequence));
 const agreement=candidates.length===1&&candidates[0].families>=2&&distinctStrong.size===1?stripTranscription({sequence:candidates[0].sequence},t):handReading([],t);
 if(poseSlots.length)poseSlots[0].multiAperture={pairs,candidates,disagreement:distinctStrong.size>1};
 return {pairs,candidates,agreement,strongSequences:[...distinctStrong]};
}
export function geometryHandCorroboration(i,t,multi){
 if(i.v27Integration?.reason!=='unsupported-geometry'||i.review!==true||i.status==='multiple'||i.recognitionTrace?.multiple===true)return null;
 const a=i.nrStudentAudit??{},matches=[];
 for(const [name,label] of [['v45GeometryRing','v45-geometry-ring'],['v45GeometryEnvelope','v45-geometry-envelope']]){
  const r=a[name],e=i.bubbleAudit?.findLast(v=>v.engine===label);
  if(r?.status==='single'&&r.review===false&&typeof r.rawText==='string'&&r.rawText.length===4&&normalizeAnswer(t,r.rawText).status==='valid'&&e?.status==='single'&&e.newGeometryMeasurement===true&&e.response===r.rawText&&e.groups?.length===4)matches.push(r.rawText);
 }
 if(!matches.length||new Set(matches).size!==1)return null;
 const word=matches[0];if(word.trim().length!==4||!multi.pairs.some(p=>p.sequence===word))return null;
 return {status:'single',rawText:word,review:false};
}
export function geometryReviewSuggestion(i){
 if(i.kind!=='nr'||i.review!==true||i.status==='multiple'||i.v27Integration?.reason!=='unsupported-geometry')return null;
 const m=i.handwritingShadow?.poseSlots?.[0]?.multiAperture,pairs=m?.pairs??[];
 const labels={stitched:'inset',raw:'whole strip',padded:'padded strip',attenuated:'lightened borders'};
 const grouped=new Map();
 for(const p of pairs){if(!labels[p.mode]||!(/^[0-9.]{1,4}$/.test(p.sequence)))continue;const a=grouped.get(p.sequence)??[];a.push(labels[p.mode]);grouped.set(p.sequence,a);}
 const text=grouped.size?[...grouped].map(([word,labels])=>word+' ('+labels.join(', ')+')').join(' / '):null;
 const v=i.handwritingShadow?.variants,supported=v?.handV47TransferCorroborated?.status==='single'?v.handV47TransferCorroborated:v?.handV46EdgeCorroborated;
 return text&&supported?.status==='single'&&supported.review===false&&grouped.has(supported.rawText?.trim())?text+'; geometry-supported candidate: '+supported.rawText.trim():text;
}
export function summarizeV45Fusion(i){
 const m=i.handwritingShadow?.poseSlots?.[0]?.multiAperture,v=i.handwritingShadow?.variants;
 return {items:1,pairs:m?.pairs?.length??0,agreement:Number(v?.handMultiApertureAgreement?.status==='single'),disagreement:Number(m?.disagreement===true),geometryCorroborated:Number(v?.handMultiApertureGeometry?.status==='single'),geometrySuggestions:Number(!!geometryReviewSuggestion(i))};
}


 // A new, fully sampled ink envelope is mandatory for this reader. Ring
 // measurement, if available, must not contradict it. Never let agreement
 // of correlated OCR views displace a genuine or potential multiple mark.
export function v46EdgeCorroboration(i,t,multi,version=46){
 if(i.v27Integration?.reason!=='unsupported-geometry'||i.review!==true||i.status==='multiple'||i.recognitionTrace?.multiple===true)return null;
 const a=i.nrStudentAudit??{},r=a['v'+version+'GeometryEnvelope'],e=i.bubbleAudit?.findLast(v=>v.engine==='v'+version+'-geometry-envelope');
 if(r?.status!=='single'||r.review!==false||typeof r.rawText!=='string'||r.rawText.length!==4||normalizeAnswer(t,r.rawText).status!=='valid'||e?.status!=='single'||e.newGeometryMeasurement!==true||e.response!==r.rawText||e.groups?.length!==4)return null;
 if(!Number.isInteger(e.envelopeSlot)||e.envelopeSlot<0||e.envelopeSlot>=4||!t.slots[e.envelopeSlot].includes(e.envelopeSymbol))return null;
 if(e.envelopeState==='filled'?r.rawText[e.envelopeSlot]!==e.envelopeSymbol:e.envelopeState==='unfilled'?r.rawText[e.envelopeSlot]===e.envelopeSymbol:true)return null;
 const ring=a['v'+version+'GeometryRing'],ringAudit=i.bubbleAudit?.findLast(v=>v.engine==='v'+version+'-geometry-ring');
 if(ringAudit?.newGeometryMeasurement===true&&(ring?.status!=='single'||ring.review!==false||ring.rawText!==r.rawText||ringAudit.response!==r.rawText))return null;
 if(!multi.pairs.some(p=>p.sequence===r.rawText.trim())||r.rawText.trim().length!==4)return null;
 return {status:'single',rawText:r.rawText,review:false};
}
export function v46BubbleCorroboration(i,t,multi,poseSlots){
 const b=i.nrStudentAudit?.v27Integrated,word=b?.status==='single'&&b.review===false&&typeof b.rawText==='string'&&normalizeAnswer(t,b.rawText).status==='valid'?b.rawText:null;
 const pairs=multi.pairs??[],match=word!==null&&pairs.some(p=>p.sequence===word.trim()),conflict=word!==null&&[...pairs.map(p=>p.sequence),...(multi.strongSequences??[])].some(s=>s!==word.trim());
 const agreed=multi.agreement?.status==='single'?multi.agreement.rawText:null;
 if(poseSlots.length)poseSlots[0].bubbleCorroboration={bubbleAvailable:word!==null,match,conflict,consensusConflict:word!==null&&agreed!==null&&agreed!==word};
 return match&&!conflict&&i.status!=='multiple'&&i.recognitionTrace?.multiple!==true?handReading([...word],t):handReading([],t);
}
export function summarizeV46Fusion(i){
 const p=i.handwritingShadow?.poseSlots?.[0]?.bubbleCorroboration,v=i.handwritingShadow?.variants;
 return {items:1,bubbleAvailable:Number(p?.bubbleAvailable===true),matched:Number(p?.match===true),conflicting:Number(p?.conflict===true),consensusConflict:Number(p?.consensusConflict===true),bubbleCorroborated:Number(v?.handV46BubbleCorroborated?.status==='single'),edgeCorroborated:Number(v?.handV46EdgeCorroborated?.status==='single')};
}

export function attachHandwritingShadow(observation,template){
 const templates=new Map(template.items.map(t=>[t.id,t]));
 const summary={items:0,unavailable:0,uncertain:0,blankWriting:0,complete:0,agree:0,disagree:0,writtenOnly:0,bubbleReview:0,slots:0,strictSlots:0,noPose:0,poseDisagreement:0,bothOther:0,belowThreshold:0,invalidSlot:0,otherAbstention:0,poseAComplete:0,poseBComplete:0,globalComplete:0,relaxedComplete:0,tinySlots:0,tinyAvailable:0,tinyGlyph:0,tinyBlank:0,tinyUncertain:0,tinyRawAComplete:0,tinyRawBComplete:0,tinyEnhancedAComplete:0,tinyEnhancedBComplete:0,tinyEnhancedConsensusComplete:0,fusionTwoComplete:0,fusionOneComplete:0,fusionSpatialComplete:0,fusionTwoSlots:0,fusionOneSlots:0,fusionSpatialSlots:0,fusionConflicts:0,spatialBlankSlots:0,tinyRowAComplete:0,tinyRowBComplete:0,rect80Qualified:0,rect90Qualified:0,rect80Blank:0,rect90Blank:0,rect80Complete:0,rect90Complete:0,rowFusionTwoComplete:0,rowFusionOneComplete:0,rowRectFusionComplete:0,multimodalCandidates:0,weightedQualified:0,weightedBlank:0,weightedCentralRejected:0,weightedEdgeRejected:0,weightedPrintSupported:0,weightedComplete:0,weightedRowComplete:0,centralQualified:0,centralPreliminary:0,centralBlank:0,centralStrokeVeto:0,centralOcrVeto:0,centralDecimalVeto:0,centralPrintMatched:0,centralComplete:0,centralRowComplete:0,residualQualified:0,residualPreliminary:0,residualBlank:0,residualInkVeto:0,residualOcrVeto:0,residualReferenceNoise:0,residualCompactDark:0,residualCoreStroke:0,residualComplete:0,trailingRowComplete:0,fittedQualified:0,fittedBlank:0,fittedGeometryVeto:0,fittedInkVeto:0,fittedOcrVeto:0,fittedComplete:0,fittedRowComplete:0,haloQualified:0,haloBlank:0,haloRemoved:0,haloComplete:0,haloRowComplete:0,haloCnnComplete:0,haloTinyComplete:0,haloOcrComplete:0};
 const items=observation.items.map(i=>{
  if(i.kind!=='nr')return i;
  summary.items++;
  const t=templates.get(i.id),source=i.handwritingObservation;
  const available=Array.isArray(source?.observations)&&source.observations.length===4;
  const slots=available?source.observations.map((s,j)=>{
   const confidence=Number.isFinite(s?.confidence)&&s.confidence>=0&&s.confidence<=1?s.confidence:0;
   const symbol=s?.symbol===' '&&confidence>=.95?' ':typeof s?.symbol==='string'&&/^[0-9.]$/.test(s.symbol)&&confidence>=(s.symbol==='.' ? .9219172932330828 : .85)&&t?.slots[j]?.includes(s.symbol)?s.symbol:null;
   return {symbol,confidence:symbol===null?0:confidence};
  }):[];
  const candidate=available&&slots.every(s=>s.symbol!==null)?slots.map(s=>s.symbol).join(''):null;
  const parsed=candidate!==null&&t?normalizeAnswer(t,candidate):null;
  const accepted=parsed?.status==='valid'||parsed?.status==='blank';
  const reading={rawText:accepted?candidate:null,status:accepted?(parsed.status==='blank'?'blank':'single'):'ambiguous',review:!accepted};
  let relation;
  if(!available){relation='unavailable';summary.unavailable++;}
  else if(!accepted){relation='uncertain';summary.uncertain++;}
  else if(reading.status==='blank'){relation='blank-writing';summary.blankWriting++;}
  else {
   summary.complete++;
   if(i.review||!['single','blank'].includes(i.status)){relation='bubble-review';summary.bubbleReview++;}
   else if(i.status==='blank'){relation='written-only';summary.writtenOnly++;}
   else if(i.rawText===candidate){relation='agree';summary.agree++;}
   else {relation='disagree';summary.disagree++;}
  }
  const poseSlots=Array.from({length:4},(_,j)=>{
   const p=Array.from({length:3},(_,k)=>cleanHandPose(source?.poses?.[j]?.[k]));
   const [a,b]=p;let reason;
   if(slots[j]?.symbol!=null)reason='strictSlots';
   else if(!a||!b)reason='noPose';
   else if(a.label!==b.label)reason='poseDisagreement';
   else if(a.label==='other')reason='bothOther';
   else if(a.confidence<strictThreshold(a.label)||b.confidence<strictThreshold(b.label))reason='belowThreshold';
   else if(a.label!=='blank'&&!t?.slots[j]?.includes(a.label))reason='invalidSlot';
   else reason='otherAbstention';
   summary.slots++;summary[reason]++;
   const tiny=Array.from({length:4},(_,k)=>cleanTinyHand(source?.tinySlots?.[j]?.[k]));
   for(const r of tiny){summary.tinySlots++;if(r)summary.tinyAvailable++;if(r?.status==='glyph')summary.tinyGlyph++;else if(r?.status==='blank-evidence')summary.tinyBlank++;else summary.tinyUncertain++;}
   return {reason,poses:p,tiny};
  });
  const single=k=>handReading(poseSlots.map((s,j)=>poseSymbol(s.poses[k],t,j,strictThreshold)),t);
  const relaxed=handReading(poseSlots.map((s,j)=>{const a=poseSymbol(s.poses[0],t,j,relaxedThreshold),b=poseSymbol(s.poses[1],t,j,relaxedThreshold);return a!==null&&a===b?a:null;}),t);
  const variants=Object.fromEntries(handPoseNames.map((n,k)=>[n,k<3?single(k):relaxed]));
  ['poseAComplete','poseBComplete','globalComplete','relaxedComplete'].forEach((n,k)=>summary[n]+=Number(variants[handPoseNames[k]].status==='single'));
  const tinyRead=k=>handReading(poseSlots.map((s,j)=>tinyHandSymbol(s.tiny[k],t,j)),t);
  const tinyConsensus=handReading(poseSlots.map((s,j)=>{const a=tinyHandSymbol(s.tiny[2],t,j),b=tinyHandSymbol(s.tiny[3],t,j);return a!==null&&a===b?a:null;}),t);
  const tinyVariants=Object.fromEntries(tinyHandNames.map((n,k)=>[n,k<4?tinyRead(k):tinyConsensus]));
  ['tinyRawAComplete','tinyRawBComplete','tinyEnhancedAComplete','tinyEnhancedBComplete','tinyEnhancedConsensusComplete'].forEach((n,k)=>summary[n]+=Number(tinyVariants[tinyHandNames[k]].status==='single'));
  Object.assign(variants,tinyVariants);
  const spatial=poseSlots.map((s,j)=>source?.spatialBlank?.[j]?.length===2&&source.spatialBlank[j].every(v=>v===true));
  const combined=poseSlots.map((s,j)=>{
   const a=poseSymbol(s.poses[0],t,j,relaxedThreshold),b=poseSymbol(s.poses[1],t,j,relaxedThreshold),older=a!==null&&a===b?a:null;
   const tiny=s.tiny.map(p=>tinyHandSymbol(p,t,j)),two=fuseHandSlot(older,tiny,2),one=fuseHandSlot(older,tiny,1),spatialRead=fuseHandSlot(older,spatial[j]?[...tiny,' ',' ']:tiny,2);
   summary.fusionTwoSlots+=Number(two.symbol!==null);summary.fusionOneSlots+=Number(one.symbol!==null);summary.fusionSpatialSlots+=Number(spatialRead.symbol!==null);summary.fusionConflicts+=Number(two.conflict);summary.spatialBlankSlots+=Number(spatial[j]);
   s.fusion={two,one,spatial:spatialRead,spatialBlank:spatial[j]};
   return s.fusion;
  });
  const rowEvidence=Array.from({length:2},(_,k)=>{const v=source?.tinyRows?.[k];return {sequence:typeof v?.sequence==='string'&&/^[0-9.]{1,4}$/.test(v.sequence)?v.sequence:null,confidence:validProbability(v?.confidence)?v.confidence:null};});
  const more={handFusionTwo:handReading(combined.map(s=>s.two.symbol),t),handFusionOne:handReading(combined.map(s=>s.one.symbol),t),handFusionSpatial:handReading(combined.map(s=>s.spatial.symbol),t),tinyHandRowA:rowCandidate(rowEvidence[0],spatial,t),tinyHandRowB:rowCandidate(rowEvidence[1],spatial,t)};
  ['fusionTwoComplete','fusionOneComplete','fusionSpatialComplete','tinyRowAComplete','tinyRowBComplete'].forEach((n,k)=>summary[n]+=Number(Object.values(more)[k].status==='single'));
  Object.assign(variants,more);
  const rect=poseSlots.map((s,j)=>{
   const r=rectangleEvidence(source?.rectangle?.[j]),isBlank=a=>r.every(p=>p[a]?.qualified&&p[a].blank);
   const b=[isBlank(0),isBlank(1)];for(let a=0;a<2;a++){
    const suffix=a===0?'80':'90';summary['rect'+suffix+'Qualified']+=Number(r.every(p=>p[a]?.qualified));summary['rect'+suffix+'Blank']+=Number(b[a]);
   }
   s.rectangle=r;
   const weighted=Array.from({length:2},(_,k)=>cleanWeightedRectangle(source?.weightedRectangle?.[j]?.[k]));
   s.weightedRectangle=weighted;
   const qualified=weighted.every(p=>p?.qualified),wblank=b[0]&&qualified&&weighted.every(p=>p.blank);
   summary.weightedQualified+=Number(qualified);summary.weightedBlank+=Number(wblank);summary.weightedCentralRejected+=Number(qualified&&weighted.some(p=>!p.centralClear));summary.weightedEdgeRejected+=Number(qualified&&weighted.some(p=>!p.edgeClear));summary.weightedPrintSupported+=Number(weighted.some(p=>p?.printSupported));
   const central=Array.from({length:2},(_,k)=>cleanCentralRectangle(source?.centralRectangle?.[j]?.[k]));
   const decision=centralBlankDecision(central,s.poses,s.tiny,t?.slots[j]?.includes('.')===true);
   s.centralRectangle={poses:central,...decision};
   summary.centralQualified+=Number(central.every(p=>p?.qualified));summary.centralPreliminary+=Number(decision.preliminary);summary.centralBlank+=Number(decision.blank);summary.centralStrokeVeto+=Number(decision.reason==='peripheral-or-stroke');summary.centralOcrVeto+=Number(decision.reason==='ocr-contradiction');summary.centralDecimalVeto+=Number(decision.reason==='decimal-unconfirmed');summary.centralPrintMatched+=Number(central.some(p=>p?.matchedPrint>0));
   const residual=Array.from({length:2},(_,k)=>cleanResidualBlank(source?.residualRectangle?.[j]?.[k]));
   const rd=residualBlankDecision(residual,s.poses,s.tiny);s.residualRectangle={poses:residual,...rd};
   summary.residualQualified+=Number(residual.every(p=>p?.qualified));summary.residualPreliminary+=Number(residual.every(p=>p?.preliminary));summary.residualBlank+=Number(rd.blank);summary.residualInkVeto+=Number(rd.reason==='ink');summary.residualOcrVeto+=Number(rd.reason==='ocr');summary.residualReferenceNoise+=Number(residual.some(p=>p?.referenceNoise>0));summary.residualCompactDark+=Number(residual.some(p=>p?.compactDark>0));summary.residualCoreStroke+=Number(residual.some(p=>p?.coreStroke>0));
   const fitted=Array.from({length:2},(_,k)=>cleanFittedRectangle(source?.fittedRectangle?.[j]?.[k]));
   const fd=residualBlankDecision(fitted.map(p=>p?.ink),s.poses,s.tiny);s.fittedRectangle={poses:fitted,...fd};
   const fitOK=fitted.every(p=>p?.qualified);
   summary.fittedQualified+=Number(fitOK);summary.fittedGeometryVeto+=Number(!fitOK);summary.fittedBlank+=Number(fd.blank);summary.fittedInkVeto+=Number(fitOK&&fd.reason==='ink');summary.fittedOcrVeto+=Number(fd.reason==='ocr');
   const halo=[0,1].map(k=>cleanHalo(source?.haloRectangle?.[j]?.[k])),hc=[0,1].map(k=>cleanHandPose(source?.haloCnn?.[j]?.[k])),ht=[0,1].map(k=>cleanTinyHand(source?.haloTiny?.[j]?.[k]));
   const hd=residualBlankDecision(halo.map(p=>p?.ink),[...s.poses,...hc],[...s.tiny,...ht]);s.haloRectangle={poses:halo,cnn:hc,tiny:ht,...hd};
   summary.haloQualified+=Number(halo.every(p=>p?.ink?.qualified));summary.haloBlank+=Number(hd.blank);summary.haloRemoved+=Number(halo.some(p=>p?.removed>0.00001));
   const threshold=p=>p==='blank'?.95:p==='.'?.9219172932330828:.85;
   const cv=hc.map(p=>poseSymbol(p,t,j,threshold)),tv=ht.map(p=>tinyHandSymbol(p,t,j));
   const cs=cv[0]!==null&&cv[0]===cv[1]?cv[0]:null,ts=tv[0]!==null&&tv[0]===tv[1]?tv[0]:null;
   const ho=fuseHandSlot(cs,tv,2);
   const old=s.fusion.two,one=s.fusion.one;
   const add=(base,blank)=>!blank?base:base.conflict||base.symbol!==null&&base.symbol!==' '?{symbol:null,conflict:true}:{symbol:' ',conflict:false};
   return {r80:add(old,b[0]&&b[1]),r90:add(old,b[1]),one:add(one,b[0]&&b[1]),blank:b[0]&&b[1],weighted:add(old,wblank),weightedOne:add(one,wblank),weightedBlank:wblank,central:add(old,decision.blank),centralOne:add(one,decision.blank),centralBlank:decision.blank,residual:add(old,rd.blank),residualOne:add(one,rd.blank),residualBlank:rd.blank,fitted:add(old,fd.blank),fittedOne:add(one,fd.blank),fittedBlank:fd.blank,halo:add(old,hd.blank),haloOne:add(one,hd.blank),haloBlank:hd.blank,haloCnn:cs,haloTiny:ts,haloOcr:add(ho,hd.blank)};
  });
  const rows=[more.tinyHandRowA,more.tinyHandRowB];
  const rectRows=rowEvidence.map(r=>rowCandidate(r,spatial.map((v,j)=>v||rect[j].blank),t));
  const extra={handRect80:handReading(rect.map(s=>s.r80.symbol),t),handRect90:handReading(rect.map(s=>s.r90.symbol),t),
    handRowFusionTwo:combineHandRows(combined.map(s=>s.two),rows,2,t),
    handRowFusionOne:combineHandRows(combined.map(s=>s.one),rows,1,t),
    handRowRectFusion:combineHandRows(rect.map(s=>s.one),rectRows,2,t)};
  const strictRow=combineHandRows(combined.map(s=>s.two),rows,2,t);
  const recovery=rows.every(r=>r.status==='single'&&!r.review&&r.rawText===strictRow.rawText)?multimodalWeak(i,t,strictRow,combined.map(s=>s.two)):null;
  // The multimodal policy retains the current decision unless the
  // narrowly qualified weak-mark recovery is supported.
  extra.handMultimodalWeak=recovery??i.nrStudentAudit?.v27Integrated??{status:i.status,rawText:i.rawText,review:i.review};
  summary.multimodalCandidates+=Number(!!recovery);
  ['rect80Complete','rect90Complete','rowFusionTwoComplete','rowFusionOneComplete','rowRectFusionComplete'].forEach((n,k)=>summary[n]+=Number(Object.values(extra)[k].status==='single'));
  Object.assign(variants,extra);
  const weightedRows=rowEvidence.map(r=>rowCandidate(r,spatial.map((v,j)=>v||rect[j].weightedBlank),t));
  variants.handRectWeighted=handReading(rect.map(s=>s.weighted.symbol),t);
  variants.handRowWeightedFusion=combineHandRows(rect.map(s=>s.weightedOne),weightedRows,2,t);
  summary.weightedComplete+=Number(variants.handRectWeighted.status==='single');summary.weightedRowComplete+=Number(variants.handRowWeightedFusion.status==='single');
  const centralRows=rowEvidence.map(r=>rowCandidate(r,spatial.map((v,j)=>v||rect[j].centralBlank),t));
  variants.handRectCentral=handReading(rect.map(s=>s.central.symbol),t);
  variants.handRowCentralFusion=combineHandRows(rect.map(s=>s.centralOne),centralRows,2,t);
  summary.centralComplete+=Number(variants.handRectCentral.status==='single');summary.centralRowComplete+=Number(variants.handRowCentralFusion.status==='single');
  const physical=spatial.map((v,j)=>v||rect[j].residualBlank);
  const trailingRows=rowEvidence.map(r=>trailingRowCandidate(r,physical,t));
  variants.handRectResidual=handReading(rect.map(s=>s.residual.symbol),t);
  variants.handRowTrailingFusion=combineHandRows(rect.map(s=>s.residualOne),trailingRows,2,t);
  summary.residualComplete+=Number(variants.handRectResidual.status==='single');summary.trailingRowComplete+=Number(variants.handRowTrailingFusion.status==='single');
  const fitRows=rowEvidence.map(r=>trailingRowCandidate(r,spatial.map((v,j)=>v||rect[j].fittedBlank),t));
  variants.handRectFitted=handReading(rect.map(s=>s.fitted.symbol),t);
  variants.handRowFittedFusion=combineHandRows(rect.map(s=>s.fittedOne),fitRows,2,t);
  summary.fittedComplete+=Number(variants.handRectFitted.status==='single');summary.fittedRowComplete+=Number(variants.handRowFittedFusion.status==='single');
  const haloRows=rowEvidence.map(r=>trailingRowCandidate(r,spatial.map((v,j)=>v||rect[j].haloBlank),t));
  variants.handRectHalo=handReading(rect.map(s=>s.halo.symbol),t);
  variants.handRowHaloFusion=combineHandRows(rect.map(s=>s.haloOne),haloRows,2,t);
  variants.handHaloCnn=handReading(rect.map(s=>s.haloCnn),t);variants.handHaloTiny=handReading(rect.map(s=>s.haloTiny),t);variants.handHaloOcrFusion=handReading(rect.map(s=>s.haloOcr.symbol),t);
  for(const [k,name] of [['haloComplete','handRectHalo'],['haloRowComplete','handRowHaloFusion'],['haloCnnComplete','handHaloCnn'],['haloTinyComplete','handHaloTiny'],['haloOcrComplete','handHaloOcrFusion']])summary[k]+=Number(variants[name].status==='single');
  // Preserve the original rectangular reader. In a separate shadow, combine affirmative blank evidence from qualified geometries; never infer a blank from sequence length alone.
  const complementary=spatial.map((v,j)=>v||rect[j].blank||rect[j].centralBlank||rect[j].residualBlank||rect[j].fittedBlank||rect[j].haloBlank);
  const complementSlots=combined.map((s,j)=>complementary[j]?(s.two.conflict||s.two.symbol!==null&&s.two.symbol!==' '?{symbol:null,conflict:true}:{symbol:' ',conflict:false}):s.two);
  const complementRows=rowEvidence.map(r=>rowCandidate(r,complementary,t));
  variants.handRowComplement=combineHandRows(complementSlots,complementRows,2,t);
  // Preserve all existing decisions. Test only recovery of abstained slots,
  // requiring agreement of two centered crops and no competing accepted label.
  const centerSlots=poseSlots.map((s,j)=>{
   const centered=[0,1].map(k=>cleanTinyHand(source?.centeredTiny?.[j]?.[k]));s.centeredTiny=centered;
   const [a,b]=centered.map(p=>tinyHandSymbol(p,t,j)),base=rect[j].one;
   if(base.conflict||base.symbol!==null||a===null||a===' '||a==='.'||a!==b)return base;
   const contrary=[...s.tiny.map(p=>tinyHandSymbol(p,t,j)),...s.poses.map(p=>poseSymbol(p,t,j,strictThreshold))].some(v=>v!==null&&v!==a);
   return contrary?{symbol:null,conflict:true}:{symbol:a,conflict:false};
  });
  variants.handCenteredRecovery=variants.handRowRectFusion.status==='single'&&!variants.handRowRectFusion.review?variants.handRowRectFusion:combineHandRows(centerSlots,rectRows,2,t);
  variants.handBoundaryFusion=boundaryHandReading(t,source,poseSlots);
  Object.assign(variants,stripTranscriptions(source,t,poseSlots));
  const multi=multiApertureEvidence(source,t,poseSlots);variants.handMultiApertureAgreement=multi.agreement;variants.handMultiApertureGeometry=geometryHandCorroboration(i,t,multi)??handReading([],t);
  variants.handV47TransferCorroborated=v46EdgeCorroboration(i,t,multi,47)??handReading([],t);
  variants.handV46EdgeCorroborated=v46EdgeCorroboration(i,t,multi)??handReading([],t);variants.handV46BubbleCorroborated=v46BubbleCorroboration(i,t,multi,poseSlots);
  // Row evidence is compact, bounded, and local only.
  poseSlots[0].rowEvidence=rowEvidence;
  return {...i,handwritingShadow:{...reading,relation,slots,poseSlots,variants},nrStudentAudit:{...i.nrStudentAudit,handwritingShadow:reading,...variants}};
 });
 return {observation:{...observation,items},summary};
}
