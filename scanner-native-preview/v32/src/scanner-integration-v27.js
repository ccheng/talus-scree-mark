// v27: corroborated threshold abstention is not a competing mark.
// v26 remains a frozen comparator. No teacher reference or answer key
// participates in this policy.
import {integrateNrItem} from './scanner-integration-v26.js';
import {normalizeAnswer} from './grading.js';
import {captureReading} from './scanner-bubble-audit.js';
const finite=Number.isFinite;
const valid=(r,t)=>r?.review===false&&typeof r.rawText==='string'&&r.rawText.length===4&&((r.status==='single'&&normalizeAnswer(t,r.rawText).status==='valid')||(r.status==='blank'&&normalizeAnswer(t,r.rawText).status==='blank'));
const equal=(a,b)=>a?.rawText===b?.rawText&&a?.status===b?.status;
const ordered=(g,symbols)=>Array.isArray(g?.choices)&&g.choices.length===symbols.length&&new Set(g.choices.map(c=>c.symbol)).size===symbols.length&&symbols.every(s=>g.choices.some(c=>c.symbol===s&&finite(c.signal)))?g.choices.slice().sort((a,b)=>b.signal-a.signal):null;
export function thresholdCorroboration(audit,candidate,t,answer){
 if(!audit||!candidate||audit.groups?.length!==4||candidate.groups?.length!==4)return null;
 let weak=0;
 for(let j=0;j<4;j++){
  const g=audit.groups[j],c=candidate.groups[j],rows=ordered(g,t.slots[j]),cr=ordered(c,t.slots[j]),want=answer[j];
  if(!rows||!cr||rows.some(r=>!['filled','uncertain','unfilled'].includes(r.state)))return null;
  if(rows.some(r=>cr.find(v=>v.symbol===r.symbol)?.state!==r.state||cr.find(v=>v.symbol===r.symbol)?.signal!==r.signal))return null;
  if(want===' '){if(c.status!=='blank'||rows.some(r=>r.state!=='unfilled'||r.signal>=.12))return null;continue;}
  const h=rows[0],rivals=rows.slice(1),runner=Math.max(0,rivals[0]?.signal??0);
  if(h.symbol!==want||rivals.some(r=>r.state!=='unfilled')||runner>=.10||h.signal-runner<.10)return null;
  if(c.status==='single'&&h.state==='filled')continue;
  if(c.status!=='ambiguous'||h.state!=='uncertain'||g.status!=='ambiguous')return null;
  const f=h.pythonDisk;
  if(!f||![f.coverage,f.quadrant,f.connected,f.median,f.sd,f.noise,f.S,f.T,f.d3].every(finite)||f.d3!==h.signal||f.noise<0||f.S<0||Math.abs(f.T-Math.max(.20,5*f.noise,.22*f.S))>1e-8)return null;
  const spatial=(f.coverage>=.10||f.quadrant>=.12)&&(f.connected>=.04||f.median>=.15)&&f.sd<=.48;
  if(!spatial||h.signal<Math.max(.15,3*f.noise)||h.signal>=f.T)return null;
  weak++;
 }
 return {weak};
}
export function integrateV27NrItem(i,t){
 const base=integrateNrItem(i,t);
 if(base.reason!=='insufficient-corroboration')return base;
 const a=i.nrStudentAudit?.v24Adaptive18,ae=i.bubbleAudit?.find(e=>e.engine==='v24-adaptive-.18');
 if(!valid(i,t)||!valid(a,t)||!equal(i,a)||i.recognitionTrace?.unobservable===true||i.slots?.length!==4||!i.slots.every((g,j)=>g.choices?.length===t.slots[j].length&&t.slots[j].every(sym=>g.choices.some(c=>c.symbol===sym&&c.evidence?.choiceObservable===true))))return base;
 if(ae?.status!==a.status||ae.response!==a.rawText||ae.groups?.length!==4)return base;
 for(let j=0;j<4;j++){
  const g=ae.groups[j],rank=ordered(g,t.slots[j]),want=a.rawText[j];
  if(!rank||(want===' '?g.status!=='blank':g.status!=='single'||rank[0]?.symbol!==want))return base;
 }
 let weak=0;
 for(const [mode,k] of [['fixed','v25FixedCandidate'],['local','v25LocalCandidate']]){
  const candidate=i.nrStudentAudit?.[k];
  if(!candidate||!['single','blank','ambiguous'].includes(candidate.status)||valid(candidate,t)&&!equal(candidate,a))return base;
  const q=thresholdCorroboration(i.bubbleAudit?.find(e=>e.engine==='v24-python-'+mode+'-key'),i.bubbleAudit?.find(e=>e.engine==='v25-'+mode+'-candidate'),t,a.rawText);
  if(!q)return base;weak+=q.weak;
 }
 return weak?{reading:{status:a.status,rawText:a.rawText,review:false},reason:'threshold-abstention',source:ae}:base;
}
export function attachV27Integrated(observation,template,{enabled=true}={}){
 const byId=new Map(template.items.map(i=>[i.id,i])),summary={items:0,accepted:0,review:0,recovered:0,returnedToReview:0,v26Recovered:0,v26ReturnedToReview:0,reasons:{}};
 const items=observation.items.map(i=>{
  const t=byId.get(i.id);if(i.kind!=='nr'||t?.kind!=='nr')return i;
  const v=integrateV27NrItem(i,t),r=v.reading,old={status:i.status,rawText:i.rawText??null,review:i.review},prior=i.nrStudentAudit?.v26Integrated;
  summary.items++;summary.accepted+=Number(!r.review);summary.review+=Number(r.review);summary.recovered+=Number(i.review&&!r.review);summary.returnedToReview+=Number(!i.review&&r.review);summary.v26Recovered+=Number(prior?.review===true&&!r.review);summary.v26ReturnedToReview+=Number(prior?.review===false&&r.review);summary.reasons[v.reason]=(summary.reasons[v.reason]??0)+1;
  const source=v.source??(!r.review?i.bubbleAudit?.find(e=>e.selected&&e.status===r.status&&e.response===r.rawText):null);
  const audit=source?{...source,engine:'v27-integrated',selected:enabled,shadow:!enabled}:captureReading('v27-integrated',r,i.slots??[],enabled);
  const item={...i,...(enabled?{...r,reasons:r.review?[v.reason]:[],confidence:null}:{}),v27Integration:{enabled,reason:v.reason,legacy:old,accepted:!r.review,recovered:i.review&&!r.review},nrStudentAudit:{...i.nrStudentAudit,v27Integrated:r},bubbleAudit:[...(i.bubbleAudit??[]),{...audit,shadow:!enabled}]};
  if(enabled&&!r.review&&i.slots?.length===4)item.slots=i.slots.map((g,j)=>({...g,symbol:r.rawText[j]===' '?null:r.rawText[j],status:r.rawText[j]===' '?'blank':'single',review:false,reasons:[]}));
  return item;
 });
 return {observation:{...observation,items},summary};
}
