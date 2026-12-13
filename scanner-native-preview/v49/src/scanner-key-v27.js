// Blind independent-key acquisition controls. No teacher responses are
// available until after the proposals are frozen.
import {toGrayImage} from './omr-image.js';
import {project} from './projective.js';
import {pythonDiskFeatures,refineKeyNrRing} from './marks-d9jk2.js';
import {crossSlotBaseline} from './scanner-key-v26.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
const finite=Number.isFinite,I=[1,0,0,0,1,0,0,0,1],key=(id,j,s)=>JSON.stringify([id,j,s]);
export const v27KeyNames=['coreCohort','coreCohortSparse'];
export const v27KeyMeasurementFields=['sites','oldRawFixedMissing','oldRawLocalMissing','oldFixedBaselineMissing','oldLocalBaselineMissing','unknownMask','unknownOldRawMissing','unknownOldBaselineMissing','geometryMissing','fitMissing','capMissing','coreMeasured','coreBaselineMissing','unknownCoreMeasured','unknownCoreBaselineMissing','cohortRecovered','sparseRecovered'];
const state=(i,j,s)=>i?.nrAudit?.recoveredMask?.slots?.[j]?.choices?.find(c=>c.symbol===s)?.state??'unknown';
export function collectKeyCoreSites(image,geometry,matrix,sharedGray=null){
 if(geometry?.authorization!=='geometry-proposal-only'||!matrix)return {sites:[],summary:{geometryMissing:0,fitMissing:0,capMissing:0}};
 const gray=sharedGray??toGrayImage(image),sites=[],summary={geometryMissing:0,fitMissing:0,capMissing:0};
 for(const kind of ['mc','nr'])for(const b of geometry[kind]?.blocks??[])for(const i of b.items??[])for(const [j,g] of (kind==='mc'?[i]:i.slots??[]).entries())for(const c of g.choices??[]){
  const p=project(matrix,c.x,c.y),e=project(matrix,c.x+c.radius,c.y),r=p&&e?Math.hypot(p.x-e.x,p.y-e.y):null;
  const s={key:key(i.id,j,c.symbol),itemId:i.id,slot:j,kind,symbol:c.symbol,p,r,provenance:c.provenance,features:{small:null,large:null}};sites.push(s);
  if(kind!=='nr')continue;
  if(!p||!finite(r)||r<2.5||!['measured','fitted'].includes(c.provenance)){summary.geometryMissing++;continue;}
  if(c.provenance==='fitted'){
   const f=refineKeyNrRing(gray,I,{...p,radius:r,symbol:c.symbol});
   if(!f.region||!finite(f.shift)||f.shift>.18*r||!finite(f.edgeRms)||f.edgeRms>.09||!finite(f.outerRadius)||Math.abs(f.outerRadius/r-1)>.20){summary.fitMissing++;continue;}
  }
  s.qualified=true;
 }
 // The same glyph is sampled at identical source-pixel radii across the
 // key, rather than at a per-site radius that can bias the baseline.
 const bySymbol=new Map();
 for(const s of sites.filter(s=>s.kind==='nr'&&s.qualified)){
  const cap=Math.min(.85*s.r,s.p.x,s.p.y,gray.width-1-s.p.x,gray.height-1-s.p.y,...sites.filter(n=>n!==s&&n.p).map(n=>.44*Math.hypot(n.p.x-s.p.x,n.p.y-s.p.y)));
  s.cap=cap;const a=bySymbol.get(s.symbol)??[];a.push(s);bySymbol.set(s.symbol,a);
 }
 for(const a of bySymbol.values()){
  const r=Math.min(...a.map(s=>s.cap));
  if(!finite(r)||.8*r<2.5){summary.capMissing+=a.length;continue;}
  for(const s of a){
   s.features.small=pythonDiskFeatures(gray,{...s.p,radius:.8*r,symbol:s.symbol});
   s.features.large=pythonDiskFeatures(gray,{...s.p,radius:r,symbol:s.symbol});
  }
 }
 return {sites:sites.filter(s=>s.kind==='nr').map(({p,r,cap,qualified,provenance,...s})=>s),summary};
}
function weakAgainstWitness(s,rows,mode){
 const f=s.features?.[mode],base=crossSlotBaseline(s,rows,mode);
 return finite(f?.mean)&&finite(base)&&Math.abs(f.mean-base)<=.06;
}
function sparse(s){
 return ['small','large'].every(m=>{const f=s.features?.[m];return !!f&&[f.mean,f.coverage,f.connected,f.median].every(finite)&&f.mean<=.10&&f.coverage<=.10&&f.connected<=.08&&f.median<=.05;});
}
export function blindV27Key(core,oldSites,items){
 const byId=new Map(items.map(i=>[i.id,i])),asRows=a=>a.filter(s=>s.kind==='nr').map(s=>({...s,negative:state(byId.get(s.itemId),s.slot,s.symbol)==='unfilled'}));
 const rows=asRows(core.sites),old=asRows(oldSites),lookup=new Map(rows.map(s=>[s.key,s])),oldLookup=new Map(old.map(s=>[s.key,s]));
 const summary=Object.assign(Object.fromEntries(v27KeyMeasurementFields.map(k=>[k,0])),core.summary);
 const proposals=items.filter(i=>i.kind==='nr').map(i=>{
  const grid=i.nrAudit?.grid??[],readings={},g=grid.map((symbols,j)=>symbols.map(symbol=>{
   const k=key(i.id,j,symbol),s=lookup.get(k),o=oldLookup.get(k),prior=state(i,j,symbol),unknown=prior==='unknown';
   summary.sites++;summary.unknownMask+=Number(unknown);
   const oldRaw=['fixed','local'].map(m=>finite(o?.features?.[m]?.mean)),oldBase=['fixed','local'].map(m=>!!o&&finite(crossSlotBaseline(o,old,m)));
   summary.oldRawFixedMissing+=Number(!oldRaw[0]);summary.oldRawLocalMissing+=Number(!oldRaw[1]);summary.oldFixedBaselineMissing+=Number(!oldBase[0]);summary.oldLocalBaselineMissing+=Number(!oldBase[1]);summary.unknownOldRawMissing+=Number(unknown&&!oldRaw.every(Boolean));summary.unknownOldBaselineMissing+=Number(unknown&&!oldBase.every(Boolean));
   const measured=!!s&&['small','large'].every(m=>finite(s.features?.[m]?.mean)),bases=!!s&&['small','large'].every(m=>finite(crossSlotBaseline(s,rows,m)));
   summary.coreMeasured+=Number(measured);summary.coreBaselineMissing+=Number(!bases);summary.unknownCoreMeasured+=Number(unknown&&measured);summary.unknownCoreBaselineMissing+=Number(unknown&&!bases);
   const cohort=unknown&&measured&&bases&&['small','large'].every(m=>weakAgainstWitness(s,rows,m));
   const extra=unknown&&measured&&!cohort&&sparse(s);
   summary.cohortRecovered+=Number(cohort);summary.sparseRecovered+=Number(extra);
   return {symbol,prior,cohort,extra,measured};
  }));
  for(const n of v27KeyNames){
   const slots=g.map(row=>{
    const choices=row.map(s=>({symbol:s.symbol,state:s.cohort||n==='coreCohortSparse'&&s.extra?'unfilled':s.prior,measured:s.measured}));
    const selected=choices.filter(c=>c.state==='filled'),unknown=choices.some(c=>!['filled','unfilled'].includes(c.state));
    const status=selected.length>1?'multiple':unknown?'ambiguous':selected.length===1?'single':'blank';
    return {choices,status,review:!['single','blank'].includes(status),symbol:status==='single'?selected[0].symbol:null};
   });
   readings[n]=slots.length===4?interpretGlyphSlots(slots,{numeric:true}):{status:'unreadable',review:true,rawText:null,slots};
  }
  return {id:i.id,readings};
 });
 return {proposals,summary};
}
export function auditV27Key(proposals,answers){
 const out=Object.fromEntries(v27KeyNames.map(n=>[n,{items:0,exact:0,incorrect:0,review:0,sites:0,measured:0,tp:0,tn:0,fp:0,fn:0,unknownPositive:0,unknownNegative:0}]));
 for(const p of proposals){const raw=answers[p.id],truth=typeof raw==='string'?raw.trim().padEnd(4,' '):null;if(!truth||truth.length!==4)continue;
  for(const n of v27KeyNames){const r=p.readings[n],a=out[n];a.items++;if(r.review)a.review++;else if(r.rawText===truth)a.exact++;else a.incorrect++;
   for(const [j,g] of (r.slots??[]).entries())for(const c of g.choices??[]){a.sites++;a.measured+=Number(c.measured);const pos=truth[j]===c.symbol;a[c.state==='filled'?(pos?'tp':'fp'):c.state==='unfilled'?(pos?'fn':'tn'):pos?'unknownPositive':'unknownNegative']++;}
  }
 }
 return out;
}
