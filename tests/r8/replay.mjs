// Replay the archived R8g actual native observations, not redrawn data.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {featurePool,selectPool,affineScore} from '../../app/src/r8/arbitration.js';
import {representation,minimumAssignment} from '../../app/src/r8/association.js';
const dir=process.argv[2],all=readdirSync(dir,{recursive:true}),find=name=>{const hits=all.filter(p=>p.split('/').at(-1)===name);assert.equal(hits.length,1,name);return join(dir,hits[0]);};
const read=p=>JSON.parse(readFileSync(p,'utf8')),pages=read(find('r8g-tokens.json')),vectors=read(find('r8g-vectors.json')),plans=read(find('r8g-plan.json')),model=read(new URL('../../app/assets/r8/group.json',import.meta.url));
function pgm(path,scale){
 const data=readFileSync(path),text=data.subarray(0,128).toString('ascii'),m=/^P5\s+(\d+)\s+(\d+)\s+255\s/.exec(text);assert(m,path);const width=Number(m[1]),height=Number(m[2]),pixels=data.subarray(m[0].length);assert.equal(pixels.length,width*height);return {width,height,pixels,scale};
}
const equivalent=(a,b)=>{
 if(a.kind!==b.kind||a.points.length!==b.points.length)return false;
 const d=a.points.map(p=>b.points.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])));
 return minimumAssignment(d).every(([i,j])=>d[i][j]<=Math.max(1.25,.65*b.points[j][2]));
};
const trace=[];let offset=0,featureMax=0,selectionMismatch=0,vectorCount=0;
for(const p of pages.filter(p=>p.split==='qualification')){
 const pool=featurePool({nativeGroups:p.nativeGroups,r4Groups:p.r4Groups,tokens:p.tokens,glyphObservations:p.glyphObservations,raster:pgm(find(p.rasterFile),p.rasterScale)});
 for(const g of pool){
  const expected=vectors.vectors[offset++];assert(expected,'Unexpected native candidate');assert.equal(g.kind,expected.kind,JSON.stringify({family:p.family,vectorIndex:offset-1,origin:g.origin,points:g.points,expectedFeatureHead:expected.x.slice(0,8),actualFeatureHead:g.geom.slice(0,8)}));
  const x=[...g.geom,...g.context];assert.equal(x.length,expected.x.length);
  featureMax=Math.max(featureMax,...x.map((v,i)=>Math.abs(v-expected.x[i])));vectorCount++;
 }
}
assert.equal(offset,vectors.vectors.length,'Candidate count differs from archive');
for(const p of pages.filter(p=>plans.some(q=>q.family===p.family))){
 const pool=featurePool({nativeGroups:p.nativeGroups,r4Groups:p.r4Groups,tokens:p.tokens,glyphObservations:p.glyphObservations,raster:pgm(find(p.rasterFile),p.rasterScale)}),z=selectPool(pool,model),expected=plans.find(q=>q.family===p.family);
 assert(z.optimal,'Search budget: '+p.family);
 const native=[...p.nativeGroups.map(g=>({...g,origin:'native'})),...p.r4Groups.map(g=>({...g,origin:'r4'}))],actual=representation(z.selected,native,p.tokens,p.locks).groups;
 // Different equivalent lattice seeds are allowed only when every physical
 // structure associates one-to-one at the same original tolerance.
 const used=new Set();let missed=0;for(const g of actual){const choices=expected.groups.flatMap((b,i)=>used.has(i)?[]:equivalent(g,b)?[i]:[]);if(choices.length!==1)missed++;else used.add(choices[0]);}
 if(process.argv[3])trace.push({family:p.family,pool:pool.map(g=>({kind:g.kind,points:g.points,origin:g.origin,id:g.id,eligible:g.eligible,score:affineScore([...g.geom,...g.context],model.affine[g.kind]),features:[...g.geom,...g.context]})),indices:z.indices,weights:z.weights,associated:actual,matched:used.size});
 if(missed||used.size!==expected.groups.length){selectionMismatch++;console.log('R8_REPLAY_DIFFERENCE',JSON.stringify({family:p.family,actual:actual.length,expected:expected.groups.length,missed,matched:used.size}));}
}
console.log('R8_REPLAY',JSON.stringify({photos:plans.length,vectorCount,featureMax,selectionMismatch}));
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(trace));
assert(featureMax<1e-7,'Frozen feature extraction drift');
assert.equal(selectionMismatch,0,'Frozen physical selection drift');
