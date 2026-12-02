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
 return {grid,initial,z,structure,ms:performance.now()-t};
}
function score(q,block,centers,decimals){
 if(!centers||centers.length!==40)return null;
 const cs=Array.from({length:40},(_,i)=>block.items[0].slots[i%4].choices.find(c=>c.symbol===String(Math.floor(i/4))));
 const p=centers.map(c=>Array.isArray(c)?c:[c.x,c.y]),errors=p.map(([x,y],i)=>Math.hypot(x+q.left-cs[i].x*S,y+q.top-cs[i].y*S));
 const dots=decimals?.length===2?decimals.map((c,i)=>{const actual=block.items[0].slots[i+1].choices.find(c=>c.symbol==='.');return c?Math.hypot(c.x+q.left-actual.x*S,c.y+q.top-actual.y*S):null;}):null;
 return {rms:Math.sqrt(errors.reduce((a,b)=>a+b*b,0)/40),max:Math.max(...errors),decimalErrors:dots};
}
const manifests=JSON.parse(readFileSync(resolve(folder,'cp27b-registration-manifests.json'))),rows=[];
for(const f of manifests){
 const im=image(f.blank),m=pageTransform(page,f.blank.corners);
 for(const block of f.components.filter(b=>b.kind==='nr'))for(const pad of [8,20]){
  const q=crop(im,m,block,pad),{grid,initial,z,structure,ms}=inspect(q);
  const semantic=score(q,block,grid.centers,structure?.decimals),recovered=z.status==='structural-review'?score(q,block,z.centers,z.decimals):null;
  const row={family:f.family,id:block.id,pad,semanticStatus:grid.status,semanticReason:grid.reason,semantic,initial:initial.status,header:structure?.headerVerified??false,decimal:structure?.decimalSupported??false,final:z.status,recovered,contradictions:z.semantic?.contradictions?.length??null,uncertain:z.semantic?.uncertain?.length??null,automaticAcceptance:z.automaticAcceptance??false,ms:Math.round(ms)};
  assert.equal(row.automaticAcceptance,false);rows.push(row);console.log('CP27C_CASE '+JSON.stringify(row));
 }
}
const summary={pin,rows:rows.length,byPadding:Object.fromEntries([8,20].map(pad=>{const a=rows.filter(r=>r.pad===pad);return [pad,{n:a.length,semantic:a.filter(r=>r.semantic!==null).length,structural:a.filter(r=>r.recovered!==null).length,combined:a.filter(r=>r.semantic!==null||r.recovered!==null).length,structuralRms:a.filter(r=>r.recovered).map(r=>r.recovered.rms),structureWithUncertainty:a.filter(r=>r.recovered&&r.uncertain>0).length}]}))};
writeFileSync(output,JSON.stringify({summary,rows},null,2)+'\n');console.log('CP27C_SUMMARY '+JSON.stringify(summary));
