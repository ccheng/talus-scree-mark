// v19 research: generalized glyph crops, independent OCR and ink observations.
import {grayAt,toGrayImage} from './omr-image.js';
import {observeBubble,scannerNumericalSourceItems} from './marks-d9jk2.js';
import {captureReading} from './scanner-bubble-audit.js';
const I=[1,0,0,0,1,0,0,0,1],finite=Number.isFinite,clamp=x=>Math.max(0,Math.min(1,x));
export const glyphAlphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const glyphCropModes=Object.freeze(['circle','interior']);
const validGlyph=s=>typeof s==='string'&&/^[A-Z0-9.]$/.test(s);
const score=v=>finite(v)&&v>=0&&v<=1?v:null;
export function glyphCrop(gray,region,mode,size=64){
 if(!glyphCropModes.includes(mode)||!Number.isInteger(size)||size<16||size>96||![region?.x,region?.y,region?.radius].every(finite)||region.radius<2.5)return null;
 const pixels=new Uint8Array(size*size);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=(2*(i+.5)/size-1)*1.16,y=(2*(j+.5)/size-1)*1.16,r=Math.hypot(x,y);
  if(r>1.15){pixels[j*size+i]=255;continue;}
  const ink=grayAt(gray,region.x+x*region.radius,region.y+y*region.radius);
  if(!finite(ink))return null;
  // No glyph-specific shape: smoothly suppress ring and outer paper.
  const t=clamp((.95-r)/.19),w=mode==='circle'?1:t*t*(3-2*t);
  pixels[j*size+i]=Math.round(255-w*(255-ink));
 }
 return {pixels,width:size,height:size};
}
export function glyphEvidence(expected,result){
 const glyph=typeof result?.glyph==='string'&&/^[A-Za-z0-9.]$/.test(result.glyph)?result.glyph:null;
 const confidence=score(result?.score);
 return {glyph,status:result?.status==='empty'?'empty':glyph?(glyph===expected?'match':'other-symbol'):'other',score:confidence};
}
export function reliablePrintedGlyph(site){
 const a=site?.ocr?.interior,b=site?.ocr?.circle;
 return a?.status==='match'&&a.score>=.80&&!(b?.status==='other-symbol'&&b.score>=.80);
}
const med=a=>{const b=[...a].sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length%2?b[j]:(b[j-1]+b[j])/2;};
export function glyphWitnessMeasurement(target,sites){
 if(!finite(target.raw)||!finite(target.radius)||target.radius<=0)return null;
 const peers=[...new Map(sites.filter(s=>s!==target&&s.slotId!==target.slotId&&s.symbol===target.symbol&&reliablePrintedGlyph(s)&&finite(s.raw)&&s.raw<=.72&&finite(s.one)&&s.one<=.105&&s.radius/target.radius>=.75&&s.radius/target.radius<=1.34).map(s=>[s.slotId,s])).values()];
 if(peers.length<3)return null;
 const vals=peers.map(s=>s.raw),baseline=med(vals),spread=Math.max(...vals)-Math.min(...vals);
 if(spread>.15||baseline>.72)return null;
 return {signal:clamp((target.raw-baseline)/(1-baseline)),baseline,witnesses:peers.length};
}
function decideGroup(choices){
 if(!choices.length||choices.some(c=>!finite(c.signal)))return {status:'unreadable',symbol:null,review:true,choices};
 const ranked=[...choices].sort((a,b)=>b.signal-a.signal),h=ranked[0],l=ranked[1]?.signal??0;
 if(l>=.265)return {status:'multiple',symbol:null,review:true,choices};
 if(h.signal<=.105)return {status:'blank',symbol:null,review:false,choices};
 if(h.signal>=.265&&l<=.144&&h.signal-l>=.15)return {status:'single',symbol:h.symbol,review:false,choices};
 return {status:'ambiguous',symbol:null,review:true,choices};
}
export function ocrInkGroup(sites){
 // OCR never promotes an unreadable glyph to a positive mark. Both ink
 // measurements must support a positive; OCR can only corroborate a low-ink rival.
 const choices=sites.map(s=>{
  let signal=null;
  if([s.one,s.residual,s.mask].every(finite)){
   const low=s.one<=.105&&s.residual<=.105;
   if(low&&s.mask>.144&&reliablePrintedGlyph(s))signal=Math.max(s.one,s.residual);
   else if(low&&s.mask<=.144)signal=Math.max(s.one,s.residual);
   else if(s.one>=.265&&s.residual>=.265)signal=Math.min(s.one,s.residual);
   else signal=Math.max(s.one,s.residual,s.mask);
   // An unsupported mask-only positive remains ambiguous, not an answer.
   if(signal>=.265&&!(s.one>=.265&&s.residual>=.265))signal=null;
  }
  return {symbol:s.symbol,signal};
 });
 return decideGroup(choices);
}
export function interpretGlyphSlots(slots,{numeric=false}={}){
 const issue=['unreadable','multiple','ambiguous'].find(k=>slots.some(s=>s.status===k));
 if(issue)return {status:issue,rawText:null,review:true,slots};
 const rawText=slots.map(s=>s.symbol??' ').join(''),blank=!rawText.trim();
 const review=!blank&&numeric&&!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(rawText);
 return {status:review?'ambiguous':blank?'blank':'single',rawText:review?null:rawText,review,slots};
}
function bySymbol(group,symbol){return group?.choices?.find(c=>c.symbol===symbol);}
function reading(observation,engine,j,symbol){const c=bySymbol(observation.bubbleAudit?.find(e=>e.engine===engine)?.groups[j],symbol);return score(c?.signal??c?.score);}
const projection=r=>({status:r.status,rawText:r.rawText,review:r.review});
function evidenceRow(item,r,engine,sites){
 const e=captureReading(engine,r,item.slots,false);e.shadow=true;
 for(let j=0;j<e.groups.length;j++)for(const c of e.groups[j].choices){
  const s=sites.find(v=>v.itemId===item.id&&v.slot===j&&v.symbol===c.symbol);
  if(s){c.glyphOcr=s.ocr;c.glyphRawInk=s.raw;c.glyphWitnessBaseline=s.witness?.baseline??null;c.glyphWitnessCount=s.witness?.witnesses??null;}
 }
 return e;
}
export function makePageGlyphSites(image,profile,observation){
 const gray=toGrayImage(image),source=scannerNumericalSourceItems(profile.components.flatMap(b=>b.items),observation.items),byId=new Map(observation.items.map(o=>[o.id,o])),sites=[];
 for(const item of source)for(const [j,slot] of item.slots.entries())for(const c of slot.choices){
  if(!validGlyph(c.symbol))continue;
  const o=byId.get(item.id),raw=observeBubble(gray,I,c).score;
  sites.push({itemId:item.id,slot:j,slotId:item.id+':'+j,symbol:c.symbol,radius:c.radius,raw:score(raw),one:reading(o,'nr-one-pass',j,c.symbol),residual:reading(o,'nr-residual',j,c.symbol),mask:reading(o,'nr-glyph-mask',j,c.symbol),crops:Object.fromEntries(glyphCropModes.map(mode=>[mode,glyphCrop(gray,c,mode)]))});
 }
 return sites;
}
export function attachGlyphShadow(observation,sites){
 for(const s of sites)s.witness=glyphWitnessMeasurement(s,sites);
 return {...observation,items:observation.items.map(item=>{
  if(item.kind!=='nr')return item;
  const local=sites.filter(s=>s.itemId===item.id);
  if(!local.length||!item.slots?.length||item.slots.some((slot,j)=>slot.choices?.length!==local.filter(s=>s.slot===j).length))return item;
  const groups=item.slots.map((_,j)=>local.filter(s=>s.slot===j));
  const witness=interpretGlyphSlots(groups.map(g=>decideGroup(g.map(s=>({symbol:s.symbol,signal:s.witness?.signal??null})))),{numeric:true});
  const combined=interpretGlyphSlots(groups.map(ocrInkGroup),{numeric:true});
  return {...item,nrStudentAudit:{...item.nrStudentAudit,ocrWitness:projection(witness),ocrInk:projection(combined)},bubbleAudit:[...(item.bubbleAudit??[]),evidenceRow(item,witness,'nr-ocr-witness',local),evidenceRow(item,combined,'nr-ocr-ink',local)]};
 })};
}
export function glyphSummary(sites){
 const bins=['low','high','intermediate','unknown'],out={sites:sites.length,cohortAvailable:sites.filter(s=>s.witness).length,readers:{}};
 for(const mode of glyphCropModes){
  const data={};for(const bin of bins)data[bin]={total:0,match:0,other:0,empty:0,strongMatch:0,unavailable:0};
  for(const s of sites){const bin=!finite(s.one)?'unknown':s.one<=.105?'low':s.one>=.45?'high':'intermediate',v=s.ocr?.[mode],a=data[bin];a.total++;if(!v){a.unavailable++;continue;}a[v.status==='match'?'match':v.status==='empty'?'empty':'other']++;a.strongMatch+=Number(v.status==='match'&&v.score>=.80);}
  out.readers[mode]=data;
 }
 return out;
}
