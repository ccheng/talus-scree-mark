// New blind key controls: use confirmed-negative *machine* mask witnesses
// from other physical slots, not teacher labels or the target slot.
import {pythonDocumentedChoose} from './marks-d9jk2.js';
import {calibratePythonKey} from './scanner-python-method-v24.js';
import {candidateSlot} from './scanner-convergence-v25.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
import {lowerTailNoise} from './scanner-variance-v24.js';
const finite=Number.isFinite,key=(id,j,s)=>JSON.stringify([id,j,s]),group=s=>JSON.stringify([s.itemId,s.slot]);
const median=a=>{const b=a.filter(finite).sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length?b.length%2?b[j]:(b[j-1]+b[j])/2:null;};
export const v26KeyNames=['crossSlotFixed','crossSlotLocal','negativeCorroboration'];
export function crossSlotBaseline(target,sites,mode){
 const peers=[...new Map(sites.filter(s=>s.kind==='nr'&&s.symbol===target.symbol&&group(s)!==group(target)&&s.negative===true&&finite(s.features?.[mode]?.mean)).map(s=>[group(s),s])).values()];
 const vals=peers.map(s=>s.features[mode].mean),m=median(vals);
 const stable=vals.filter(v=>Math.abs(v-m)<=.075);
 if(stable.length<2||stable.length<.67*vals.length||Math.max(...stable)-Math.min(...stable)>.12)return null;
 return median(stable);
}
export function crossSlotResiduals(sites,mode){
 const rows=sites.filter(s=>s.kind==='nr').map(s=>{const base=crossSlotBaseline(s,sites,mode),f=s.features?.[mode];return {...s,f,residual:finite(base)&&finite(f?.mean)?f.mean-base:null};});
 const grouped=new Map();
 for(const s of rows){const k=group(s),a=grouped.get(k)??[];a.push(s);grouped.set(k,a);}
 for(const a of grouped.values()){
  const m=median(a.map(s=>s.residual));
  for(const s of a)if(finite(s.residual)&&finite(m))s.residual-=m;
 }
 return rows;
}
const slotState=(i,j,s)=>i?.nrAudit?.recoveredMask?.slots?.[j]?.choices?.find(c=>c.symbol===s)?.state??'unknown';
function corroborateMask(item,grid,fixed,local){
 const slots=grid.map((symbols,j)=>{
  const a=fixed.slots?.[j],b=local.slots?.[j];
  const choices=symbols.map(symbol=>{
   const prior=slotState(item,j,symbol),x=a?.choices?.find(c=>c.symbol===symbol),y=b?.choices?.find(c=>c.symbol===symbol);
   // Fill decisions are preserved; only unknown negatives can be
   // corroborated. Both disk readings must be finite and weak.
   const negative=x?.state==='unfilled'&&y?.state==='unfilled'&&finite(x.signal)&&finite(y.signal)&&x.signal<.12&&y.signal<.12;
   return {symbol,state:prior==='unknown'&&negative?'unfilled':prior,signal:finite(x?.signal)&&finite(y?.signal)?Math.max(x.signal,y.signal):null};
  });
  const filled=choices.filter(c=>c.state==='filled'),unknown=choices.some(c=>!['filled','unfilled'].includes(c.state));
  const contrary=choices.some(c=>{const x=a?.choices?.find(x=>x.symbol===c.symbol),y=b?.choices?.find(x=>x.symbol===c.symbol);return c.state==='unfilled'&&(x?.state==='filled'||y?.state==='filled')||c.state==='filled'&&x?.state==='unfilled'&&y?.state==='unfilled';});
  const status=filled.length>1?'multiple':unknown||contrary?'ambiguous':filled.length===1?'single':'blank';
  return {choices,status,review:!['single','blank'].includes(status),symbol:status==='single'?filled[0].symbol:null};
 });
 return slots.length===4?interpretGlyphSlots(slots,{numeric:true}):{status:'unreadable',rawText:null,review:true,slots};
}
export function blindV26Key(sites,items){
 const map=new Map(items.map(i=>[i.id,i])),rows=sites.map(s=>({...s,negative:s.kind==='nr'&&slotState(map.get(s.itemId),s.slot,s.symbol)==='unfilled'}));
 const mcAnswers=Object.fromEntries(items.filter(i=>i.kind==='mc'&&i.status==='single'&&!i.review&&/^[A-Z]$/.test(i.rawText??'')).map(i=>[i.id,i.rawText]));
 const byMode={};
 for(const mode of ['fixed','local']){
  const c=calibratePythonKey(sites,mcAnswers,mode),res=crossSlotResiduals(rows,mode);
  byMode[mode]={lookup:new Map(res.map(s=>[s.key,s])),noise:lowerTailNoise(res.map(s=>s.residual)),S:c.ks};
 }
 return items.filter(i=>i.kind==='nr').map(i=>{
  const grid=i.nrAudit?.grid??[],readings={};
  for(const [name,mode] of [['crossSlotFixed','fixed'],['crossSlotLocal','local']]){
   const {lookup,noise,S}=byMode[mode],slots=grid.map((g,j)=>{
    const ss=g.map(symbol=>lookup.get(key(i.id,j,symbol))),ds=ss.map(s=>s?.residual),fs=ss.map(s=>s?.f);
    const d=finite(noise)&&finite(S)?pythonDocumentedChoose(fs,ds,noise,S):[];
    return candidateSlot(g.map((symbol,k)=>({symbol,signal:ds[k],state:d[k]?.state??'unknown'})));
   });
   readings[name]=slots.length===4?interpretGlyphSlots(slots,{numeric:true}):{status:'unreadable',rawText:null,review:true,slots};
  }
  readings.negativeCorroboration=corroborateMask(i,grid,readings.crossSlotFixed,readings.crossSlotLocal);
  return {id:i.id,readings};
 });
}
export function auditV26Key(proposals,answers){
 const out=Object.fromEntries(v26KeyNames.map(n=>[n,{items:0,exact:0,incorrect:0,review:0,sites:0,calibrated:0,tp:0,tn:0,fp:0,fn:0,unknown:0}]));
 for(const p of proposals){const raw=answers[p.id],truth=typeof raw==='string'?raw.trim().padEnd(4,' '):null;if(!truth||truth.length!==4)continue;
  for(const n of v26KeyNames){const r=p.readings[n],a=out[n];a.items++;if(r.review)a.review++;else if(r.rawText===truth)a.exact++;else a.incorrect++;
   for(const [j,g] of (r.slots??[]).entries())for(const c of g.choices??[]){a.sites++;a.calibrated+=Number(finite(c.signal));const pos=truth[j]===c.symbol;
    a[c.state==='filled'?(pos?'tp':'fp'):c.state==='unfilled'?(pos?'fn':'tn'):'unknown']++;
   }
  }
 }
 return out;
}
