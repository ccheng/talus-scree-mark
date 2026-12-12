// Key-only experimental scalar calibration, never authorizes a key.
import {toGrayImage} from './omr-image.js';
import {buildApertureGeometry,integrateApertures,decideApertureGroup} from './scanner-aperture-shadow-v20.js';
import {relativeApertureGroup} from './scanner-aperture-v22.js';
import {interpretGlyphSlots} from './scanner-glyph-ocr-shadow-v19.js';
const finite=Number.isFinite,key=(id,j,s)=>JSON.stringify([id,j,s]);
const median=a=>{const b=a.slice().sort((x,y)=>x-y),j=Math.floor(b.length/2);return b.length%2?b[j]:(b[j-1]+b[j])/2;};
export const keyReaders=Object.freeze(['keyWhole85','keyWhole100','keyWhole115','keyRelative115']);
// Each witness is a distinct independently classified blank position in
// this key, not a student bubble. Exclude target and unstable print.
export function keySymbolDelta(target,sites,engine){
 const a=target.measure?.values?.[engine];if(!a||!finite(a.ink))return null;
 const raw={raw:a.ink,factor:a.factor,area:a.area,signal:null,source:'uncalibrated'};
 const peers=sites.filter(w=>w.key!==target.key&&w.symbol===target.symbol&&w.blank===true&&finite(w.radius)&&finite(target.radius)&&target.radius>0&&w.radius/target.radius>=.85&&w.radius/target.radius<=1.18)
  .filter(w=>{const b=w.measure?.values?.[engine];return b&&[b.ink,b.area,b.factor,a.area,a.factor].every(finite)&&Math.abs(a.factor-b.factor)<=.035&&Math.abs(a.area-b.area)<=.07;});
 const unique=[...new Map(peers.map(w=>[w.key,w])).values()];
 if(unique.length<3)return raw;
 const m=median(unique.map(w=>w.measure.values[engine].ink)),near=unique.filter(w=>Math.abs(w.measure.values[engine].ink-m)<=.055);
 if(near.length<3||near.length<.65*unique.length||new Set(near.map(w=>w.itemId+':'+w.slot)).size<3)return raw;
 const vals=near.map(w=>w.measure.values[engine].ink),spread=Math.max(...vals)-Math.min(...vals);
 if(spread>.10)return raw;
 const baseline=median(vals);return {...raw,baseline,spread,signal:a.ink-baseline,source:'key-same-symbol',positions:near.length};
}
export function keyShadowFromSites(items,sites){
 const byKey=new Map(sites.map(s=>[s.key,s]));
 return items.filter(i=>i.kind==='nr').map(item=>{
  const grid=item.nrAudit?.grid??[],readings={};
  for(const name of keyReaders){
   const factor=name==='keyWhole85'?85:name==='keyWhole100'?100:115,engine='aperture'+factor+'Whole';
   const slots=grid.map((g,j)=>{
    const measured=g.map(symbol=>({symbol,delta:keySymbolDelta(byKey.get(key(item.id,j,symbol))??{},sites,engine)}));
    const base=decideApertureGroup(measured.map(c=>({symbol:c.symbol,signal:c.delta?.signal??null})));
    const decision=name==='keyRelative115'?relativeApertureGroup(measured):base;
    return {...decision,choices:measured.map(c=>({symbol:c.symbol,signal:c.delta?.signal??null}))};
   });
   readings[name]=slots.length===4?interpretGlyphSlots(slots,{numeric:true}):{status:'unreadable',review:true,rawText:null,slots};
  }
  return {id:item.id,readings};
 });
}
export function measureKeyShadow(image,geometry,matrix,items){
 if(geometry?.authorization!=='geometry-proposal-only'||!matrix)return [];
 const components=['mc','nr'].flatMap(kind=>(geometry[kind]?.blocks??[]).map(b=>({...b,kind})));
 const g=buildApertureGeometry(image,{components},matrix),gray=toGrayImage(image),byItem=new Map(items.map(i=>[i.id,i]));
 const sites=g.sites.filter(s=>s.kind==='nr').map(s=>{
  const item=byItem.get(s.itemId),state=item?.nrAudit?.recoveredMask?.slots?.[s.slot]?.choices?.find(c=>c.symbol===s.symbol)?.state;
  const safe=finite(s.cap)&&finite(s.ratio)&&!g.sites.some(n=>n!==s&&Math.hypot(n.x-s.x,n.y-s.y)<Math.max(2*s.cap*s.radius,s.cap*s.radius+1.08*n.radius));
  return {key:s.key,itemId:s.itemId,slot:s.slot,symbol:s.symbol,radius:s.radius,blank:state==='unfilled',measure:safe?integrateApertures(gray,s,g.sites,s.cap):null};
 });
 return keyShadowFromSites(items,sites);
}
// Only after teacher confirmation; no reference answer is available to the
// measurement or classifier, and no answer identity leaves diagnostics.
export function auditKeyShadow(proposals,answers){
 const out=Object.fromEntries(keyReaders.map(n=>[n,{items:0,exact:0,incorrect:0,review:0,sites:0,calibrated:0}]));
 for(const p of proposals){
  const truth=typeof answers[p.id]==='string'?answers[p.id].trim().padEnd(4,' '):null;if(!truth||truth.length!==4)continue;
  for(const n of keyReaders){const a=out[n],r=p.readings[n];a.items++;
   if(!r||r.review)a.review++;else if(r.rawText===truth)a.exact++;else a.incorrect++;
   for(const s of r?.slots??[])for(const c of s.choices??[]){a.sites++;a.calibrated+=Number(finite(c.signal));}
  }
 }
 return out;
}
