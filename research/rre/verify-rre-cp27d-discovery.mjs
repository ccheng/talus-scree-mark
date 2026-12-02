// CP27c: isolate existing structural recovery on bounded blank NR regions.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadSymbolic} from './cp27b-symbolic-evidence.mjs';
const [root,folder,output]=process.argv.slice(2).map(x=>resolve(x));
const pin='6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913';
assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),pin);
const mod=p=>import(pathToFileURL(resolve(root,'app/src',p)).href);
const {structuralProposal}=await mod('psa-nr/structural-recovery.js');
const {pageTransform}=await mod('markerless-registration.js'),{project}=await mod('projective.js'),{toGrayImage,grayAt}=await mod('omr-image.js');
const api=await loadSymbolic(root),S=2.5,page={width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'};
function image(f){const b=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,f.file)],{maxBuffer:2600**2*4});return toGrayImage({width:f.width,height:f.height,pixels:new Uint8ClampedArray(b)});}
function crop(im,m,block,pad){
 const boxes=block.writingBoxes,cs=block.items[0].slots.flatMap(s=>s.choices),left=Math.floor(Math.min(boxes[0].x,...cs.map(c=>c.x-c.radius))*S-pad),top=Math.floor(Math.min(boxes[0].y,...cs.map(c=>c.y-c.radius))*S-pad),right=Math.ceil(Math.max(boxes.at(-1).x+boxes.at(-1).width,...cs.map(c=>c.x+c.radius))*S+pad),bottom=Math.ceil(Math.max(...cs.map(c=>c.y+c.radius))*S+pad),w=right-left,h=bottom-top;
 const pixels=Uint8Array.from({length:w*h},(_,i)=>{const p=project(m,(left+i%w)/S,(top+Math.floor(i/w))/S);return p?Math.round(grayAt(im,p.x,p.y)):255;});
 return {pixels,w,h,left,top};
}
function inspect(q){
 const {pixels:im,w,h}=q,t=performance.now(),direct=api.L.locateDigits(im,w,h,api.classify),grid=api.L.reconstructWithConsensus(direct,w,h),initial=api.C.evaluateProposal(grid,direct);
 // Do not supply known answer centres, anchors, or labels to recovery.
 const z=structuralProposal(im,w,h,initial,direct,[],{auditSites:api.C.auditSites,extractInterior:api.C.extractInterior,classify:api.classify,allowIncomplete:true,resolveCollective:(g,a)=>api.C.collectiveDigitReview(a,{})});
 const structure=grid.status==='provisional'?api.structure.corroborateStructure(im,w,h,api.L.corroborate(im,w,h,grid)):null;
 const first=structuralProposal(im,w,h,{status:'unresolved'},[],[],{auditSites:api.C.auditSites,extractInterior:api.C.extractInterior,classify:api.classify,allowIncomplete:true,resolveCollective:(g,a)=>api.C.collectiveDigitReview(a,{})});
 return {grid,initial,z,first,structure,ms:performance.now()-t};
}
function score(q,block,centers,decimals){
 if(!centers||centers.length!==40)return null;
 const cs=Array.from({length:40},(_,i)=>block.items[0].slots[i%4].choices.find(c=>c.symbol===String(Math.floor(i/4))));
 const p=centers.map(c=>Array.isArray(c)?c:[c.x,c.y]),errors=p.map(([x,y],i)=>Math.hypot(x+q.left-cs[i].x*S,y+q.top-cs[i].y*S));
 const dots=decimals?.length===2?decimals.map((c,i)=>{const actual=block.items[0].slots[i+1].choices.find(c=>c.symbol==='.');return c?Math.hypot(c.x+q.left-actual.x*S,c.y+q.top-actual.y*S):null;}):null;
 return {rms:Math.sqrt(errors.reduce((a,b)=>a+b*b,0)/40),max:Math.max(...errors),decimalErrors:dots};
}

