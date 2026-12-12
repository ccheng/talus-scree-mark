import test from 'node:test';
import assert from 'node:assert/strict';
import {transferWitnesses,transferPrediction,validateTransfer,blindV28Key,auditV28Key,collectV28StudentTransfer,collectV28KeyTransfer} from '../alberta-scanner-test/src/scanner-key-v28.js';
import {localPrediction,recoverV28Sites,negativeEnvelope,weakV28} from '../alberta-scanner-test/src/scanner-student-v28.js';
import {attachV27Integrated} from '../alberta-scanner-test/src/scanner-integration-v27.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const key=(id,j,s)=>JSON.stringify([id,j,s]),digits=Array.from({length:10},(_,j)=>String(j)),feat=(x)=>({mean:x,coverage:x*.8,connected:x*.65,median:x*.3});
const f=(x)=>({small:feat(x),large:feat(x)});
const student=digits.flatMap((symbol,k)=>[0,1,2].flatMap(j=>[1,2,3,4].map(page=>({key:key('S',j,symbol),itemId:'S',slot:j,symbol,page,features:f(.09+.035*k+page*.001)}))));
function fixture(){
 const items=[],sites=[];
 for(const id of ['A','B']){
  const grid=Array.from({length:4},()=>digits),slots=[];
  for(let j=0;j<4;j++){const choices=[];
   for(const [k,symbol] of digits.entries()){
    const state=symbol==='1'?'filled':symbol==='5'&&j===0?'unknown':'unfilled';
    choices.push({symbol,state});sites.push({key:key(id,j,symbol),itemId:id,slot:j,symbol,features:f(state==='filled'?.88:1.1*(.0925+.035*k)+.025)});
   }
   slots.push({choices});
  }
  items.push({id,kind:'nr',nrAudit:{grid,recoveredMask:{slots}}});
 }
 return {items,sites};
}
test('student witness bank needs distinct pages and positions',()=>{
 const w=transferWitnesses(student,'small');assert.equal(w.size,10);assert.equal(w.get('5').positions,3);
 assert.equal(transferWitnesses(student.filter(s=>s.slot===0),'small').size,0);
 assert.equal(transferWitnesses(student.filter(s=>s.page===1),'small').size,0);
});
test('cross-layout transfer qualified against withheld negatives and positive controls',()=>{
 const {items,sites}=fixture(),snap=JSON.stringify({items,sites,student}),r=blindV28Key(sites,student,items),a=auditV28Key(r.proposals,{A:'1111',B:'1111'});
 assert.equal(JSON.stringify({items,sites,student}),snap);
 for(const n of ['transferGlobal','transferGlyph']){assert(r.summary.validation[n].pass);assert.equal(r.summary.unknownRecovered[n],2);assert.equal(a[n].exact,2);assert.equal(a[n].fn,0);}
 const before=JSON.stringify(r.proposals);auditV28Key(r.proposals,{A:'2222',B:'2222'});assert.equal(JSON.stringify(r.proposals),before);
});
test('target key position is excluded from affine and glyph-specific calibration',()=>{
 const {sites}=fixture(),w=transferWitnesses(student,'small'),t=sites.find(s=>s.key===key('A',0,'5'));
 const controls=sites.filter(s=>s.symbol!=='1'&&!(s.symbol==='5'&&s.slot===0));
 const base=transferPrediction(t,controls,w,'small',true);assert(base);
 const contaminated=controls.concat(sites.filter(s=>s.itemId==='A'&&s.slot===0).map(s=>({...s,features:f(.99)})));
 assert.deepEqual(transferPrediction(t,contaminated,w,'small',true),base);
});
test('positive control misclassification prevents all transfer recoveries',()=>{
 const {items,sites}=fixture(),bad=sites.map(s=>s.symbol==='1'?{...s,features:f(1.1*(.0925+.035)+.025)}:s),r=blindV28Key(bad,student,items);
 for(const n of ['transferGlobal','transferGlyph']){assert(!r.summary.validation[n].pass);assert.equal(r.summary.unknownRecovered[n],0);}
});
test('missing witnesses and strongly marked unknowns remain in review',()=>{
 const {items,sites}=fixture(),none=blindV28Key(sites,[],items);assert.equal(none.summary.unknownRecovered.transferGlyph,0);
 const bad=sites.map(s=>s.symbol==='5'&&s.slot===0?{...s,features:f(.9)}:s),r=blindV28Key(bad,student,items);assert.equal(r.summary.unknownRecovered.transferGlyph,0);assert(r.proposals.every(p=>p.readings.transferGlyph.review));
});
const image={width:220,height:240,pixels:new Uint8ClampedArray(220*240*4).fill(255)};
const syms=['1','2','3','4','5'],slots=Array.from({length:4},(_,j)=>({choices:syms.map((symbol,k)=>({symbol,evidence:{source:{x:25+j*38,y:25+k*24},sourceRadius:8,choiceObservable:!(j===0&&k===2)}}))}));
const o={status:'read',registration:{status:'registered'},items:[{id:'N',kind:'nr',status:'single',rawText:'1111',review:false,recognitionTrace:{unobservable:false},slots}]};
test('pre-key sampling accepts only observable non-selected student sites',()=>{
 const s=collectV28StudentTransfer(image,o,1);assert.equal(s.length,15);assert(s.every(x=>x.symbol!=='1'&&x.features.small.mean===0&&!('p' in x)));
 assert.equal(collectV28StudentTransfer(image,{...o,registration:{status:'partial'}},1).length,0);
});
test('independent key geometry is sampled at matched relative radii',()=>{
 const geom={authorization:'geometry-proposal-only',nr:{blocks:[{items:[{id:'N',slots:slots.map(g=>({choices:g.choices.map(c=>({symbol:c.symbol,...c.evidence.source,radius:8,provenance:'measured'}))}))}]}]}};
 const sites=collectV28KeyTransfer(image,geom,[1,0,0,0,1,0,0,0,1]);assert.equal(sites.length,20);assert(sites.every(s=>s.features.small?.mean===0&&s.features.large?.mean===0&&!('p'in s)));
 assert.equal(collectV28KeyTransfer(image,{...geom,authorization:'other'},[1,0,0,0,1,0,0,0,1]).length,0);
});
const ss=slots.flatMap((g,j)=>g.choices.map(c=>({key:key('N',j,c.symbol),slot:j,...c.evidence.source,nominal:8,radius:8,observable:c.evidence.choiceObservable})));
const fit=(x,y,dx=1)=>({region:{x:x+dx,y},outerRadius:8,shift:Math.abs(dx),edgeRms:.02});
test('local geometry requires independent near-slot support, rejects incoherent shift',()=>{
 const target=ss.find(s=>!s.observable),fits=new Map(ss.filter(s=>s.observable).map(s=>[s.key,fit(s.x,s.y)]));
 const p=localPrediction(target,ss,fits);assert(p&&p.x===target.x+1);
 assert.equal(localPrediction(target,ss,new Map([...fits].slice(0,2))),null);
 const bad=new Map(ss.filter(s=>s.observable).map((s,j)=>[s.key,fit(s.x,s.y,j%2?3:-3)]));assert.equal(localPrediction(target,ss,bad),null);
});
const geom={byKey:new Map(ss.map(s=>[s.key,{radius:8,ratio:1,cap:1.15}]))};
const missingObs={items:[{...o.items[0],recognitionTrace:{unobservable:true},review:true,status:'ambiguous',rawText:null}]};
const rec={observable:ss.filter(s=>s.observable).map(s=>({key:s.key,itemId:'N',slot:s.slot,kind:'nr',symbol:JSON.parse(s.key)[2],page:1,measure:{old:true}}))};
test('last site sampled only with held-out geometry and preserves recovered original sites',()=>{
 const r=recoverV28Sites(image,missingObs,geom,[],rec,1,{fitRing:(g,m,c)=>fit(c.x,c.y,c.x===26?0:1)});
 assert.equal(r.summary.targets,1);assert.equal(r.summary.gridQualified,1);assert.equal(r.summary.ringMeasured,1);assert.equal(r.rings.length,20);assert.equal(r.envelopes[0].samples.length,9);assert.equal(r.rings.find(s=>s.key===rec.observable[0].key),rec.observable[0]);
});
const mk=(ink,page)=>({key:'K',kind:'nr',symbol:'1',page,low:0,measure:{cap:1.15,paper:255,values:Object.fromEntries(['aperture100Whole','aperture115Whole','aperture140Whole'].map(k=>[k,{ink,area:1,factor:1.15}]))}});
test('sampled negative envelope requires all nine same-position comparisons and never target page',()=>{
 const bank=[mk(.20,2),mk(.21,3),mk(.22,4)],samples=Array.from({length:9},(_,j)=>mk(.22+j*.002,1));
 assert.equal(negativeEnvelope(samples,bank,{byKey:new Map()}),samples[8]);
 assert.equal(negativeEnvelope(samples.slice(0,8),bank,{byKey:new Map()}),null);
 assert.equal(negativeEnvelope([...samples.slice(0,8),mk(.45,1)],bank,{byKey:new Map()}),null);
 assert.equal(negativeEnvelope(samples,[...bank.slice(0,2),mk(.21,1)],{byKey:new Map()}),null);
});
function weakFixture(){
 const t={id:'N',kind:'nr',slots:Array.from({length:4},()=>syms)},answer='1234',single={status:'single',rawText:answer,review:false},review={status:'ambiguous',rawText:null,review:true};
 const groups=t.slots.map((g,j)=>({slot:j+1,status:j===0?'ambiguous':'single',choices:g.map(symbol=>({symbol,signal:symbol===answer[j]?(j===0?.142:.39):-.015,aperture:{spread:.04}}))}));
 const audits=[{engine:'v24-adaptive-.18',status:'ambiguous',groups}];
 for(const [mode,name] of [['fixed-key','fixed'],['local-key','local'],['local-peer','peer']]){
  const a=t.slots.map((g,j)=>({slot:j+1,status:j===0&&name!=='fixed'?'ambiguous':'single',choices:g.map(symbol=>{const h=symbol===answer[j],signal=h?(j===0&&name!=='fixed'?.175:.35):.02;return {symbol,signal,state:h?(j===0&&name!=='fixed'?'uncertain':'filled'):'unfilled',pythonDisk:{coverage:.4,quadrant:.2,connected:.25,median:.2,sd:.25,noise:.012,S:.8,T:.20,d3:signal}};})}));
  audits.push({engine:'v24-python-'+mode,groups:a});audits.push({engine:'v25-'+name+'-candidate',groups:a});
 }
 const i={id:'N',kind:'nr',...review,v27Integration:{reason:'insufficient-corroboration'},recognitionTrace:{unobservable:false},slots:t.slots.map(g=>({choices:g.map(symbol=>({symbol,evidence:{choiceObservable:true}}))})),nrStudentAudit:{v27Integrated:review,operational:single,v25FixedCandidate:single},bubbleAudit:audits};return {i,t};
}
test('weak mark is recovered as shadow only with legacy, fixed, local and peer corroboration',()=>{
 const {i,t}=weakFixture(),r=weakV28(i,t);assert(r&&r.rawText==='1234');assert(i.review);
 i.v27Integration.reason='multiple-marks';assert.equal(weakV28(i,t),null);
});
test('weak-mark rule refuses a substantial rival, missing geometry or other ambiguity',()=>{
 const {i,t}=weakFixture();i.bubbleAudit[0].groups[0].choices[4].signal=.10;assert.equal(weakV28(i,t),null);
 const q=weakFixture();q.i.slots[0].choices[0].evidence.choiceObservable=false;assert.equal(weakV28(q.i,q.t),null);
 const w=weakFixture();w.i.bubbleAudit[0].groups[1].status='ambiguous';assert.equal(weakV28(w.i,w.t),null);
});
test('diagnostics include only whitelisted aggregate values',()=>{
 const d=createScannerDiagnostics('12345678');d.v28Transfer({studentSites:10,private:'SECRET',validation:{transferGlobal:{pass:true,negativeTested:24,maxNegativeError:.7,private:'SECRET'}}});d.v28Sites({targets:1,private:'SECRET'});d.v28Students({weakRecovered:1,private:'SECRET'});d.v28Key({transferGlyph:{items:1,exact:1,private:'SECRET'}});const v=JSON.parse(d.json()).v28;assert(v.transfer.validation.transferGlobal.pass&&v.transfer.validation.transferGlobal.maxNegativeError===.7&&v.sites.targets===1&&v.students.weakRecovered===1&&!d.json().includes('SECRET'));
});
