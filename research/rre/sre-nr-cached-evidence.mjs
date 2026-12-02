// RRE-23g: cache immutable reference preprocessing and exact local evidence.
// Cache lifetime is one raster/profile evaluation; no cross-sheet reuse.
function cachedLocalEvidence(f,api,localFrames){
 const images=new Map(),patches=new Map(),enrollment=new Map(),rows=new Map(),counts={grayCalls:0,grayHits:0,referencePatchCalls:0,referencePatchHits:0,enrollmentCalls:0,enrollmentHits:0,slotCalls:0,slotHits:0,bubbleComparisons:0};
 const originalGray=api.gray.toGrayImage,reference=originalGray(f.blank),photo=originalGray(f.photo);images.set(f.blank,reference);images.set(f.photo,photo);counts.grayCalls=2;
 const wrapped={...api,gray:{...api.gray,toGrayImage(im){if(images.has(im)){counts.grayHits++;return images.get(im);}throw Error('cache scope');}},spatial:{...api.spatial,samplePatch(im,m,c,rot){if(im!==reference)return api.spatial.samplePatch(im,m,c,rot);const key=JSON.stringify([m,c.x,c.y,c.radius,rot]);if(patches.has(key)){counts.referencePatchHits++;return patches.get(key);}const p=api.spatial.samplePatch(im,m,c,rot);patches.set(key,p);counts.referencePatchCalls++;return p;}},base:{...api.base,measureNumericalBlankInk(im,m,components){const key='base';if(im!==reference||components!==f.profile.components)throw Error('enrollment scope');if(enrollment.has(key)){counts.enrollmentHits++;return enrollment.get(key).result;}const result=api.base.measureNumericalBlankInk(im,m,components);enrollment.set(key,{result});counts.enrollmentCalls++;return result;}},shadow:{...api.shadow,measureNumericalBlankInk(im,m,components,trace){const key='shadow';if(im!==reference||components!==f.profile.components)throw Error('enrollment scope');if(enrollment.has(key)){counts.enrollmentHits++;const a=enrollment.get(key);a.traces.forEach(trace);return a.result;}const traces=[],result=api.shadow.measureNumericalBlankInk(im,m,components,t=>{traces.push(t);trace(t);});enrollment.set(key,{result,traces});counts.enrollmentCalls++;return result;}}};
 const slotIds=f.profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items.flatMap(i=>i.slots.map(s=>s.id)));
 const key=(id,xy)=>JSON.stringify([id,...xy]);
 function evaluate(nodes){
  const pending=new Set(),miss=nodes.map(node=>Object.fromEntries(slotIds.filter(id=>node[id]).flatMap(id=>{const k=key(id,node[id]);if(rows.has(k)||pending.has(k)){counts.slotHits++;return [];}pending.add(k);counts.slotCalls++;return [[id,node[id]]];})));
  const batch=localFrames(f,wrapped,miss);counts.bubbleComparisons+=batch.counts.poseBubbleParity;
  batch.frames.forEach((frame,i)=>frame.forEach(item=>item.forEach(r=>{if(r)rows.set(key(r.id,miss[i][r.id]),r);})));
  const frames=nodes.map(node=>batch.items.map(item=>item.slots.map(s=>node[s.id]?rows.get(key(s.id,node[s.id])):null)));
  if(frames.some(frame=>frame.some(a=>a.some(x=>x===undefined))))throw Error('missing cached row');
  return {...batch,frames};
 }
 return {evaluate,counts};
}
function instrumentSpatialCache(source){
 const a='export function completionFeatures(patch, reference, strip, nr) {',b='  const blank = reference && normalize(reference, strip);',c='  const ref = blank ? filtered(blank.ink) : new Float32Array(size);\n  const wide = blank ? filtered(ref, true) : ref;\n  const paper = disk.filter(i => ref[i] < .035);\n  const strictPaper = disk.filter(i => wide[i] < .06);';
 for(const x of [a,b,c])if(source.split(x).length!==2)throw Error('spatial cache contract');
 return source.replace(a,`const preparedReference = new WeakMap();
const cacheStats={calls:0,hits:0,misses:0};
export function completionFeatures(patch, reference, strip, nr) {`).replace(b,'  cacheStats.calls++;').replace(c,`  const key=strip.join(',');
  let prep=reference&&preparedReference.get(reference)?.get(key);
  if(prep)cacheStats.hits++;
  else {
    cacheStats.misses++;
    const blank=reference&&normalize(reference,strip);
    const ref=blank?filtered(blank.ink):new Float32Array(size);
    const wide=blank?filtered(ref,true):ref;
    prep={ref,wide,paper:disk.filter(i=>ref[i]<.035),strictPaper:disk.filter(i=>wide[i]<.06),raw:reference?rawCoreInk(reference):-1};
    if(reference){let byStrip=preparedReference.get(reference);if(!byStrip){byStrip=new Map();preparedReference.set(reference,byStrip);}byStrip.set(key,prep);}
  }
  const {ref,wide,paper,strictPaper}=prep;`).replace('reference ? rawCoreInk(reference) : -1,','prep.raw,');
}
export {cachedLocalEvidence,instrumentSpatialCache};