// Perturbed bounds are fixture metadata, never supplied as lattice anchors.
function sub(q,x,y,w,h){return {w,h,left:q.left+x,top:q.top+y,pixels:Uint8Array.from({length:w*h},(_,i)=>{const a=x+i%w,b=y+Math.floor(i/w);return a>=0&&b>=0&&a<q.w&&b<q.h?q.pixels[b*q.w+a]:255;})};}
function negative(q,kind){
 const pixels=new Uint8Array(q.w*q.h).fill(255);
 if(kind==='table')for(let y=0;y<q.h;y++)for(let x=0;x<q.w;x++)if(x>8&&x<q.w-8&&y>8&&y<q.h-8&&((x-8)%Math.max(8,Math.floor(q.w/5))<2||(y-8)%Math.max(8,Math.floor(q.h/12))<2))pixels[y*q.w+x]=20;
 return {...q,pixels};
}
const manifests=JSON.parse(readFileSync(resolve(folder,'cp27b-registration-manifests.json'))),rows=[];
function run(q,b,condition,family,valid){
 const {grid,initial,z,first,structure,ms}=inspect(q);
 const detail=v=>({status:v.status,contradictions:v.semantic?.contradictions?.length??null,uncertain:v.semantic?.uncertain?.length??null,proposal:v.status==='structural-review'||v.status==='provisional-review',score:valid&&v.status==='structural-review'?score(q,b,v.centers,v.decimals):null,automaticAcceptance:v.automaticAcceptance??false});
 const direct={...detail(initial),score:valid?score(q,b,grid.centers,structure?.decimals):null,header:structure?.headerVerified??false};
 const row={family,id:b.id,condition,valid,direct,structuralFirst:detail(first),combined:detail(z),ms:Math.round(ms)};
 assert.equal(row.direct.automaticAcceptance||row.structuralFirst.automaticAcceptance||row.combined.automaticAcceptance,false);
 rows.push(row);console.log('CP27D_CASE '+JSON.stringify(row));
}
for(const f of manifests){
 const im=image(f.blank),m=pageTransform(page,f.blank.corners);
 for(const b of f.components.filter(b=>b.kind==='nr')){
  const q=crop(im,m,b,28);
  run(sub(q,11,3,q.w-17,q.h-13),b,'offset-asymmetric',f.family,true);
  run(sub(q,-9,-15,q.w+22,q.h+30),b,'expanded',f.family,true);
  run(sub(q,0,0,q.w,Math.floor(q.h*.67)),b,'truncated-grid',f.family,false);
 }
 const b=f.components.find(b=>b.kind==='nr'),q=crop(im,m,b,20);
 run(negative(q,'table'),b,'unrelated-table',f.family,false);
 run(negative(q,'blank'),b,'blank-region',f.family,false);
 for(const mc of f.components.filter(b=>b.kind==='mc')){
  const cs=mc.items.flatMap(i=>i.choices),l=Math.floor(Math.min(...cs.map(c=>c.x-c.radius))*S-12),t=Math.floor(Math.min(...cs.map(c=>c.y-c.radius))*S-12),w=Math.ceil(Math.max(...cs.map(c=>c.x+c.radius))*S+12)-l,h=Math.ceil(Math.max(...cs.map(c=>c.y+c.radius))*S+12)-t;
  const pixels=Uint8Array.from({length:w*h},(_,i)=>{const p=project(m,(l+i%w)/S,(t+Math.floor(i/w))/S);return p?Math.round(grayAt(im,p.x,p.y)):255;});
  run({pixels,w,h,left:l,top:t},mc,'mc-region',f.family,false);
 }
}
const methods=['direct','structuralFirst','combined'],summary={pin,rows:rows.length,byCondition:Object.fromEntries([...new Set(rows.map(r=>r.condition))].map(c=>{const a=rows.filter(r=>r.condition===c);return [c,{n:a.length,...Object.fromEntries(methods.map(k=>[k,{proposals:a.filter(r=>r[k].proposal).length,blocked:a.filter(r=>r[k].status.startsWith('blocked')).length,uncertain:a.filter(r=>r[k].uncertain>0).length,scored:a.filter(r=>r[k].score).length}]))}]}))};
writeFileSync(output,JSON.stringify({summary,rows},null,2)+'\n');console.log('CP27D_SUMMARY '+JSON.stringify(summary));
