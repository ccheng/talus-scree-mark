// Controlled integration preview. No key or external reference may enter
// this decision. Existing readers, geometry and teacher key are unchanged.
import {normalizeAnswer} from './grading.js';
import {captureReading} from './scanner-bubble-audit.js';
const finite=Number.isFinite;
const decisive=r=>!!r&&r.review===false&&['single','blank'].includes(r.status)&&typeof r.rawText==='string'&&r.rawText.length===4;
const agree=(a,b)=>decisive(a)&&decisive(b)&&a.rawText===b.rawText&&a.status===b.status;
const projection=r=>({status:r.status,rawText:r.rawText??null,review:r.review});
export const integrationReasons=['adaptive-spatial','legacy-agreement','legacy-fallback','unsupported-geometry','invalid-format','multiple-marks','reader-disagreement','insufficient-corroboration','unavailable'];
function fullEvidence(e,t,r){
 if(!e||e.groups?.length!==4||!decisive(r)||e.response!==r.rawText||e.status!==r.status)return false;
 return t.slots.every((symbols,j)=>{
  const g=e.groups[j],wanted=r.rawText[j],choices=g?.choices;
  if(!Array.isArray(choices)||choices.length!==symbols.length||new Set(choices.map(c=>c.symbol)).size!==symbols.length||symbols.some(s=>!choices.some(c=>c.symbol===s&&finite(c.signal))))return false;
  if(wanted===' ')return g.status==='blank';
  const ranked=choices.slice().sort((a,b)=>b.signal-a.signal);
  return g.status==='single'&&ranked[0]?.symbol===wanted;
 });
}
function checkFormat(t,r){
 if(!decisive(r))return false;
 const n=normalizeAnswer(t,r.rawText);
 return r.status==='blank'?n.status==='blank':n.status==='valid';
}
export function integrateNrItem(i,t){
 const a=i.nrStudentAudit?.v24Adaptive18,s=i.nrStudentAudit?.v25LocalCandidate;
 const ae=i.bubbleAudit?.find(e=>e.engine==='v24-adaptive-.18'),se=i.bubbleAudit?.find(e=>e.engine==='v25-local-candidate');
 const validA=checkFormat(t,a)&&fullEvidence(ae,t,a),validS=checkFormat(t,s)&&fullEvidence(se,t,s),validOld=checkFormat(t,i);
 const fail=(reason,status='ambiguous')=>({reading:{status,rawText:null,review:true},reason,source:null});
 const accept=(r,reason,source)=>({reading:projection(r),reason,source});
 // Registration must have passed upstream. Choice-level observability
 // remains a geometry veto; differing recognition across two poses is not
 // itself a geometry failure when both new photometric readers corroborate.
 if(i.recognitionTrace?.unobservable===true)return fail('unsupported-geometry','unreadable');
 const multiple=(r,e)=>r?.status==='multiple'||e?.groups?.some(g=>g.status==='multiple');
 if(multiple(a,ae)||multiple(s,se))return fail('multiple-marks','multiple');
 if(decisive(a)&&!validA||decisive(s)&&!validS)return fail('invalid-format');
 if(validA&&validS&&!agree(a,s)||validOld&&(validA&&!agree(i,a)||validS&&!agree(i,s)))return fail('reader-disagreement');
 if(validA&&validS){
  // Do not use inferred geometry as evidence of a new accepted response.
  const observable=i.slots?.length===4&&i.slots.every((g,j)=>g.choices?.length===t.slots[j].length&&t.slots[j].every(sym=>g.choices.some(c=>c.symbol===sym&&c.evidence?.choiceObservable===true)));
  if(observable)return accept(a,'adaptive-spatial',ae);
  return validOld&&agree(i,a)?accept(i,'legacy-agreement',null):fail('unsupported-geometry','unreadable');
 }
 // A missing new reader is not a veto on an already-qualified legacy
 // response. Actual ambiguity is different: keep it in review.
 const unavailable=r=>!r||r.status==='unreadable'||r.status==='unavailable';
 if(validOld&&(validA||unavailable(a))&&(validS||unavailable(s)))return accept(i,validA||validS?'legacy-agreement':'legacy-fallback',null);
 if(unavailable(a)&&unavailable(s)&&!validOld)return fail('unavailable',i.status==='multiple'?'multiple':'unreadable');
 return fail('insufficient-corroboration',i.status==='multiple'?'multiple':'ambiguous');
}
export function attachV26Integrated(observation,template,{enabled=true}={}){
 const byId=new Map(template.items.map(i=>[i.id,i])),summary={items:0,accepted:0,review:0,recovered:0,returnedToReview:0,legacyDecisive:0,legacyReview:0,reasons:{}};
 const items=observation.items.map(i=>{
  const t=byId.get(i.id);if(i.kind!=='nr'||t?.kind!=='nr')return i;
  const v=integrateNrItem(i,t),r=v.reading,old=projection(i);
  summary.items++;summary.accepted+=Number(!r.review);summary.review+=Number(r.review);summary.recovered+=Number(i.review&&!r.review);summary.returnedToReview+=Number(!i.review&&r.review);summary.legacyDecisive+=Number(!i.review);summary.legacyReview+=Number(i.review);
  summary.reasons[v.reason]=(summary.reasons[v.reason]??0)+1;
  const legacyEvidence=!r.review&&v.reason.startsWith('legacy-')?i.bubbleAudit?.find(e=>e.selected&&e.status===r.status&&e.response===r.rawText):null;
  const evidence=v.source??legacyEvidence;
  const e=evidence?{...evidence,engine:'v26-integrated',selected:enabled,shadow:!enabled}:captureReading('v26-integrated',r,i.slots??[],enabled);
  // Preserve the frozen legacy decision and all original audit rows. The
  // actual selected result is separately identified, not a renamed control.
  const integrated={...i,...(enabled?{...r,reasons:r.review?[v.reason]:[],confidence:null}:{}),
   v26Integration:{enabled,reason:v.reason,legacy:old,accepted:!r.review,recovered:i.review&&!r.review},
   nrStudentAudit:{...i.nrStudentAudit,v26Integrated:r},
   bubbleAudit:[...(i.bubbleAudit??[]),{...e,shadow:!enabled}]};
  if(enabled&&!r.review&&i.slots?.length===4)integrated.slots=i.slots.map((g,j)=>({...g,symbol:r.rawText[j]===' '?null:r.rawText[j],status:r.rawText[j]===' '?'blank':'single',review:false,reasons:[]}));
  return integrated;
 });
 return {observation:{...observation,items},summary};
}
