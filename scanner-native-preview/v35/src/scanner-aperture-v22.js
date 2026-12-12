// v22 research only: preserve v20/v21 and all operational decisions.
import {apertureEngines,decideApertureGroup} from './scanner-aperture-shadow-v20.js';
import {hierarchicalDelta} from './scanner-aperture-hierarchy-v21.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
import {captureReading} from './scanner-bubble-audit.js';
const finite=Number.isFinite;
const key=(id,j,s)=>JSON.stringify([id,j,s]);
export const v22Readers=Object.freeze([
 {key:'v22Relative115',name:'v22-relative-1.15',factors:[1.15],relative:true},
 {key:'v22Common125',name:'v22-common-1.25',factors:[1.25,1.15,1,.85],relative:false},
 {key:'v22Common140',name:'v22-common-1.40',factors:[1.4,1.25,1.15,1,.85],relative:false},
 {key:'v22Relative125',name:'v22-relative-1.25',factors:[1.25,1.15,1,.85],relative:true},
 {key:'v22Relative140',name:'v22-relative-1.40',factors:[1.4,1.25,1.15,1,.85],relative:true},
 {key:'v22Recovered115',name:'v22-recovered-1.15',factors:[1.15],relative:false,recovered:true},
 {key:'v22RecoveredRelative115',name:'v22-recovered-relative-1.15',factors:[1.15],relative:true,recovered:true}
]);
// Compare a complete slot at one requested aperture; never combine scores
// from different requested radii or relax the v21 baseline compatibility gate.
export function selectCommonAperture(choices,factors,lookup){
 for(const factor of factors){
  const engine=apertureEngines.find(e=>e.factor===factor&&e.mode==='whole');
  if(!engine)continue;
  const measured=choices.map(c=>({symbol:c.symbol,delta:lookup(c.symbol,engine.key)}));
  if(measured.length&&measured.every(c=>finite(c.delta?.signal)))return {factor,measured};
 }
 return {factor:null,measured:choices.map(c=>({symbol:c.symbol,delta:null}))};
}
// Only resolve previously ambiguous groups; do not override decisive,
// multiple or missing readings. A second substantial mark remains review.
export function relativeApertureGroup(measured){
 const choices=measured.map(c=>({symbol:c.symbol,signal:c.delta?.signal??null}));
 const base=decideApertureGroup(choices);
 if(base.status!=='ambiguous')return base;
 const ranked=measured.slice().sort((a,b)=>b.delta.signal-a.delta.signal),h=ranked[0],l=ranked[1];
 const runner=Math.max(0,l?.delta.signal??0),hs=h.delta.spread,ls=l?.delta.spread??0;
 if(!finite(hs)||!finite(ls)||hs>.10||ls>.10)return base;
 // Predeclared exploratory gates in nominal bubble area units.
 if(h.delta.signal>=.18&&runner<=.08&&h.delta.signal-runner>=.15&&h.delta.signal-runner-hs-ls>=.10)
  return {...base,status:'single',symbol:h.symbol,review:false};
 return base;
}
export function attachV22Shadow(observation,measurements,bank,geometry,recovered=measurements){
 const peers=new Map(),deltas=new Map(),recoveryDeltas=new Map();
 for(const w of bank){const k=w.kind+':'+w.symbol,p=peers.get(k)??[];p.push(w);peers.set(k,p);}
 for(const s of measurements){
  if(s.kind!=='nr')continue;
  const p=peers.get(s.kind+':'+s.symbol)??[];
  deltas.set(s.key,Object.fromEntries(apertureEngines.filter(e=>e.mode==='whole').map(e=>[e.key,hierarchicalDelta(s,p,e,geometry)])));
 }
 for(const site of recovered){
  if(site.kind!=='nr'||!site.measure||deltas.get(site.key)?.aperture115Whole?.signal!=null)continue;
  const p=peers.get(site.kind+':'+site.symbol)??[];
  recoveryDeltas.set(site.key,hierarchicalDelta(site,p,apertureEngines.find(e=>e.key==='aperture115Whole'),geometry));
 }
 const summary=Object.fromEntries(v22Readers.map(e=>[e.key,{items:0,review:0,slots:0,fallbackSlots:0,missingSlots:0,relativeRecovered:0}]));
 const items=observation.items.map(item=>{
  if(item.kind!=='nr')return item;
  const readings={},audits=[];
  for(const e of v22Readers){
   const slots=item.slots??[],a=summary[e.key],selected=slots.map((g,j)=>selectCommonAperture(g.choices,e.factors,(s,k)=>(e.recovered?recoveryDeltas.get(key(item.id,j,s)):null)??deltas.get(key(item.id,j,s))?.[k]));
   const decisions=selected.map(s=>{
    a.slots++;if(s.factor===null)a.missingSlots++;else if(s.factor!==e.factors[0])a.fallbackSlots++;
    const base=decideApertureGroup(s.measured.map(c=>({symbol:c.symbol,signal:c.delta?.signal??null})));
    const r=e.relative?relativeApertureGroup(s.measured):base;
    if(base.review&&!r.review)a.relativeRecovered++;
    return r;
   });
   const r=slots.length===4?interpretGlyphSlots(decisions,{numeric:true}):{status:'unreadable',review:true,rawText:null,slots:decisions};
   a.items++;a.review+=Number(r.review);
   const audit=captureReading(e.name,r,slots,false);audit.shadow=true;
   for(const [j,g] of audit.groups.entries())for(const c of g.choices){
    const d=selected[j]?.measured.find(s=>s.symbol===c.symbol)?.delta;
    if(d)c.aperture={...d,requested:selected[j].factor};
   }
   audits.push(audit);readings[e.key]={status:r.status,review:r.review,rawText:r.rawText};
  }
  return {...item,bubbleAudit:[...(item.bubbleAudit??[]),...audits],nrStudentAudit:{...item.nrStudentAudit,...readings}};
 });
 return {observation:{...observation,items},summary};
}
