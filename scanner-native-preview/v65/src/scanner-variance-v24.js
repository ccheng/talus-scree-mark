// v24: page-relative noise and rival uncertainty experiments. Frozen
// aperture decisions are not replaced, and no comparator enters any reader.
import {apertureEngines,decideApertureGroup} from './scanner-aperture-shadow-v20.js';
import {hierarchicalDelta} from './scanner-aperture-hierarchy-v21.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
import {captureReading} from './scanner-bubble-audit.js';
const finite=Number.isFinite,key=(id,j,s)=>JSON.stringify([id,j,s]);
const median=a=>{const b=a.filter(finite).sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length?b.length%2?b[j]:(b[j-1]+b[j])/2:null;};
const groupBy=(a,k)=>{const m=new Map();for(const x of a){const id=k(x),g=m.get(id)??[];g.push(x);m.set(id,g);}return m;};
export const v24VarianceReaders=Object.freeze([
 {key:'v24Adaptive20',name:'v24-adaptive-.20',floor:.20},
 {key:'v24Adaptive18',name:'v24-adaptive-.18',floor:.18},
 {key:'v24Normalized20',name:'v24-normalized-.20',floor:.20,normalize:true},
 {key:'v24Normalized18',name:'v24-normalized-.18',floor:.18,normalize:true},
 {key:'v24Geometry115',name:'v24-geometry-1.15',recovered:true},
 {key:'v24GeometryAdaptive18',name:'v24-geometry-adaptive-.18',floor:.18,recovered:true}
]);
export function lowerTailNoise(values){
 const v=values.filter(finite),m=median(v),low=v.filter(x=>x<m),center=median(low);
 if(v.length<12||low.length<4||!finite(center))return null;
 return Math.max(.012,1.4826*median(low.map(x=>Math.abs(x-center))));
}
export function normalizePageSignals(sites){
 const data=sites.map(s=>({...s,x:finite(s.delta?.signal)?s.delta.signal:null}));
 for(const g of groupBy(data,s=>JSON.stringify([s.itemId,s.slot])).values()){
  const center=median(g.map(s=>s.x));for(const s of g)if(finite(s.x)&&finite(center))s.x-=center;
 }
 for(const g of groupBy(data,s=>s.symbol).values()){
  const values=g.map(s=>s.x).filter(finite).sort((a,b)=>a-b);
  if(values.length<2)continue;
  const h=median(values.slice(0,Math.max(1,Math.floor(values.length/2)))),correction=Math.max(-.15,Math.min(.15,h));
  for(const s of g)if(finite(s.x))s.x-=correction;
 }
 return data;
}
export function adaptiveApertureGroup(measured,noise,floor){
 const choices=measured.map(c=>({symbol:c.symbol,signal:c.delta?.signal??null}));
 const base=decideApertureGroup(choices);
 if(base.status!=='ambiguous'||!finite(noise)||![.18,.20].includes(floor)||
  measured.length<2||measured.some(c=>!finite(c.x)||!finite(c.delta?.spread)||c.delta.spread<0))return base;
 // The half-range is a heuristic uncertainty envelope, not a confidence
 // interval. Evaluate every competing choice, not only the raw runner-up.
 const ranked=measured.slice().sort((a,b)=>b.x-a.x),h=ranked[0],lower=h.x-h.delta.spread/2;
 const upper=Math.max(0,...ranked.slice(1).map(c=>c.x+c.delta.spread/2));
 if(h.x>=Math.max(floor,5*noise)&&lower>=Math.max(.12,3*noise)&&upper<=.55*lower&&lower-upper>=.10)
  return {status:'single',symbol:h.symbol,review:false,choices:measured.map(c=>({symbol:c.symbol,signal:c.x}))};
 return base;
}
export function attachV24Variance(observation,measurements,bank,geometry,recovered=measurements){
 const engine=apertureEngines.find(e=>e.key==='aperture115Whole'),peers=groupBy(bank,s=>s.kind+':'+s.symbol);
 const make=s=>({...s,delta:hierarchicalDelta(s,peers.get(s.kind+':'+s.symbol)??[],engine,geometry)});
 const base=measurements.filter(s=>s.kind==='nr').map(make),old=new Map(base.map(s=>[s.key,s]));
 const combined=new Map(old);
 for(const s of recovered)if(s.kind==='nr'&&s.measure&&!old.get(s.key)?.measure)combined.set(s.key,make(s));
 const prepared=new Map(),summary={};
 for(const e of v24VarianceReaders){
  const src=e.recovered?[...combined.values()]:base;
  const rows=e.normalize?normalizePageSignals(src):src.map(s=>({...s,x:s.delta?.signal??null}));
  prepared.set(e.key,{lookup:new Map(rows.map(s=>[s.key,s])),noise:lowerTailNoise(rows.map(s=>s.x))});
  summary[e.key]={items:0,review:0,slots:0,missingSlots:0,relativeRecovered:0};
 }
 const items=observation.items.map(item=>{
  if(item.kind!=='nr')return item;
  const readings={},audits=[];
  for(const e of v24VarianceReaders){
   const {lookup,noise}=prepared.get(e.key),a=summary[e.key],slots=item.slots??[];
   const groups=slots.map((g,j)=>g.choices.map(c=>{const s=lookup.get(key(item.id,j,c.symbol));return {symbol:c.symbol,delta:s?.delta??null,x:s?.x??null};}));
   const rs=groups.map(g=>{
    const control=decideApertureGroup(g.map(c=>({symbol:c.symbol,signal:c.delta?.signal??null})));
    const r=e.floor?adaptiveApertureGroup(g,noise,e.floor):control;
    a.slots++;a.missingSlots+=Number(r.status==='unreadable');a.relativeRecovered+=Number(control.review&&!r.review);return r;
   });
   const r=slots.length===4?interpretGlyphSlots(rs,{numeric:true}):{status:'unreadable',review:true,rawText:null,slots:rs};
   a.items++;a.review+=Number(r.review);
   const audit=captureReading(e.name,r,slots,false);audit.shadow=true;
   for(const [j,g] of audit.groups.entries())for(const c of g.choices){
    const d=groups[j].find(s=>s.symbol===c.symbol)?.delta;
    if(d)c.aperture={...d,requested:1.15};
   }
   audits.push(audit);readings[e.key]={status:r.status,review:r.review,rawText:r.rawText};
  }
  return {...item,bubbleAudit:[...(item.bubbleAudit??[]),...audits],nrStudentAudit:{...item.nrStudentAudit,...readings}};
 });
 return {observation:{...observation,items},summary};
}
