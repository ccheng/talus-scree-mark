// Stable reference replay is a separate gate; the old replay is never
// relabelled a success. Match structures and representations one-to-one.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {featurePool,selectPool,affineScore,candidateConflict} from '../../app/src/r8/arbitration.js';
import {representation,minimumAssignment} from '../../app/src/r8/association.js';
const [dir,stableDir]=process.argv.slice(2);
const find=(d,n)=>{const a=readdirSync(d,{recursive:true}).filter(p=>p.split('/').at(-1)===n);assert.equal(a.length,1,n);return join(d,a[0]);};
const read=p=>JSON.parse(readFileSync(p,'utf8')),pages=read(find(dir,'r8g-tokens.json')),model=read(find(stableDir,'group-stable.json')),plans=read(find(stableDir,'stable-plans.json')),vectors=read(find(stableDir,'stable-vectors.json'));
assert.deepEqual(read(new URL('../../app/assets/r8/group-stable.json',import.meta.url)),model,'Installed browser model differs from the evaluated stable candidate');
function pgm(path,scale){const data=readFileSync(path),m=/^P5\s+(\d+)\s+(\d+)\s+255\s/.exec(data.subarray(0,128).toString('ascii'));assert(m);return {pixels:data.subarray(m[0].length),width:+m[1],height:+m[2],scale};}
const key=g=>[g.kind,...g.points.flat().map(x=>x.toFixed(9))].join('/');
function equiv(a,b){
 if(a.kind!==b.kind||a.points.length!==b.points.length)return false;
 const d=a.points.map(p=>b.points.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])));
 return minimumAssignment(d.map(row=>row.map((v,j)=>v<=Math.max(1.25,.65*b.points[j][2])?v:1e6+v))).every(([i,j])=>d[i][j]<=Math.max(1.25,.65*b.points[j][2]));
}
function equivalentSet(a,b){
 if(a.length!==b.length)return false;
 const cost=a.map(g=>b.map(h=>equiv(g,h)?0:1));
 return minimumAssignment(cost).every(([i,j])=>cost[i][j]===0);
}
let featureMax=0,weightMax=0,commonCandidates=0,poolDifferences=0,selectionDifferences=0,rawDifferences=0,scoreDifferences=0;
for(const plan of plans){
 const p=pages.find(p=>p.family===plan.family),v=vectors.find(v=>v.family===plan.family);
 const pool=featurePool({nativeGroups:p.nativeGroups,r4Groups:p.r4Groups,tokens:p.tokens,glyphObservations:p.glyphObservations,raster:pgm(find(dir,p.rasterFile),p.rasterScale)});
 const z=selectPool(pool,model);assert(z.optimal);
 const native=[...p.nativeGroups.map(g=>({...g,origin:'native'})),...p.r4Groups.map(g=>({...g,origin:'r4'}))];
 const associated=representation(z.selected,native,p.tokens,p.locks).groups;
 assert(!associated.some((g,i)=>associated.some((h,j)=>i!==j&&candidateConflict(g,h))));
 const by=new Map(v.candidates.map(g=>[key(g),g])),used=new Set();
 for(const [i,g] of pool.entries()){
  const b=by.get(key(g));if(!b)continue;
  used.add(key(g));commonCandidates++;
  featureMax=Math.max(featureMax,...[...g.geom,...g.context].map((x,j)=>Math.abs(x-b.x[j])));
  weightMax=Math.max(weightMax,Math.abs(z.weights[i]-b.weight));
 }
 if(pool.length!==v.candidates.length||used.size!==by.size)poolDifferences++;
 const pyRaw=v.indices.map(i=>v.candidates[i]),rawEqual=equivalentSet(z.selected,pyRaw),finalEqual=equivalentSet(associated,plan.groups);
 if(!rawEqual)rawDifferences++;
 if(!finalEqual)selectionDifferences++;
 const score=(groups)=>{
  const expected=new Map();for(const t of p.truth){const k=t.kind+'/'+t.item;if(!expected.has(k))expected.set(k,{kind:t.kind,points:[]});expected.get(k).points.push([t.x,t.y,t.radius]);}
  const truth=[...expected.values()],cost=groups.map(g=>truth.map(t=>{
   if(g.kind!==t.kind)return 1;
   const d=g.points.map(q=>t.points.map(h=>Math.hypot(q[0]-h[0],q[1]-h[1])));
   const matches=minimumAssignment(d.map(row=>row.map((v,j)=>v<=Math.max(1.25,.65*t.points[j][2])?v:1e6+v))).filter(([i,j])=>d[i][j]<=Math.max(1.25,.65*t.points[j][2])).length;
   return g.kind===1?+(matches!==g.points.length||matches!==t.points.length):+(matches/Math.max(g.points.length,t.points.length)<.9);
  }));
  const match=minimumAssignment(cost).filter(([i,j])=>cost[i][j]===0);
  return {matched:match.length,mc:match.filter(([i])=>groups[i].kind===1).length,nr:match.filter(([i])=>groups[i].kind===2).length,false:groups.length-match.length,missed:truth.length-match.length};
 };
 const a=score(associated),b=score(plan.groups);
 if(JSON.stringify(a)!==JSON.stringify(b))scoreDifferences++;
 if(!rawEqual||!finalEqual||JSON.stringify(a)!==JSON.stringify(b))console.log('R8_STABLE_REPLAY_DIFFERENCE',JSON.stringify({family:p.family,rawEqual,finalEqual,browser:a,reference:b,browserCount:associated.length,referenceCount:plan.groups.length}));
}
console.log('R8_STABLE_REPLAY',JSON.stringify({photos:plans.length,commonCandidates,featureMax,weightMax,poolDifferences,rawDifferences,selectionDifferences,scoreDifferences}));
assert.equal(selectionDifferences,0,'Stable physical selection differs from Python reference');
assert.equal(scoreDifferences,0,'Stable keyed comparison differs from Python reference');
