import test from 'node:test';
import assert from 'node:assert/strict';
import {crossSlotBaseline,crossSlotResiduals,blindV26Key,auditV26Key} from '../alberta-scanner-test/src/scanner-key-v26.js';
import {collectPythonRegisteredKeySites} from '../alberta-scanner-test/src/scanner-python-method-v24.js';
const key=(id,j,s)=>JSON.stringify([id,j,s]),feature=mean=>({mean,median:mean,coverage:mean,sd:.02,quadrant:mean,connected:mean});
const site=(id,kind,slot,symbol,mean,negative=true)=>({key:key(id,slot,symbol),itemId:id,kind,slot,symbol,negative,features:{fixed:feature(mean),local:feature(mean)}});
test('same physical slot is excluded and duplicate witnesses are not independent',()=>{const t=site('N','nr',0,'1',.7),a=site('N','nr',1,'1',.1),b=site('N','nr',2,'1',.12);assert(crossSlotBaseline(t,[t,a,a], 'fixed')===null);assert(Math.abs(crossSlotBaseline(t,[t,a,b],'fixed')-.11)<1e-8);});
test('positive or unstable witnesses do not support a new baseline',()=>{const t=site('N','nr',0,'1',.7),a=site('N','nr',1,'1',.1,false),b=site('N','nr',2,'1',.12),c=site('O','nr',1,'1',.5);assert(crossSlotBaseline(t,[a,b,c],'local')===null);});
const mc=Array.from({length:4},(_,j)=>['A','B','C','D'].map((s,k)=>site('M'+j,'mc',0,s,k===0?.8:.01+k*.005))).flat();
const mcItems=Array.from({length:4},(_,j)=>({id:'M'+j,kind:'mc',status:'single',review:false,rawText:'A'}));
const syms=Array.from({length:10},(_,k)=>String(k));
const nr=(id,raw)=>Array.from({length:4},(_,j)=>syms.map((symbol,k)=>site(id,'nr',j,symbol,.07+k*.002+j*.002+(symbol===raw[j]?.65:0)+((j*17+k*3)%13)*.001))).flat();
const nrItem=(id,raw,unknown=false)=>({id,kind:'nr',review:true,nrAudit:{grid:Array.from({length:4},()=>syms),recoveredMask:{slots:Array.from({length:4},(_,j)=>({choices:syms.map(symbol=>({symbol,state:symbol===raw[j]?'filled':unknown&&j===0&&symbol==='9'?'unknown':'unfilled'}))}))}}});
const fixture=()=>({items:[...mcItems,nrItem('N','1234',true),nrItem('O','5678'),nrItem('P','1111')],sites:[...mc,...nr('N','1234'),...nr('O','5678'),...nr('P','1111')]});
test('blind cross-slot candidates and negative corroboration resolve synthetic key without teacher labels',()=>{const {items,sites}=fixture(),snap=JSON.stringify({items,sites}),p=blindV26Key(sites,items),truth={N:'1234',O:'5678',P:'1111'},a=auditV26Key(p,truth);assert(JSON.stringify({items,sites})===snap&&a.crossSlotFixed.exact===3&&a.crossSlotLocal.exact===3&&a.negativeCorroboration.exact===3&&a.negativeCorroboration.fp===0&&a.negativeCorroboration.fn===0&&a.negativeCorroboration.unknown===0);const before=JSON.stringify(p);auditV26Key(p,{N:'9999',O:'9999',P:'9999'});assert(JSON.stringify(p)===before);});
test('corroboration never converts a spatially filled unknown into negative',()=>{const {items,sites}=fixture();const changed=sites.map(s=>s.key===key('N',0,'9')?site('N','nr',0,'9',.85):s),p=blindV26Key(changed,items).find(x=>x.id==='N');assert(p.readings.negativeCorroboration.review&&p.readings.negativeCorroboration.slots[0].choices.find(c=>c.symbol==='9').state==='unknown');});
test('missing raw measurements are retained as unknown',()=>{const {items,sites}=fixture();const p=blindV26Key(sites.filter(s=>s.key!==key('N',0,'9')),items).find(x=>x.id==='N');assert(p.readings.crossSlotFixed.review&&p.readings.negativeCorroboration.review);});
test('cross-slot baseline can calibrate symbol with negatives in other slots of the same item',()=>{const t=site('N','nr',0,'1',.7),a=site('N','nr',1,'1',.1),b=site('N','nr',2,'1',.11);assert(crossSlotBaseline(t,[t,a,b],'local')!==null);});

test('direct key calibration measures only registered observable choices',()=>{
 const image={width:120,height:120,pdfPage:{width:30,height:30},pixels:new Uint8ClampedArray(120*120*4).fill(255)};
 const obs={status:'read',registration:{status:'registered'},items:[{id:'M',kind:'mc',review:false,recognitionTrace:{unobservable:false},choices:['A','B','C','D'].map((symbol,j)=>({symbol,evidence:{source:{x:24+j*24,y:40},choiceObservable:j!==3}}))}]};
 const r=collectPythonRegisteredKeySites(image,obs);assert(r.length===4&&r.slice(0,3).every(s=>s.features.fixed?.mean===0)&&!r[3].features.fixed&&!r[3].features.local);
 assert(collectPythonRegisteredKeySites(image,{...obs,registration:{status:'partial'}}).length===0);
});
