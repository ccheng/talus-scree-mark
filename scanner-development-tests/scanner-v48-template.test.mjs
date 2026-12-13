import test from 'node:test';
import assert from 'node:assert/strict';
import {projectV48,attachV48} from '../alberta-scanner-test/src/scanner-template-v48.js';
import {validateV47Transfer} from '../alberta-scanner-test/src/scanner-student-v28.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {qualifyUnknownKeyPatternsV47} from '../alberta-scanner-test/src/scanner-glyph-ocr-client-v19.js';

function sheet({pitch=35,blank=false,double=false,drift=0,erase=false,missingFilled=false}={}){
 const width=600,height=510,pixels=new Uint8ClampedArray(width*height*4).fill(255);
 const items=[],byKey=new Map();
 function choice(id,kind,j,i,x,y){
  const symbol=String(i),key=JSON.stringify([id,j,symbol]);
  const missing=!blank&&id==='N1'&&j===0&&i===(missingFilled?1:0);
  const fill=!blank&&kind==='nr'&&(i===j+1||(double&&j===1&&i===6));
  byKey.set(key,{x,y,kind,key,nominalRadius:10,radius:10,ratio:1,cap:Math.min(1.4,.47*pitch/10)});
  const source={x:x+4,y:y-3};
  const cx=source.x+((kind==='nr'&&[0,4,9].includes(i))?drift:0);
  for(let a=-12;a<=12;a++)for(let b=-12;b<=12;b++){
   const r=Math.hypot(a,b);
   if(!erase&&((!missing&&r>=9&&r<=11)||(fill&&r<=9)))
    pixels.fill(0,((source.y+b)*width+cx+a)*4,((source.y+b)*width+cx+a)*4+3);
  }
  return {symbol,evidence:{source:missing?null:source,sourceRadius:10,choiceObservable:!missing}};
 }
 for(let m=0;m<6;m++){
  const id='M'+m;
  items.push({kind:'mc',id,choices:[0,1,2,3].map(i=>choice(id,'mc',0,i,40+90*m,30+i*30))});
 }
 for(let n=0;n<2;n++){
  const id='N'+n;
  items.push({kind:'nr',id,status:'unreadable',review:true,slots:[0,1,2,3].map(j=>({
    choices:Array.from({length:10},(_,i)=>choice(id,'nr',j,i,50+260*n+j*42,160+pitch*i))
  }))});
 }
 return {image:{width,height,pixels},observation:{status:'read',items},geometry:{byKey}};
}
function run(s){return projectV48(s.image,s.observation,s.geometry,1);}
const witnesses=run(sheet({blank:true})).rows.flatMap(s=>[2,3,4,5].map(page=>({...s,page,low:0})));
for(const missingFilled of [false,true])test('independent projected '+(missingFilled?'filled':'empty')+' edge without source or outline',()=>{
 const s=sheet({missingFilled}),before=JSON.stringify(s.observation),p=run(s);
 assert.equal(p.trace.qualifiedPages,1);assert.equal(p.trace.measured,104);
 assert.equal(p.trace.targetMeasured,1);assert.equal(p.envelopes[0].samples.length,25);
 const a=attachV48(s.observation,p,witnesses,s.geometry);
 assert.equal(a.trace.accepted,1);
 assert.equal(a.items.at(-1).nrStudentAudit.v48Projected.rawText,'1234');
 assert.equal(JSON.stringify(s.observation),before);
 assert.equal(a.items.at(-1).review,true);
 assert.equal(attachV48(s.observation,p,[],s.geometry).items.at(-1).nrStudentAudit.v48Projected.review,true);
});
test('multiple mark remains under review',()=>{
 const s=sheet({double:true}),p=run(s);
 assert.equal(attachV48(s.observation,p,witnesses,s.geometry).items.at(-1).nrStudentAudit.v48Projected.review,true);
});
test('wrong layout, duplicate identity, missing print and displaced holdouts abstain',()=>{
 const s=sheet();s.observation.status='failed';assert.equal(run(s).trace.registrationRejected,1);
 s.observation.status='read';s.observation.items.push(s.observation.items[0]);assert.equal(run(s).trace.identityRejected,1);
 assert.equal(run(sheet({erase:true})).rows.length,0);
 const d=run(sheet({drift:3}));assert.equal(d.trace.qualifiedPages,0);assert.equal(d.rows.length,0);assert.equal(d.trace.targetMeasured,1);
});
test('outer trace survives aggregation without identities or coordinates',()=>{
 const records=[1,2,3].map(y=>({key:String(y),itemId:'private',slot:1,y,sourceX:22,sourceY:y,nominal:10,page:1}));
 const d=createScannerDiagnostics('12345678');
 d.v47Controls(validateV47Transfer({valid:true,page:1,records},[]));
 d.v48Projection({sites:104,rawText:'private',x:222});d.v48Timing('private',80);
 d.v47KeyPattern(qualifyUnknownKeyPatternsV47([{id:'private',state:'filled',photo:null}]).trace);
 const j=JSON.parse(d.json());assert.equal(j.v47OuterTrace.donorSupport,2);assert.equal(j.v48KeyInk.positiveNoPhoto,1);
 assert.equal(j.v48Projection.sites,104);assert(!d.json().includes('private'));
});
test('coherent pose samples preserve tight pitch and reject physical neighbour encroachment',()=>{
 const tight=run(sheet({pitch:30}));assert.equal(tight.envelopes.length,1);
 const unsafe=run(sheet({pitch:22}));
 assert.equal(unsafe.trace.targetMeasured,1);assert(unsafe.trace.overlapRejected>0);assert.equal(unsafe.envelopes.length,0);
});
test('negative key sensitivity is measured without changing the decision',()=>{
 const pattern=Array.from({length:5},()=>Array(113).fill(0));
 const sites=Array.from({length:8},(_,i)=>({id:'block',j:i%4,symbol:'1',state:'unfilled',pattern,x:i,y:0,radius:10,
  photo:{paper:245,contrast:100,interior:pattern.map(a=>a.map(()=>i===0?15:0))}}));
 const {trace}=qualifyUnknownKeyPatternsV47(sites);
 assert.equal(trace.ink.scoreExceeded,1);assert.equal(trace.ink.nominalWouldPass,1);
 assert.equal(trace.inkPassed,7);assert.equal(trace.qualifiedBlocks,0);
});
