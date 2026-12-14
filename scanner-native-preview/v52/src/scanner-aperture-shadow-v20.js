// v20: independent photometric research. Geometry stays frozen; no key or
// reference answers enter measurement, cohort selection or classification.
import {grayAt,toGrayImage} from './omr-image.js';
import {project} from './projective.js';
import {observeBubble,refineKeyNrRing} from './marks-d9jk2.js';
import {captureReading} from './scanner-bubble-audit.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
const finite=Number.isFinite,clamp=x=>Math.max(0,Math.min(1,x)),I=[1,0,0,0,1,0,0,0,1];
export const apertureFactors=Object.freeze([.68,.85,1,1.15,1.25,1.40]);
export const apertureModes=Object.freeze(['whole','ring-soft']);
export const apertureEngines=Object.freeze(apertureFactors.flatMap(f=>apertureModes.map(m=>({factor:f,mode:m,name:'aperture-'+f.toFixed(2)+'-'+m,key:'aperture'+Math.round(100*f)+(m==='whole'?'Whole':'Soft')}))));
const median=a=>{const b=a.slice().sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length?b.length%2?b[j]:(b[j-1]+b[j])/2:null;};
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const mean=a=>a.reduce((n,v)=>n+v,0)/a.length;
const valid=c=>c&&[c.x,c.y,c.radius].every(finite)&&c.radius>=2.5&&c.radius<=40;
const key=(id,j,s)=>JSON.stringify([id,j,s]);
const groups=item=>item.kind==='mc'?[item]:item.slots??[];
const range=a=>a.length?{min:Math.min(...a),median:median(a),max:Math.max(...a)}:null;
const angle=Array.from({length:48},(_,i)=>[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)]);
// Centered midpoint quadrature in units of outer radius. Integral, not
// average over aperture area: white overshoot does not dilute the signal.
const step=.08,grid=[];
for(let y=-18;y<=18;y++)for(let x=-18;x<=18;x++){
 const u=x*step,v=y*step,d=Math.hypot(u,v);
 if(d<=1.4+1e-8)grid.push({u,v,d,weight:step*step/Math.PI});
}
export function ringWeight(r){return 1-.85*(1-smooth(Math.abs(r-.93)/.22));}
export function radiusCohort(ratios,min=4){
 const clean=ratios.filter(r=>finite(r)&&r>=.78&&r<=1.32),m=median(clean);
 if(clean.length<min||!finite(m))return null;
 const supported=clean.filter(r=>Math.abs(r-m)<=.12);
 if(supported.length<min||supported.length<.65*clean.length)return null;
 return {ratio:median(supported),count:supported.length,spread:Math.max(...supported)-Math.min(...supported)};
}
export function boundedAperture(site,neighbors){
 if(!valid(site))return null;
 let cap=1.4;
 for(const n of neighbors){
  if(n===site||n.key===site.key||![n.x,n.y].every(finite))continue;
  const d=Math.hypot(n.x-site.x,n.y-site.y);
  // Disjoint circular ownership; additional guard for interpolation.
  cap=Math.min(cap,.47*d/site.radius,(d-(n.radius??site.radius)*1.08)/site.radius);
 }
 return cap>=.68?cap:null;
}
function nominalSite(c,matrix){
 const p=project(matrix,c.x,c.y),edge=project(matrix,c.x+c.radius,c.y);
 return p&&edge?{x:p.x,y:p.y,radius:Math.hypot(edge.x-p.x,edge.y-p.y)}:null;
}
function isBlankLooking(gray,c,matrix,kind){
 const {blankInk:_,...choice}=c,s=observeBubble(gray,matrix,choice);
 if(!s.quality?.usable||!finite(s.score)||s.score>(kind==='mc'?.32:.72))return false;
 const p=nominalSite(c,matrix);if(!valid(p))return false;
 const vals=[];
 for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++)if(Math.hypot(x,y)<=4)vals.push(grayAt(gray,p.x+x*p.radius*.16,p.y+y*p.radius*.16));
 return vals.every(finite)&&vals.filter(v=>v>=s.quality.background-.22*s.quality.contrast).length/vals.length>=.24;
}
// Reconstructed blank is a geometry source, never assumed genuinely blank
// for photometry. Only the explicitly verified supplied blank can be used
// as a fallback photometric witness.
export function buildApertureGeometry(image,profile,matrix,{verifiedBlank=false}={}){
 const gray=toGrayImage(image),blocks=[],all=[],byKind={mc:[],nr:[]};
 for(const [b,block] of profile.components.entries()){
  if(!['mc','nr'].includes(block.kind))continue;
  const ratios=[],blockSites=[];
  for(const item of block.items)for(const [j,g] of groups(item).entries())for(const c of g.choices){
   const p=nominalSite(c,matrix);if(!valid(p))continue;
   const s={...p,key:key(item.id,j,c.symbol),itemId:item.id,slot:j,kind:block.kind,block:b,symbol:c.symbol,nominalRadius:p.radius,referenceChoice:c};
   blockSites.push(s);all.push(s);
   if(isBlankLooking(gray,c,matrix,block.kind)){
    const fit=refineKeyNrRing(gray,matrix,c);
    if(fit.region&&fit.originalUsable&&fit.shift<=.22*p.radius&&finite(fit.outerRadius)){
     const ratio=fit.outerRadius/p.radius;
     if(ratio>=.78&&ratio<=1.32){ratios.push(ratio);byKind[block.kind].push(ratio);}
    }
   }
  }
  blocks.push({kind:block.kind,sites:blockSites,ratios});
 }
 const summary={mc:{},nr:{}};
 for(const b of blocks){
  const own=radiusCohort(b.ratios),cohort=own??radiusCohort(byKind[b.kind]);
  for(const s of b.sites){s.ratio=cohort?.ratio??null;s.radiusSource=own?'block':cohort?'kind':null;if(cohort)s.radius=s.nominalRadius*cohort.ratio;}
 }
 for(const s of all){s.cap=s.ratio===null?null:boundedAperture(s,all);if(verifiedBlank&&s.cap!==null)s.blank=integrateApertures(gray,s,all,s.cap);}
 for(const k of ['mc','nr']){
  const sites=all.filter(s=>s.kind===k),fitted=sites.filter(s=>s.ratio!==null);
  summary[k]={sites:sites.length,qualified:fitted.length,outlineWitnesses:byKind[k].length,radiusPx:range(fitted.map(s=>s.radius)),ratio:range(fitted.map(s=>s.ratio)),cap:range(fitted.map(s=>s.cap).filter(finite)),expanded:fitted.filter(s=>s.cap>1).length};
 }
 return {sites:all,byKey:new Map(all.map(s=>[s.key,s])),summary,verifiedBlank};
}
function paperLevel(gray,site,neighbors){
 const vals=[];
 for(const [u,v] of angle)for(const f of [1.52,1.74]){
  const x=site.x+u*site.radius*f,y=site.y+v*site.radius*f;
  if(neighbors.some(n=>n!==site&&n.key!==site.key&&Math.hypot(x-n.x,y-n.y)<(n.radius??site.radius)*1.24))continue;
  const g=grayAt(gray,x,y);if(finite(g))vals.push(g);
 }
 if(vals.length<16)return null;
 vals.sort((a,b)=>a-b);const paper=vals[Math.floor((vals.length-1)*.8)];
 return paper>=140?paper:null;
}
export function integrateApertures(gray,site,neighbors,cap,paperOverride=null){
 if(!valid(site)||!finite(cap)||cap<.68||cap>1.401)return null;
 const paper=paperOverride??paperLevel(gray,site,neighbors);
 if(!finite(paper)||paper<140||paper>255)return null;
 const samples=[];
 for(const o of grid){
  if(o.d>cap+1e-8)continue;
  const g=grayAt(gray,site.x+o.u*site.radius,site.y+o.v*site.radius);
  if(!finite(g))return null;
  samples.push({...o,ink:clamp((paper-g)/paper)});
 }
 const out={paper,cap,values:{}};
 for(const e of apertureEngines){
  const factor=Math.min(e.factor,cap),xs=samples.filter(o=>o.d<=factor+1e-8);
  if(!xs.length)return null;
  let ink=0,area=0;
  for(const o of xs){const w=o.weight*(e.mode==='whole'?1:ringWeight(o.d));ink+=w*o.ink;area+=w;}
  out.values[e.key]={ink,area,factor};
 }
 return out;
}
function existing(o,j,symbol){
 const engine=o.kind==='mc'?'scanner-independent-mc':'nr-one-pass',e=o.bubbleAudit?.find(e=>e.engine===engine),c=e?.groups?.[j]?.choices?.find(c=>c.symbol===symbol);
 const value=c?.signal??c?.score;
 return finite(value)?value:null;
}
export function collectAperturePage(image,observation,geometry,page,onDisposition=()=>{}){
 const gray=toGrayImage(image),sites=[];
 for(const item of observation.items)for(const [j,g] of groups(item).entries())for(const c of g.choices??[]){
  const k=key(item.id,j,c.symbol),b=geometry.byKey.get(k),p=c.evidence?.source,nominal=c.evidence?.sourceRadius;
  if(!p||![p.x,p.y,nominal].every(finite)||nominal<2.5){onDisposition(item.kind,'source-missing');continue;}
  const ratio=b?.ratio??1;
  const ocr=item.bubbleAudit?.find(e=>e.engine==='nr-ocr-witness')?.groups?.[j]?.choices?.find(x=>x.symbol===c.symbol)?.glyphOcr;
  const ocrMatch=ocr?.interior?.status==='match'&&ocr.interior.score>=.8;
  sites.push({key:k,itemId:item.id,slot:j,kind:item.kind,symbol:c.symbol,x:p.x,y:p.y,radius:nominal*ratio,page,ref:b,low:existing(item,j,c.symbol),ocrMatch,unobservable:item.recognitionTrace?.unobservable===true});
 }
 for(const s of sites){
  if(s.unobservable){onDisposition(s.kind,'unobservable');continue;}
  if(!finite(s.ref?.cap)||!finite(s.ref?.ratio)){onDisposition(s.kind,'reference-geometry');continue;}
  const cap=boundedAperture(s,sites);
  // All cross-page measurements use exactly the same aperture in radius
  // units. Do not compare an unexpectedly clipped target with a full witness.
  if(!finite(cap)||cap+1e-8<s.ref.cap-.035){onDisposition(s.kind,'aperture-cap');continue;}
  const used=s.ref.cap;
  // A small tolerance in projected spacing is allowed only if the actual
  // apertures remain disjoint (strict midpoint).
  if(sites.some(n=>n!==s&&Math.hypot(n.x-s.x,n.y-s.y)<Math.max(2*used*s.radius,used*s.radius+1.08*n.radius))){onDisposition(s.kind,'overlap');continue;}
  s.measure=integrateApertures(gray,s,sites,used);
  onDisposition(s.kind,s.measure?'measured':'integration-failed');
 }
 // Strip all geometry and pixel-bearing references before retaining the bank.
 return sites.map(({key,itemId,slot,kind,symbol,page,low,ocrMatch,measure})=>({key,itemId,slot,kind,symbol,page,low,ocrMatch,measure}));
}
export function chooseApertureWitnesses(target,records,blank=null){
 // Independent page identity, same exact option position, never target.
 // Old low-ink reader is a witness qualification aid, not the target score.
 // OCR is recorded but not required, and no matching OCR can override ink.
 const eligible=[...new Map(records.filter(r=>r.key===target.key&&r.page!==target.page&&finite(r.low)&&r.low<=.105&&r.measure?.values?.aperture100Whole&&r.measure.cap===target.measure?.cap).map(r=>[r.page,r])).values()];
 const ranked=eligible.sort((a,b)=>a.measure.values.aperture100Whole.ink-b.measure.values.aperture100Whole.ink);
 let best=null;
 for(const a of ranked.slice(0,4)){
  const av=a.measure.values.aperture100Whole.ink;
  const near=ranked.filter(r=>Math.abs(r.measure.values.aperture100Whole.ink-av)<=.08&&Math.abs(r.measure.values.aperture140Whole.ink-a.measure.values.aperture140Whole.ink)<=.12);
  if(near.length>=3&&(!best||near.length>best.length))best=near;
 }
 if(best)return {source:'same-position',records:best,ocr:best.filter(r=>r.ocrMatch).length};
 if(blank?.values?.aperture100Whole&&blank.cap===target.measure?.cap)return {source:'verified-blank',records:[{measure:blank}],ocr:0};
 return null;
}
export function apertureDelta(target,cohort,engine){
 const t=target?.measure?.values?.[engine.key],v=cohort?.records?.map(r=>r.measure.values[engine.key]?.ink)??[];
 if(!t||!finite(t.ink)||!v.length||v.some(x=>!finite(x)))return null;
 const baseline=median(v),spread=Math.max(...v)-Math.min(...v);
 if(spread>.15)return null;
 return {signal:t.ink-baseline,raw:t.ink,baseline,spread,witnesses:v.length,ocrWitnesses:cohort.ocr,source:cohort.source,factor:t.factor,area:t.area,paper:target.measure.paper};
}
export function decideApertureGroup(choices){
 if(!choices.length||choices.some(c=>!finite(c.signal)))return {status:'unreadable',symbol:null,review:true,choices};
 const ranked=choices.slice().sort((a,b)=>b.signal-a.signal),h=ranked[0],l=Math.max(0,ranked[1]?.signal??0);
 // Initial legacy gates in nominal-area units; deliberately not tuned to
 // the held batch, and no operational recovery.
 if(l>=.265)return {status:'multiple',symbol:null,review:true,choices};
 if(h.signal<=.105)return {status:'blank',symbol:null,review:false,choices};
 if(h.signal>=.265&&l<=.144&&h.signal-l>=.15)return {status:'single',symbol:h.symbol,review:false,choices};
 return {status:'ambiguous',symbol:null,review:true,choices};
}
function projectReading(r){return {status:r.status,review:r.review,rawText:r.rawText};}
export function attachApertureShadow(observation,measurements,bank,geometry){
 const byKey=new Map();
 for(const s of bank){const v=byKey.get(s.key)??[];v.push(s);byKey.set(s.key,v);}
 const deltas=new Map();
 for(const s of measurements){
  const cohort=s.measure?chooseApertureWitnesses(s,byKey.get(s.key)??[],geometry.byKey.get(s.key)?.blank):null;
  deltas.set(s.key,Object.fromEntries(apertureEngines.map(e=>[e.key,apertureDelta(s,cohort,e)])));
 }
 const summary={};
 for(const e of apertureEngines)summary[e.key]={mc:{items:0,review:0,agree:0,disagree:0,sites:0,available:0,expanded:0},nr:{items:0,review:0,agree:0,disagree:0,sites:0,available:0,expanded:0}};
 const items=observation.items.map(item=>{
  const gs=groups(item),audits=[],readings={};
  for(const e of apertureEngines){
   const rs=gs.map((g,j)=>decideApertureGroup(g.choices.map(c=>({symbol:c.symbol,signal:deltas.get(key(item.id,j,c.symbol))?.[e.key]?.signal??null}))));
   const r=item.kind==='mc'?{...rs[0],rawText:rs[0].status==='single'?rs[0].symbol:null}:interpretGlyphSlots(rs,{numeric:true});
   const audit=captureReading(e.name,r,gs,false);audit.shadow=true;
   const a=summary[e.key][item.kind];a.items++;a.review+=Number(r.review);
   if(!r.review&&!item.review){const agree=(r.rawText??'')===(item.rawText??'');a.agree+=Number(agree);a.disagree+=Number(!agree);}
   for(const [j,g] of audit.groups.entries())for(const c of g.choices){
    const d=deltas.get(key(item.id,j,c.symbol))?.[e.key];
    a.sites++;if(d){a.available++;a.expanded+=Number(d.factor>1);c.aperture=d;}
   }
   audits.push(audit);readings[e.key]=projectReading(r);
  }
  return {...item,bubbleAudit:[...(item.bubbleAudit??[]),...audits],...(item.kind==='nr'?{nrStudentAudit:{...item.nrStudentAudit,...readings}}:{})};
 });
 return {observation:{...observation,items},summary};
}
// Analytic synthetic scan with a glyph-like cross, circular ring and marked
// disk. Independent expected nominal-area integral provides a numerical check.
export function apertureSyntheticControls(){
 const size=81,c={key:'target',x:40,y:40,radius:16},rows=[];
 for(const kind of ['mc','nr'])for(const dx of [0,.75,1.5,2.5])for(const mark of [0,.45,.9]){
  const values=new Uint8Array(size*size),blank=new Uint8Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=(x-40)/16,v=(y-40)/16,r=Math.hypot(u,v);
   const ring=.95*(1-smooth((Math.abs(r-.93)-.02)/.07));
   const glyph=kind==='nr'&&(Math.abs(u)<.075&&Math.abs(v)<.58||Math.abs(v)<.07&&Math.abs(u)<.32)?.85:0;
   const b=Math.max(ring,glyph),added=mark*(1-smooth((r-1.02)/.18));
   blank[y*size+x]=Math.round(255*(1-b));values[y*size+x]=Math.round(255*(1-Math.max(b,added)));
  }
  const a=integrateApertures({width:size,height:size,values},{...c,x:c.x+dx},[],1.4,255),b=integrateApertures({width:size,height:size,values:blank},c,[],1.4,255);
  for(const e of apertureEngines)rows.push({kind,offset:dx,mark,factor:e.factor,mode:e.mode,signal:a.values[e.key].ink-b.values[e.key].ink});
 }
 return rows;
}
