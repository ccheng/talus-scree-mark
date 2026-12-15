// v21 — hierarchical scalar baseline; v20 readers remain frozen controls.
import {apertureEngines,chooseApertureWitnesses,apertureDelta,decideApertureGroup} from './scanner-aperture-shadow-v20.js';
import {captureReading} from './scanner-bubble-audit.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
const finite=Number.isFinite,groups=i=>i.kind==='mc'?[i]:i.slots??[],key=(id,j,s)=>JSON.stringify([id,j,s]);
const median=a=>{const b=a.slice().sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length?b.length%2?b[j]:(b[j-1]+b[j])/2:null;};
export const hierarchicalEngines=Object.freeze(apertureEngines.map(e=>({...e,baseKey:e.key,key:e.key.replace('aperture','hierarchical'),name:e.name.replace('aperture-','hierarchical-')})));
function compatible(t,w,e,geometry){
 if(t.key===w.key||t.page===w.page||t.kind!==w.kind||t.symbol!==w.symbol||!finite(w.low)||w.low>.105)return false;
 const a=t.measure?.values?.[e.key],b=w.measure?.values?.[e.key],tr=geometry.byKey.get(t.key)?.radius,wr=geometry.byKey.get(w.key)?.radius;
 return !!a&&!!b&&[a.ink,b.ink,a.area,b.area,a.factor,b.factor,tr,wr].every(finite)&&tr>0&&wr/tr>=.85&&wr/tr<=1.18&&Math.abs(a.factor-b.factor)<=.035&&Math.abs(a.area-b.area)<=.07;
}
// Equal weight per physical position, not per student or answer frequency.
// No target page or target position contributes to the fallback cohort.
export function symbolBaseline(target,records,engine,geometry){
 const positions=new Map();
 for(const w of records){
  if(!compatible(target,w,engine,geometry))continue;
  const p=positions.get(w.key)??new Map();p.set(w.page,w);positions.set(w.key,p);
 }
 const candidates=[];
 for(const [k,byPage] of positions){
  const witnesses=[...byPage.values()].sort((a,b)=>a.measure.values[engine.key].ink-b.measure.values[engine.key].ink);
  if(witnesses.length<2)continue;
  const vals=witnesses.map(w=>w.measure.values[engine.key].ink),m=median(vals);
  const stable=witnesses.filter(w=>Math.abs(w.measure.values[engine.key].ink-m)<=.055);
  if(stable.length<2||stable.length<.6*witnesses.length)continue;
  candidates.push({key:k,ink:median(stable.map(w=>w.measure.values[engine.key].ink)),records:stable});
 }
 if(candidates.length<3)return null;
 const m=median(candidates.map(c=>c.ink)),near=candidates.filter(c=>Math.abs(c.ink-m)<=.06);
 if(near.length<3||near.length<.65*candidates.length)return null;
 const vals=near.map(c=>c.ink),baseline=median(vals),spread=Math.max(...vals)-Math.min(...vals),witnesses=near.flatMap(c=>c.records),pages=new Set(witnesses.map(w=>w.page)).size;
 if(spread>.10||pages<3)return null;
 return {baseline,spread,witnesses:pages,positions:near.length,observations:witnesses.length,ocrWitnesses:new Set(witnesses.filter(w=>w.ocrMatch).map(w=>w.page)).size,source:'same-symbol'};
}
export function hierarchicalDelta(target,records,engine,geometry){
 const t=target.measure?.values?.[engine.key];
 if(!t||!finite(t.ink))return null;
 const raw={raw:t.ink,factor:t.factor,area:t.area,paper:target.measure.paper};
 const same=apertureDelta(target,chooseApertureWitnesses(target,records,null),engine);
 if(same)return {...same,positions:1,observations:same.witnesses};
 const fallback=symbolBaseline(target,records,engine,geometry);
 if(fallback)return {...raw,...fallback,signal:t.ink-fallback.baseline};
 const blank=geometry.byKey.get(target.key)?.blank;
 const verified=apertureDelta(target,chooseApertureWitnesses(target,[],blank),engine);
 if(verified)return {...verified,positions:1,observations:1};
 // Preserve raw measurement even when the baseline is unknown.
 return {...raw,source:'uncalibrated',signal:null};
}
export function attachHierarchicalShadow(observation,measurements,bank,geometry){
 const indexed=new Map();
 for(const w of bank){const k=w.kind+':'+w.symbol,a=indexed.get(k)??[];a.push(w);indexed.set(k,a);}
 const deltas=new Map();
 for(const s of measurements){
  const peers=indexed.get(s.kind+':'+s.symbol)??[];
  deltas.set(s.key,Object.fromEntries(apertureEngines.map(e=>[e.key,hierarchicalDelta(s,peers,e,geometry)])));
 }
 const summary={};
 for(const e of hierarchicalEngines)summary[e.key]=Object.fromEntries(['mc','nr'].map(kind=>[kind,{items:0,review:0,agree:0,disagree:0,sites:0,raw:0,available:0,expanded:0,samePosition:0,sameSymbol:0,verifiedBlank:0,uncalibrated:0,missing:0}]));
 const items=observation.items.map(item=>{
  const gs=groups(item),audits=[],readings={};
  for(const e of hierarchicalEngines){
   const rs=gs.map((g,j)=>decideApertureGroup(g.choices.map(c=>({symbol:c.symbol,signal:deltas.get(key(item.id,j,c.symbol))?.[e.baseKey]?.signal??null}))));
   const r=item.kind==='mc'?{...rs[0],rawText:rs[0].status==='single'?rs[0].symbol:null}:interpretGlyphSlots(rs,{numeric:true});
   const a=summary[e.key][item.kind];a.items++;a.review+=Number(r.review);
   if(!r.review&&!item.review){const agree=(r.rawText??'')===(item.rawText??'');a.agree+=Number(agree);a.disagree+=Number(!agree);}
   const audit=captureReading(e.name,r,gs,false);audit.shadow=true;
   for(const [j,g] of audit.groups.entries())for(const c of g.choices){
    const d=deltas.get(key(item.id,j,c.symbol))?.[e.baseKey];
    a.sites++;if(!d){a.missing++;continue;}
    c.aperture=d;a.raw++;if(finite(d.signal)){a.available++;a.expanded+=Number(d.factor>1);}
    const field={'same-position':'samePosition','same-symbol':'sameSymbol','verified-blank':'verifiedBlank',uncalibrated:'uncalibrated'}[d.source];if(field)a[field]++;
   }
   audits.push(audit);readings[e.key]={status:r.status,review:r.review,rawText:r.rawText};
  }
  return {...item,bubbleAudit:[...(item.bubbleAudit??[]),...audits],...(item.kind==='nr'?{nrStudentAudit:{...item.nrStudentAudit,...readings}}:{})};
 });
 return {observation:{...observation,items},summary};
}
