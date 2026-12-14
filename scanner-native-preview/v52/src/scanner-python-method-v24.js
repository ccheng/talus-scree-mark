// v24: documented Python V4.1 method adaptation. Not a source-level port.
// Source geometry is Talus registration, not Python's fixed layout/ECC.
// No assessment-specific coordinates, answers or image data are embedded.
import {toGrayImage} from './omr-image.js';
import {project} from './projective.js';
import {pythonDiskFeatures,pythonDocumentedChoose,pythonLocalDiskCenter} from './marks-d9jk2.js';
import {captureReading} from './scanner-bubble-audit.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
const finite=Number.isFinite,key=(id,j,s)=>JSON.stringify([id,j,s]);
const median=a=>{const b=a.filter(finite).sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length?b.length%2?b[j]:(b[j-1]+b[j])/2:null;};
const mad=a=>{const m=median(a);return finite(m)?1.4826*median(a.map(v=>Math.abs(v-m))):null;};
const groupBy=(a,k)=>{const m=new Map();for(const x of a){const id=k(x),g=m.get(id)??[];g.push(x);m.set(id,g);}return m;};
const groups=i=>i.kind==='mc'?[i]:i.slots??[];
export const pythonReaders=Object.freeze([
 {key:'v24PythonFixedKey',name:'v24-python-fixed-key',mode:'fixed',baseline:'key'},
 {key:'v24PythonLocalKey',name:'v24-python-local-key',mode:'local',baseline:'key'},
 {key:'v24PythonLocalPeer',name:'v24-python-local-peer',mode:'local',baseline:'peer'}
]);
function disk(gray,p,scale,kind,symbol,mode,neighbors){
 if(!p||![p.x,p.y,scale].every(finite)||scale<=0)return null;
 const R=kind==='mc'||symbol==='.'?5:7,radius=R*scale/4;
 if(radius<2.5)return null;
 // Bound the full ring-search footprint to the image, before sampling.
 const limit=(R+6)*scale/4;
 if(p.x-limit<0||p.y-limit<0||p.x+limit>=gray.width||p.y+limit>=gray.height)return null;
 const q=mode==='local'?pythonLocalDiskCenter(gray,p,scale,R):p;
 if(!q||![q.x,q.y].every(finite))return null;
 if(neighbors.some(n=>n!==p&&Math.hypot(q.x-n.x,q.y-n.y)<=radius+n.diskRadius))return null;
 // The existing helper uses a 5 px lattice for decimal and 7 px for digits.
 return pythonDiskFeatures(gray,{...q,radius,symbol:kind==='mc'?'.':symbol});
}
function collect(image,sites){
 const gray=toGrayImage(image),scale=image.width/image.pdfPage?.width;
 const positions=sites.filter(s=>s.p&&[s.p.x,s.p.y].every(finite)).map(s=>({...s.p,diskRadius:(s.kind==='mc'||s.symbol==='.'?5:7)*scale/4,key:s.key}));
 const byKey=new Map(positions.map(p=>[p.key,p]));
 return sites.map(({p,...s})=>({...s,features:Object.fromEntries(['fixed','local'].map(m=>[m,s.allowed?disk(gray,byKey.get(s.key),scale,s.kind,s.symbol,m,positions):null]))}));
}
// Key geometry is obtained independently of student geometry. Measure before
// any answer is supplied. Known labels enter only the subsequent calibration.
export function collectPythonKeySites(image,geometry,matrix){
 if(geometry?.authorization!=='geometry-proposal-only'||!matrix)return [];
 const sites=[];
 for(const kind of ['mc','nr'])for(const b of geometry[kind]?.blocks??[])for(const i of b.items??[])
  for(const [j,g] of (kind==='mc'?[i]:i.slots??[]).entries())for(const c of g.choices??[]){
   sites.push({key:key(i.id,j,c.symbol),itemId:i.id,slot:j,kind,symbol:c.symbol,p:project(matrix,c.x,c.y),allowed:true});
  }
 return collect(image,sites);
}
export function collectPythonStudentSites(image,observation,measurements,page,recovered=measurements){
 const byKey=new Map(measurements.map(s=>[s.key,s])),qualified=new Set(recovered.filter(s=>s.measure).map(s=>s.key)),sites=[];
 for(const i of observation.items)for(const [j,g] of groups(i).entries())for(const c of g.choices??[]){
  const k=key(i.id,j,c.symbol),m=byKey.get(k);
  // Registered coordinates may be used only if the original acquisition
  // or the independent corrected geometry recovery has qualified the site.
  sites.push({key:k,itemId:i.id,slot:j,kind:i.kind,symbol:c.symbol,page,p:c.evidence?.source,
   low:m?.low??null,allowed:qualified.has(k)});
 }
 return collect(image,sites);
}
// v26: direct-key registration is an additional calibration source, not a
// change to the frozen key-recovery or student measurement algorithms.
export function collectPythonRegisteredKeySites(image,observation){
 if(observation?.status!=='read'||observation.registration?.status!=='registered')return [];
 const sites=[];
 for(const i of observation.items??[])for(const [j,g] of groups(i).entries())for(const c of g.choices??[]){
  sites.push({key:key(i.id,j,c.symbol),itemId:i.id,slot:j,kind:i.kind,symbol:c.symbol,p:c.evidence?.source,
   allowed:i.review===false&&i.recognitionTrace?.unobservable!==true&&c.evidence?.choiceObservable===true});
 }
 return collect(image,sites);
}
function label(s,answers){
 const a=answers[s.itemId];
 if(typeof a!=='string')return null;
 if(s.kind==='mc')return /^[A-Z]$/.test(a)?s.symbol===a:null;
 const raw=a.trim().padEnd(4,' ');return raw.length===4?s.symbol===raw[s.slot]:null;
}
export function calibratePythonKey(sites,answers,mode,{excludeItem=null}={}){
 const controls=sites.filter(s=>s.itemId!==excludeItem&&finite(s.features?.[mode]?.mean))
  .map(s=>({...s,mean:s.features[mode].mean,positive:label(s,answers)})).filter(s=>s.positive!==null);
 const mc=controls.filter(s=>s.kind==='mc'),neg=mc.filter(s=>!s.positive).map(s=>s.mean),pos=mc.filter(s=>s.positive).map(s=>s.mean);
 const kb=median(neg),ks=finite(kb)&&pos.length>=4?median(pos)-kb:null,kn=neg.length>=8?mad(neg):null;
 const nr=new Map();
 for(const [symbol,g] of groupBy(controls.filter(s=>s.kind==='nr'&&!s.positive),s=>s.symbol)){
  if(new Set(g.map(s=>s.key)).size>=2)nr.set(symbol,median([...new Map(g.map(s=>[s.key,s])).values()].map(s=>s.mean)));
 }
 return {nr,ks:finite(ks)&&ks>0?ks:null,kn,negativeControls:neg.length,positiveControls:pos.length,nrSymbols:nr.size};
}
export function pythonPeerBaselines(bank,targetPage,mode){
 const out=new Map(),bySymbol=groupBy(bank.filter(s=>s.kind==='nr'&&s.page!==targetPage&&finite(s.low)&&s.low<=.105&&finite(s.features?.[mode]?.mean)),s=>s.symbol);
 for(const [symbol,g] of bySymbol){
  const positions=[];
  for(const p of groupBy(g,s=>s.key).values()){
   const v=[...new Map(p.map(s=>[s.page,s])).values()].map(s=>s.features[mode].mean);
   if(v.length>=2)positions.push(median(v));
  }
  if(positions.length>=3)out.set(symbol,median(positions));
 }
 return out;
}
export function pythonPageResiduals(sites,mode,calibration,baselines=calibration?.nr){
 if(!finite(calibration?.ks)||!finite(calibration?.kn)||!(baselines instanceof Map))return null;
 const mc=groupBy(sites.filter(s=>s.kind==='mc'),s=>s.itemId),peaks=[];
 for(const g of mc.values()){
  const vals=g.map(s=>s.features?.[mode]?.mean);
  if(vals.length<3||!vals.every(finite))continue;
  const ordered=vals.slice().sort((a,b)=>a-b),base=(ordered[0]+ordered[1])/2;
  peaks.push(ordered.at(-1)-base);
 }
 if(peaks.length<4)return null;
 const S=Math.min(median(peaks),calibration.ks);
 if(!finite(S)||S<0)return null;
 const nr=sites.filter(s=>s.kind==='nr').map(s=>{
  const f=s.features?.[mode],b=baselines.get(s.symbol);return {...s,f,d1:finite(f?.mean)&&finite(b)?f.mean-b:null,d2:null,d3:null};
 });
 for(const g of groupBy(nr,s=>JSON.stringify([s.itemId,s.slot])).values()){
  const m=median(g.map(s=>s.d1));for(const s of g)if(finite(s.d1)&&finite(m))s.d2=s.d1-m;
 }
 for(const g of groupBy(nr,s=>s.symbol).values()){
  const vals=g.map(s=>s.d2).filter(finite).sort((a,b)=>a-b);if(!vals.length)continue;
  const h=median(vals.slice(0,Math.max(1,Math.floor(vals.length/2)))),shift=Math.max(-.15,Math.min(.15,h));
  for(const s of g)if(finite(s.d2))s.d3=s.d2-shift;
 }
 const vals=nr.map(s=>s.d3).filter(finite),m=median(vals),low=vals.filter(v=>v<m),n=mad(low);
 if(low.length<4||!finite(n))return null;
 return {S,noise:Math.max(.012,n),byKey:new Map(nr.map(s=>[s.key,s]))};
}
function groupRead(choices){
 const selected=choices.filter(c=>c.selected);
 if(choices.some(c=>c.state==='unknown'))return {status:'unreadable',symbol:null,review:true,choices};
 if(selected.length>1)return {status:'multiple',symbol:null,review:true,choices};
 if(choices.some(c=>c.review))return {status:'ambiguous',symbol:null,review:true,choices};
 return {status:selected.length?'single':'blank',symbol:selected[0]?.symbol??null,review:false,choices};
}
export function pythonReadItem(item,prepared){
 const slots=(item.slots??[]).map((g,j)=>{
  const rows=g.choices.map(c=>prepared?.byKey.get(key(item.id,j,c.symbol)));
  const ds=rows.map(s=>s?.d3),fs=rows.map(s=>s?.f);
  const decisions=prepared?pythonDocumentedChoose(fs,ds,prepared.noise,prepared.S):[];
  return groupRead(g.choices.map((c,k)=>({symbol:c.symbol,score:fs[k]?.mean,signal:ds[k],...(decisions[k]??{state:'unknown',review:true,selected:false})})));
 });
 return slots.length===4?interpretGlyphSlots(slots,{numeric:true}):{status:'unreadable',review:true,rawText:null,slots};
}
export function attachPythonStudentShadow(observation,sites,bank,calibrations,page){
 const prepared=new Map(),summary={};
 for(const e of pythonReaders){
  const c=calibrations?.[e.mode],baselines=e.baseline==='key'?c?.nr:pythonPeerBaselines(bank,page,e.mode);
  const p=pythonPageResiduals(sites,e.mode,c,baselines);prepared.set(e.key,p);
  summary[e.key]={items:0,review:0,sites:0,calibrated:0,availablePages:Number(!!p)};
 }
 const items=observation.items.map(i=>{
  if(i.kind!=='nr')return i;
  const audits=[],readings={};
  for(const e of pythonReaders){
   const r=pythonReadItem(i,prepared.get(e.key)),a=summary[e.key];
   a.items++;a.review+=Number(r.review);
   for(const g of r.slots)for(const c of g.choices??[]){a.sites++;a.calibrated+=Number(finite(c.signal));}
   const audit=captureReading(e.name,r,i.slots,false);audit.shadow=true;
   const p=prepared.get(e.key),lookup=new Map(sites.map(s=>[s.key,s]));
   for(const [j,g] of audit.groups.entries())for(const c of g.choices){
    const id=key(i.id,j,c.symbol),s=p?.byKey.get(id),f=lookup.get(id)?.features?.[e.mode];
    c.pythonDisk={mode:e.mode,baseline:e.baseline,mean:f?.mean,median:f?.median,coverage:f?.coverage,sd:f?.sd,quadrant:f?.quadrant,connected:f?.connected,d1:s?.d1,d2:s?.d2,d3:s?.d3,noise:p?.noise,S:p?.S,T:p?Math.max(.20,5*p.noise,.22*p.S):null};
   }
   audits.push(audit);
   readings[e.key]={status:r.status,review:r.review,rawText:r.rawText};
  }
  return {...i,nrStudentAudit:{...i.nrStudentAudit,...readings},bubbleAudit:[...(i.bubbleAudit??[]),...audits]};
 });
 return {observation:{...observation,items},summary};
}
// A label-conditioned key upper-bound control: target NR response excluded
// from the key calibration. This is post-confirmation research, never a
// blind key proposal. MC scale is derived from separately confirmed MCs.
export function auditPythonKeyHeldOut(sites,items,answers){
 const out={items:0,exact:0,incorrect:0,review:0,sites:0,calibrated:0};
 for(const item of items.filter(i=>i.kind==='nr')){
  const c=calibratePythonKey(sites,answers,'local',{excludeItem:item.id});
  const target=sites.filter(s=>s.kind==='mc'||s.itemId===item.id),p=pythonPageResiduals(target,'local',c),grid=item.nrAudit?.grid;
  const proposed=Array.isArray(grid)?{...item,slots:grid.map(g=>({choices:g.map(symbol=>({symbol}))}))}:item,r=pythonReadItem(proposed,p);
  const truth=typeof answers[item.id]==='string'?answers[item.id].trim().padEnd(4,' '):null;
  if(!truth||truth.length!==4)continue;
  out.items++;if(r.review)out.review++;else if(r.rawText===truth)out.exact++;else out.incorrect++;
  for(const g of r.slots)for(const x of g.choices??[]){out.sites++;out.calibrated+=Number(finite(x.signal));}
 }
 return out;
}
