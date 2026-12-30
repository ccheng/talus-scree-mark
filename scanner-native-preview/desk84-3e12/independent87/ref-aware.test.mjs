import {locate as b} from '../../desk83/unified80.js'
import {locate as e6} from '../../desk84-3e6/unified80.js'
import {locate as e7} from '../unified80.js'
import {rowCandidates} from '../../v73/src/scanner-collective.js'
import {layout,read} from '../regions78.js'
import {assess} from '../printed77.js'
import {makeFixture,cases} from '../independent85/fixtures.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
globalThis.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},beginPath(){},arc(){},stroke(){}}),toDataURL:()=>"data:synthetic"})}
function f({angle=0,dx=0,dy=0,mode='partial',extra=false,mixed=false,large=false}={}){
 const width=1600,height=1450,radius=6
 const rows=large?Array.from({length:62},(_,i)=>Array.from({length:i>=60?3:5},(_,j)=>({x:80+j*42+Math.floor(i/31)*500,y:70+i%31*33,radius}))):Array.from({length:20},(_,i)=>Array.from({length:5},(_,j)=>({x:80+j*42,y:80+i*50,radius})))
 const names=[350,600].map((y,k)=>Array.from({length:27},(_,j)=>({x:850+j*(k?24:22),y,radius})))
 let blocks=[{kind:'mc',rows,detected:'empty',method:'empty'},{kind:'name',rows:names}]
 if(mixed){
  blocks[0].skip=[1,3]
  blocks.push({kind:'nr',rows:[Array.from({length:2},(_,j)=>({x:380+j*32,y:70,radius})),...Array.from({length:10},(_,i)=>Array.from({length:4},(_,j)=>({x:348+j*32,y:102+i*32,radius})))]})
  blocks.push({kind:'wr',rows:[Array.from({length:5},(_,j)=>({x:348+j*34,y:650,radius}))]})
  blocks.push({kind:'mc',rows:[750,800,850].map(y=>Array.from({length:5},(_,j)=>({x:348+j*32,y,radius}))),detected:'empty',method:'ignore'})
 }
 const model={revision:81,keySize:width+'x'+height,blocks}
 const answers=blocks.filter(b=>b.kind!=='name').flatMap(b=>b.rows.flat())
 const cx=answers.reduce((s,p)=>s+p.x,0)/answers.length,cy=answers.reduce((s,p)=>s+p.y,0)/answers.length
 const q=p=>({...p,x:cx+(p.x-cx)*Math.cos(angle)-(p.y-cy)*Math.sin(angle)+dx,y:cy+(p.x-cx)*Math.sin(angle)+(p.y-cy)*Math.cos(angle)+dy})
 const points=[...answers,...names.flatMap(row=>mode==='intact'?row:mode==='partial'?row.slice(0,5):[])].map(q)
 if(extra)for(const y of [100,230])for(let j=0;j<4;j++)points.push(q({x:1050+j*34,y,radius}))
 const values=new Uint8Array(width*height).fill(255)
 function paint(p,fill=false){for(let y=Math.floor(p.y-radius-1);y<=p.y+radius+1;y++)for(let x=Math.floor(p.x-radius-1);x<=p.x+radius+1;x++){if(x<0||x>=width||y<0||y>=height)continue;const d=Math.hypot(x-p.x,y-p.y);if(Math.abs(d-radius)<=1||(fill&&d<radius))values[y*width+x]=0}}
 points.forEach(p=>paint(p));rows.forEach((r,i)=>paint(q(r[i%r.length]),true))
 if(mixed){const n=blocks.find(b=>b.kind==='nr');for(let j=0;j<4;j++)paint(q(n.rows[j+2][j]),true);paint(q(blocks.find(b=>b.kind==='wr').rows[0][1]),true)}
 return {g:{width,height,values},model,input:{raw:points,usable:points,text:[]}}
}
function run(fn,fixture,traced=true){
 const {g,model,input}=structuredClone(fixture);let blocks,err
 try{blocks=fn(g,model,input,{geometryTrace:traced})}catch(e){err=e.message}
 assert.deepEqual(model,fixture.model);assert.deepEqual(input,fixture.input)
 return {blocks,err,trace:g.context.recovery,g}
}
function scores(r){const l=layout(r.blocks),reading=read(r.g,l),answers=Object.fromEntries(l.mc.map((_,i)=>['MC'+(i+1),'A']));l.nr.forEach((_,i)=>answers['NR'+(i+1)]='1234');const items=assess(r.g,l,answers,reading).items;return {reading,items}}
function projection(r){return r.blocks?.filter(b=>b.kind!=='name')}
for(const [label,opts] of [['direct',{}],['offset',{dy:15}],['rotation',{angle:.018}],['rotation and offset',{angle:.02,dx:3,dy:5}],['306 budget',{large:true}],['mixed',{mixed:true}]]){
 test(label+' name partial/intact/absent, stage outcome and marks',()=>{
  for(const mode of ['partial','intact','absent']){
   const fixture=f({...opts,mode}),candidate=run(e7,fixture),normal=run(e7,fixture,false),old=run(b,fixture),previous=run(e6,fixture),control=run(b,f({...opts,mode:'absent'}));
   console.log(label,mode, 'old',old.trace.method||old.err,'new',candidate.trace.method||candidate.err,'control',control.trace.method||control.err)
   assert.equal(old.err,previous.err);assert.deepEqual(old.blocks,previous.blocks);
   assert.equal(candidate.err,undefined);assert.equal(normal.err,undefined);assert.deepEqual(normal.blocks,candidate.blocks);assert.equal(normal.trace.geometry,undefined);
   assert.equal(candidate.trace.geometry.detailed.verified,true)
   assert.deepEqual(projection(candidate),projection(control));assert.deepEqual(candidate.trace.geometry.pose,control.trace.geometry.pose);assert.deepEqual(scores(candidate),scores(control));
   if(mode==='partial')assert.equal(old.err,'Layout mismatch. student registration failed')
   if(old.blocks)assert.deepEqual(candidate.blocks,old.blocks)
   if(label==='306 budget'){assert.equal(candidate.trace.fitSites,256);assert.equal(candidate.trace.referenceSites,306)}
  }
 })
}
for(const opts of [{},{dy:15},{angle:.018}]){
 test('true extra lane unchanged '+JSON.stringify(opts),()=>{
  const fixture=f({...opts,extra:true,mode:'partial'}),old=run(b,fixture),candidate=run(e7,fixture),normal=run(e7,fixture,false);
  assert.equal(candidate.err,old.err);assert.ok(candidate.err);assert.equal(normal.err,candidate.err);assert.ok([candidate.trace.geometry.detailed.direct,candidate.trace.geometry.detailed.offset.inner,...(candidate.trace.geometry.detailed.rotation.probes||[]).map(p=>p.offset.inner)].some(d=>d?.extraLane));
 })
}
for(const [label,opts] of cases)test('unchanged '+label,()=>{
 const fixture=makeFixture(opts),a=run(b,fixture),z=run(e7,fixture),old=run(e6,fixture);assert.equal(z.err,a.err);assert.deepEqual(z.blocks,a.blocks);assert.deepEqual(z.blocks,old.blocks);assert.deepEqual(z.trace.geometry.attempts,a.trace.geometry.attempts);assert.deepEqual(z.trace.geometry.pose,a.trace.geometry.pose)
})
test('full validation site and explained/unexplained row counts are exact and private-only witness stays local',async()=>{
 const {inspectTrace,recoverySummary,heldReport}=await import('../diagnostic84.js');
 const {diagnostics}=await import('../fresh83.js');
 for(const extra of [false,true]){
  const fixture=f({mode:'partial',extra,large:true}),r=run(e7,fixture),t=r.trace,geo=t.geometry,e=inspectTrace(t,fixture.model.blocks),d=geo.detailed.direct;
  assert.equal(t.validationSites,360)
  const selected=geo.rows.flat(),all=geo.referenceBlocks.flatMap(b=>b.rows.flat()),tol=6,m=d.matrix;
  const inv=p=>{const x=p.x-m[2],y=p.y-m[5],den=m[0]*m[4]-m[1]*m[3];return {x:(m[4]*x-m[1]*y)/den,y:(m[0]*y-m[3]*x)/den}};
  const unmatched=sites=>rowCandidates(geo.landmarks).filter(row=>row.points.every(p=>sites.every(s=>Math.hypot(s.x-inv(p).x,s.y-inv(p).y)>=tol))).length
  assert.equal(d.surplusRows,unmatched(all));assert.equal(d.referenceExplainedRows,unmatched(selected)-unmatched(all));assert.ok(d.referenceExplainedRows>=2);
  const recovery=recoverySummary(t,e)
  const secret={x:867530999,y:867530999,text:'PRIVATE-COORD-SENTINEL'}
  recovery.geometry=secret;recovery.attemptDetails.direct.matrix=secret;recovery.attemptDetails.direct.postRows?.forEach(p=>p.secret=secret)
  const payloads=[heldReport([{paper:1,status:'Layout mismatch',recovery}]),diagnostics([{k:0,i:0,p:0,status:'blocked',stage:'registration',registered:false,count:1,pending:[],differences:[],compared:0,recovery}])];
  for(const p of payloads){const recovered=p.pages[0].recovery;assert.equal(recovered.validationSites,360);assert.equal(recovered.attemptDetails.direct.surplusRows,d.surplusRows);assert.equal(recovered.attemptDetails.direct.referenceExplainedRows,d.referenceExplainedRows);assert.doesNotMatch(JSON.stringify(p),/PRIVATE-COORD-SENTINEL|867530999|"(matrix|seed|rotationMatrix|x|y|radius|points|inverse|original|nearest|selectedDistance|geometry|tolerance|angle)"\s*:/)}
  recovery.validationSites=secret;recovery.attemptDetails.direct.referenceExplainedRows=secret
  const clean=heldReport([{paper:1,status:'Layout mismatch',recovery}])
  assert.equal(clean.pages[0].recovery.validationSites,undefined);assert.equal(clean.pages[0].recovery.attemptDetails.direct.referenceExplainedRows,undefined);assert.doesNotMatch(JSON.stringify(clean),/PRIVATE-COORD-SENTINEL|867530999/);
 }
})
