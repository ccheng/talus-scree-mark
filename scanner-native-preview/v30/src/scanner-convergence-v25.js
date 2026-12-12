// v25 qualification: candidate selection is distinct from review policy.
// Every output is shadow-only. No reference labels enter student readers.
import {captureReading} from './scanner-bubble-audit.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
import {pythonPageResiduals,calibratePythonKey} from './scanner-python-method-v24.js';
import {pythonDocumentedChoose} from './marks-d9jk2.js';
const finite=Number.isFinite,key=(id,j,s)=>JSON.stringify([id,j,s]);
const median=a=>{const b=a.filter(finite).sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length?b.length%2?b[j]:(b[j-1]+b[j])/2:null;};
const candidates=[
 ['v25FixedCandidate','v25-fixed-candidate','v24-python-fixed-key'],
 ['v25LocalCandidate','v25-local-candidate','v24-python-local-key'],
 ['v25PeerCandidate','v25-peer-candidate','v24-python-local-peer']
];
export const v25ConvergenceNames=Object.freeze([...candidates.map(x=>x[0]),'v25SpatialConsensus']);
export function candidateSlot(choices){
 const bad=status=>({status,symbol:null,review:true,choices});
 if(!choices.length||choices.some(c=>!finite(c.signal)||!['filled','unfilled','uncertain'].includes(c.state)))return bad('unreadable');
 const selected=choices.filter(c=>c.state==='filled');
 if(selected.length>1)return bad('multiple');
 if(!selected.length)return choices.every(c=>c.signal<.12)?{status:'blank',symbol:null,review:false,choices}:bad('ambiguous');
 const h=selected[0],rival=Math.max(0,...choices.filter(c=>c!==h).map(c=>c.signal));
 if(rival>=.12||h.signal-rival<.10)return bad('ambiguous');
 return {status:'single',symbol:h.symbol,review:false,choices};
}
function fromAudit(item,audit){
 const slots=(item.slots??[]).map((g,j)=>{
  const bySymbol=new Map((audit?.groups?.[j]?.choices??[]).map(c=>[c.symbol,c]));
  return candidateSlot(g.choices.map(c=>({...bySymbol.get(c.symbol),symbol:c.symbol})));
 });
 return slots.length===4?interpretGlyphSlots(slots,{numeric:true}):{status:'unreadable',rawText:null,review:true,slots};
}
const valid=r=>!!r&&!r.review&&['single','blank'].includes(r.status)&&typeof r.rawText==='string';
export function qualifyConsensus(adaptive,fixed,local,operational){
 // Never convert a contrary decisive operational reading into a new answer.
 if(!valid(adaptive)||!valid(fixed)||!valid(local)||fixed.rawText!==adaptive.rawText||local.rawText!==adaptive.rawText)return false;
 return !valid(operational)||operational.rawText===adaptive.rawText;
}
export function attachV25Convergence(observation){
 const summary=Object.fromEntries(v25ConvergenceNames.map(n=>[n,{items:0,review:0,slots:0,multipleSlots:0,operationalReview:0,operationalConflict:0}]));
 const items=observation.items.map(item=>{
  if(item.kind!=='nr')return item;
  const readings={},audits=[],result={};
  function add(k,name,r){
   const a=summary[k];a.items++;a.review+=Number(r.review);a.slots+=r.slots?.length??0;a.multipleSlots+=(r.slots??[]).filter(g=>g.status==='multiple').length;
   a.operationalReview+=Number(!r.review&&item.review);a.operationalConflict+=Number(!r.review&&!item.review&&r.rawText!==item.rawText);
   const e=captureReading(name,r,item.slots??[],false);e.shadow=true;audits.push(e);readings[k]={status:r.status,rawText:r.rawText,review:r.review};result[k]=r;
  }
  for(const [k,n,source] of candidates)add(k,n,fromAudit(item,item.bubbleAudit?.find(a=>a.engine===source)));
  const adaptive=item.nrStudentAudit?.v24Adaptive18,reference=item.bubbleAudit?.find(a=>a.engine==='v24-adaptive-.18'),ok=qualifyConsensus(adaptive,result.v25FixedCandidate,result.v25LocalCandidate,item);
  const r=ok?{...adaptive,slots:reference?.groups?.map(g=>({...g,symbol:g.status==='single'?g.choices.slice().sort((a,b)=>(b.signal??-Infinity)-(a.signal??-Infinity))[0]?.symbol:null}))??[]}
   :{status:'ambiguous',rawText:null,review:true,slots:result.v25FixedCandidate.slots.map(g=>({...g,status:g.status==='multiple'?'multiple':'ambiguous',symbol:null,review:true}))};
  add('v25SpatialConsensus','v25-spatial-consensus',r);
  return {...item,nrStudentAudit:{...item.nrStudentAudit,...readings},bubbleAudit:[...(item.bubbleAudit??[]),...audits]};
 });
 return {observation:{...observation,items},summary};
}
// Blind key: provisional MC marks provide shading scale; independently
// classified negative bubbles in OTHER NR responses supply glyph baselines.
// No teacher-confirmed key answers, nor target NR labels, are used.
export const v25KeyReaders=Object.freeze(['blindFixed','blindLocal']);
export function blindKeyProposals(sites,items){
 const mcAnswers=Object.fromEntries(items.filter(i=>i.kind==='mc'&&i.status==='single'&&!i.review&&/^[A-Z]$/.test(i.rawText??'')).map(i=>[i.id,i.rawText]));
 const byId=new Map(items.map(i=>[i.id,i]));
 const negative=s=>byId.get(s.itemId)?.nrAudit?.recoveredMask?.slots?.[s.slot]?.choices?.find(c=>c.symbol===s.symbol)?.state==='unfilled';
 return items.filter(i=>i.kind==='nr').map(i=>{
  const grid=i.nrAudit?.grid??[],readings={};
  for(const [name,mode] of [['blindFixed','fixed'],['blindLocal','local']]){
   const c=calibratePythonKey(sites,mcAnswers,mode),nr=new Map();
   for(const symbol of new Set(grid.flat())){
    const peers=[...new Map(sites.filter(s=>s.kind==='nr'&&s.itemId!==i.id&&s.symbol===symbol&&negative(s)&&finite(s.features?.[mode]?.mean)).map(s=>[s.key,s])).values()];
    const vals=peers.map(s=>s.features[mode].mean),m=median(vals),stable=vals.filter(v=>Math.abs(v-m)<=.10);
    if(stable.length>=2&&stable.length>=.67*vals.length&&Math.max(...stable)-Math.min(...stable)<=.15)nr.set(symbol,median(stable));
   }
   const p=pythonPageResiduals(sites.filter(s=>s.kind==='mc'||s.itemId===i.id),mode,c,nr);
   const slots=grid.map((g,j)=>{
    const rows=g.map(s=>p?.byKey.get(key(i.id,j,s))),ds=rows.map(s=>s?.d3),fs=rows.map(s=>s?.f);
    const states=p?pythonDocumentedChoose(fs,ds,p.noise,p.S):[];
    return candidateSlot(g.map((symbol,k)=>({symbol,signal:ds[k],state:states[k]?.state??'unknown'})));
   });
   readings[name]=slots.length===4?interpretGlyphSlots(slots,{numeric:true}):{status:'unreadable',review:true,rawText:null,slots};
  }
  return {id:i.id,readings};
 });
}
export function auditBlindKey(proposals,confirmed){
 const out=Object.fromEntries(v25KeyReaders.map(n=>[n,{items:0,exact:0,incorrect:0,review:0,sites:0,calibrated:0}]));
 for(const p of proposals){
  const raw=confirmed[p.id],truth=typeof raw==='string'?raw.trim().padEnd(4,' '):null;if(!truth||truth.length!==4)continue;
  for(const n of v25KeyReaders){const r=p.readings[n],a=out[n];a.items++;
   if(!valid(r))a.review++;else if(r.rawText===truth)a.exact++;else a.incorrect++;
   for(const g of r?.slots??[])for(const c of g.choices??[]){a.sites++;a.calibrated+=Number(finite(c.signal));}
  }
 }
 return out;
}
