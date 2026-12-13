// v28 blind cross-layout calibration. No answers or reference labels enter this module.
import {toGrayImage} from './omr-image.js';
import {project} from './projective.js';
import {pythonDiskFeatures,refineKeyNrRing} from './marks-d9jk2.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
const finite=Number.isFinite,I=[1,0,0,0,1,0,0,0,1],key=(id,j,s)=>JSON.stringify([id,j,s]),position=s=>JSON.stringify([s.itemId,s.slot]);
const modes=['small','large'],fields=['mean','coverage','connected','median'],limits={mean:.075,coverage:.13,connected:.13,median:.12};
const median=a=>{const b=a.filter(finite).sort((x,y)=>x-y);return b.length?(b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2:null;};
const group=(a,fn)=>{const m=new Map();for(const x of a){const k=fn(x),g=m.get(k)??[];g.push(x);m.set(k,g);}return m;};
const valid=f=>!!f&&fields.every(k=>finite(f[k])&&f[k]>=0&&f[k]<=1);
const distance=(a,b)=>Math.max(...fields.map(k=>Math.abs(a[k]-b[k])/limits[k]));
const center=a=>Object.fromEntries(fields.map(k=>[k,median(a.map(v=>v[k]))]));
const state=(i,j,s)=>i?.nrAudit?.recoveredMask?.slots?.[j]?.choices?.find(c=>c.symbol===s)?.state??'unknown';
export const v28KeyNames=['transferGlobal','transferGlyph'];
function sample(image,sites){
 const gray=toGrayImage(image);
 return sites.map(s=>{
  const {p,r,allowed,...out}=s,features={small:null,large:null};
  if(!allowed||!p||![p.x,p.y,r].every(finite)||r<4.6)return {...out,features};
  const cap=Math.min(p.x,p.y,gray.width-1-p.x,gray.height-1-p.y,...sites.filter(n=>n!==s&&n.p).map(n=>.44*Math.hypot(n.p.x-p.x,n.p.y-p.y)));
  if(cap<.75*r)return {...out,features};
  for(const [m,f] of [['small',.55],['large',.75]])features[m]=pythonDiskFeatures(gray,{...p,radius:f*r,symbol:s.symbol});
  return {...out,features};
 });
}
export function collectV28StudentTransfer(image,o,page,stats=null){
 if(o?.status!=='read'||o.registration?.status!=='registered')return [];
 const sites=[];
 if(stats)for(const i of o.items??[]){if(i.kind!=='nr')continue;stats.items++;if(i.review===false&&['single','blank'].includes(i.status)&&typeof i.rawText==='string'&&i.rawText.length===4)stats.decisive++;else stats.review++;}
 for(const i of o.items??[])for(const [j,g] of (i.kind==='mc'?[i]:i.slots??[]).entries())for(const c of g.choices??[]){
  const e=c.evidence,p=e?.source,r=e?.sourceRadius;
  const negative=i.kind==='nr'&&i.review===false&&['single','blank'].includes(i.status)&&typeof i.rawText==='string'&&i.rawText.length===4&&i.rawText[j]!==c.symbol;
  if(stats&&negative){stats.negativeChoices++;if(e?.choiceObservable===true&&i.recognitionTrace?.unobservable!==true)stats.observableChoices++;if(!p||![p.x,p.y,r].every(finite)||r<4.6)stats.missingGeometry++;}
  sites.push({key:key(i.id,j,c.symbol),itemId:i.id,slot:j,symbol:c.symbol,kind:i.kind,page,p,r,allowed:negative&&e?.choiceObservable===true&&i.recognitionTrace?.unobservable!==true});
 }
 const accepted=sample(image,sites).filter(s=>s.kind==='nr'&&modes.every(m=>valid(s.features[m])));if(stats)stats.sampledSites+=accepted.length;return accepted;
}
export function collectV28KeyTransfer(image,geometry,matrix,sharedGray=null){
 if(geometry?.authorization!=='geometry-proposal-only'||!matrix)return [];
 const gray=sharedGray??toGrayImage(image),sites=[];
 for(const kind of ['mc','nr'])for(const b of geometry[kind]?.blocks??[])for(const i of b.items??[])for(const [j,g] of (kind==='mc'?[i]:i.slots??[]).entries())for(const c of g.choices??[]){
  const p=project(matrix,c.x,c.y),e=project(matrix,c.x+c.radius,c.y),r=p&&e?Math.hypot(p.x-e.x,p.y-e.y):null;
  let allowed=kind==='nr'&&!!p&&finite(r)&&r>=4.6&&c.provenance==='measured';
  if(kind==='nr'&&p&&finite(r)&&r>=4.6&&c.provenance==='fitted'){
   const f=refineKeyNrRing(gray,I,{...p,radius:r,symbol:c.symbol});allowed=!!f.region&&finite(f.shift)&&f.shift<=.18*r&&finite(f.edgeRms)&&f.edgeRms<=.09&&finite(f.outerRadius)&&Math.abs(f.outerRadius/r-1)<=.20;
  }
  sites.push({key:key(i.id,j,c.symbol),itemId:i.id,slot:j,symbol:c.symbol,kind,p,r,allowed});
 }
 return sample(image,sites).filter(s=>s.kind==='nr');
}
// Equal position weight; repeated scans of one position cannot manufacture
// cross-position support. Negative primary decisions are not teacher labels.
export function transferWitnesses(rows,mode){
 const out=new Map();
 for(const [symbol,g] of group(rows.filter(s=>valid(s.features?.[mode])&&s.features[mode].mean<=.65&&s.features[mode].coverage<=.60),s=>s.symbol)){
  const ps=[];
  for(const p of group(g,s=>s.key).values()){
   const a=[...new Map(p.map(s=>[s.page,s])).values()].map(s=>s.features[mode]).sort((a,b)=>a.mean-b.mean);
   if(a.length<3)continue;const c=a.slice(0,3).map(h=>a.filter(f=>distance(h,f)<=1)).sort((a,b)=>b.length-a.length)[0];
   if(c.length>=3&&c.length>=.6*a.length)ps.push(center(c));
  }
  if(ps.length<2)continue;const c=ps.map(h=>ps.filter(f=>distance(h,f)<=1)).sort((a,b)=>b.length-a.length)[0];
  if(c.length>=2&&c.length>=.67*ps.length)out.set(symbol,{features:center(c),positions:c.length});
 }
 return out;
}
// Robust affine transfer across distinct glyphs, and optional residual
// offset from OTHER key slots of the target glyph. Exclude the target
// position in both stages, including the negative controls.
export function transferPrediction(target,controls,witnesses,mode,glyphSpecific,trace=null){
 const fail=reason=>{if(trace)trace[reason]=(trace[reason]??0)+1;return null;};
 const student=witnesses.get(target.symbol)?.features;if(!student)return fail('missing-witness');
 const eligible=controls.filter(s=>position(s)!==position(target)&&valid(s.features?.[mode])&&witnesses.has(s.symbol));
 const by=group(eligible.filter(s=>s.symbol!==target.symbol),s=>s.symbol);
 if(by.size<6||new Set(eligible.map(position)).size<4)return fail('insufficient-controls');
 const pairs=[...by].map(([symbol,g])=>({x:witnesses.get(symbol).features,y:center(g.map(s=>s.features[mode]))}));
 const pred={};
 for(const k of fields){
  const xs=pairs.map(p=>p.x[k]);if(student[k]<Math.min(...xs)-limits[k]||student[k]>Math.max(...xs)+limits[k])return fail('extrapolation');
  const slopes=[];for(let a=0;a<pairs.length;a++)for(let b=a+1;b<pairs.length;b++){const dx=pairs[b].x[k]-pairs[a].x[k];if(Math.abs(dx)>=.035)slopes.push((pairs[b].y[k]-pairs[a].y[k])/dx);}
  const slope=slopes.length>=4?median(slopes):1;
  if(!finite(slope)||slope<.45||slope>2.2)return fail('slope');
  const intercept=median(pairs.map(p=>p.y[k]-slope*p.x[k]));
  let y=slope*student[k]+intercept;
  const same=eligible.filter(s=>s.symbol===target.symbol);
  if(glyphSpecific&&same.length){const offset=median(same.map(s=>s.features[mode][k]-y));if(Math.abs(offset)>2*limits[k])return fail('glyph-offset');y+=offset;}
  if(y<-.05||y>1.05)return fail('range');pred[k]=Math.max(0,Math.min(1,y));
 }
 return pred;
}
function assess(target,controls,banks,glyphSpecific){
 const scores=modes.map(m=>{const p=transferPrediction(target,controls,banks[m],m,glyphSpecific),f=target.features?.[m];return p&&valid(f)?distance(p,f):null;});
 return scores.every(finite)?Math.max(...scores):null;
}
export function validateTransfer(neg,pos,banks,glyphSpecific){
 const n=neg.map(s=>assess(s,neg,banks,glyphSpecific)),p=pos.map(s=>assess(s,neg,banks,glyphSpecific));
 const eligible=n.filter(finite),positives=p.filter(finite),match=eligible.filter(x=>x<=1).length,falseNegative=positives.filter(x=>x<=1).length;
 const pass=eligible.length>=24&&eligible.length>=.8*neg.length&&match>=.95*eligible.length&&positives.length>=4&&positives.length>=.7*pos.length&&falseNegative===0;
 return {pass,negativeTested:eligible.length,negativeMatched:match,positiveTested:positives.length,positiveMisclassified:falseNegative,maxNegativeError:eligible.length?Math.max(...eligible):null};
}
export function blindV28Key(keySites,studentSites,items){
 const map=new Map(items.map(i=>[i.id,i])),rows=keySites.map(s=>({...s,state:state(map.get(s.itemId),s.slot,s.symbol)}));
 const neg=rows.filter(s=>s.state==='unfilled'),pos=rows.filter(s=>s.state==='filled'),unknown=rows.filter(s=>s.state==='unknown'),banks=Object.fromEntries(modes.map(m=>[m,transferWitnesses(studentSites,m)])),lookup=new Map(rows.map(s=>[s.key,s]));
 const validation=Object.fromEntries(v28KeyNames.map((n,j)=>[n,validateTransfer(neg,pos,banks,!!j)]));
 const summary={studentSites:studentSites.length,studentPages:new Set(studentSites.map(s=>s.page)).size,smallGlyphs:banks.small.size,largeGlyphs:banks.large.size,keySites:rows.length,unknownSites:unknown.length,validation,unknownPredicted:{},unknownRecovered:{}};
 const decisions={};for(const [j,n] of v28KeyNames.entries()){
  const a=unknown.map(s=>[s.key,assess(s,neg,banks,!!j)]);summary.unknownPredicted[n]=a.filter(([,v])=>finite(v)).length;
  decisions[n]=new Set(a.filter(([,v])=>validation[n].pass&&finite(v)&&v<=1).map(([k])=>k));summary.unknownRecovered[n]=decisions[n].size;
 }
 const proposals=items.filter(i=>i.kind==='nr').map(i=>({id:i.id,readings:Object.fromEntries(v28KeyNames.map(n=>{
  const slots=(i.nrAudit?.grid??[]).map((g,j)=>{const choices=g.map(symbol=>{const k=key(i.id,j,symbol),s=lookup.get(k);return {symbol,state:decisions[n].has(k)?'unfilled':state(i,j,symbol),measured:modes.every(m=>valid(s?.features?.[m]))};});
   const f=choices.filter(c=>c.state==='filled'),u=choices.some(c=>!['filled','unfilled'].includes(c.state)),status=f.length>1?'multiple':u?'ambiguous':f.length?'single':'blank';return {choices,status,symbol:status==='single'?f[0].symbol:null,review:!['single','blank'].includes(status)};});
  return [n,slots.length===4?interpretGlyphSlots(slots,{numeric:true}):{status:'unreadable',review:true,rawText:null,slots}];
 }))}));
 return {proposals,summary};
}

// A lower-dimensional shadow fit: equal glyph weight, leave target slot
// and target glyph out of training. Validate both apertures, same limits,
// held-out negative coverage, and every measured positive control.
export function additiveTransferPrediction(target,controls,witnesses,mode){
 const x=witnesses.get(target.symbol)?.features;
 if(!valid(x))return null;
 const eligible=controls.filter(s=>position(s)!==position(target)&&s.symbol!==target.symbol&&valid(s.features?.[mode])&&valid(witnesses.get(s.symbol)?.features));
 const by=group(eligible,s=>s.symbol);
 if(by.size<6||new Set(eligible.map(position)).size<4)return null;
 const pairs=[...by].map(([symbol,g])=>({x:witnesses.get(symbol).features,y:center(g.map(s=>s.features[mode]))}));
 const pred={};
 for(const k of fields){
  const xs=pairs.map(p=>p.x[k]);
  if(x[k]<Math.min(...xs)-limits[k]||x[k]>Math.max(...xs)+limits[k])return null;
  const offsets=pairs.map(p=>p.y[k]-p.x[k]),offset=median(offsets),y=x[k]+offset;
  if(!finite(offset)||Math.abs(offset)>.35||y<-.05||y>1.05)return null;
  pred[k]=Math.max(0,Math.min(1,y));
 }
 return pred;
}
export function auditV42Transfer(keySites,studentSites,items){
 const map=new Map(items.map(i=>[i.id,i])),rows=keySites.map(s=>({...s,state:state(map.get(s.itemId),s.slot,s.symbol)}));
 const neg=rows.filter(s=>s.state==='unfilled'),pos=rows.filter(s=>s.state==='filled'),unknown=rows.filter(s=>s.state==='unknown');
 const banks=Object.fromEntries(modes.map(m=>[m,transferWitnesses(studentSites,m)]));
 const trace={global:{},glyph:{}};
 for(const s of rows)for(const m of modes){transferPrediction(s,neg,banks[m],m,false,trace.global);transferPrediction(s,neg,banks[m],m,true,trace.glyph);}
 const score=s=>{
  const a=modes.map(m=>{const p=additiveTransferPrediction(s,neg,banks[m],m),f=s.features?.[m];return p&&valid(f)?distance(p,f):null;});
  return a.every(finite)?Math.max(...a):null;
 };
 const n=neg.map(score).filter(finite),p=pos.map(score).filter(finite),matched=n.filter(v=>v<=1).length,fp=p.filter(v=>v<=1).length;
 const pass=n.length>=24&&n.length>=.8*neg.length&&matched>=.95*n.length&&p.length===pos.length&&p.length>=4&&fp===0;
 const proposals=unknown.map(s=>{const v=score(s);return {...s,predicted:finite(v),candidate:pass&&finite(v)&&v<=1};});
 return {trace,validation:{negativeTested:n.length,negativeMatched:matched,positiveTested:p.length,positiveMisclassified:fp,pass,maxNegativeError:n.length?Math.max(...n):null},proposals,unknownPredicted:proposals.filter(s=>s.predicted).length,unknownRecovered:proposals.filter(s=>s.candidate).length};
}
export function auditV42TransferTruth(v,answers){
 const out={candidates:0,trueNegative:0,falseNegative:0,unverified:0};
 for(const s of v?.proposals??[]){if(!s.candidate)continue;out.candidates++;const a=typeof answers[s.itemId]==='string'?answers[s.itemId].trim().padEnd(4,' '):null;if(!a||a.length!==4)out.unverified++;else out[a[s.slot]===s.symbol?'falseNegative':'trueNegative']++;}
 return out;
}

export function auditV28Key(proposals,answers){
 const out=Object.fromEntries(v28KeyNames.map(n=>[n,{items:0,exact:0,incorrect:0,review:0,sites:0,measured:0,tp:0,tn:0,fp:0,fn:0,unknownPositive:0,unknownNegative:0}]));
 for(const p of proposals){const raw=answers[p.id],truth=typeof raw==='string'?raw.trim().padEnd(4,' '):null;if(!truth||truth.length!==4)continue;
  for(const n of v28KeyNames){const r=p.readings[n],a=out[n];a.items++;if(r.review)a.review++;else if(r.rawText===truth)a.exact++;else a.incorrect++;
   for(const [j,g] of (r.slots??[]).entries())for(const c of g.choices??[]){a.sites++;a.measured+=Number(c.measured);const pos=truth[j]===c.symbol;a[c.state==='filled'?(pos?'tp':'fp'):c.state==='unfilled'?(pos?'fn':'tn'):pos?'unknownPositive':'unknownNegative']++;}
  }
 }
 return out;
}
