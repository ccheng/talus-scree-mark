import test from 'node:test';
import assert from 'node:assert/strict';
import {frameObservability,choiceObservabilityForSlot,prepareRecoveryObservation} from '../alberta-scanner-test/src/scanner-observability-v24.js';
import {recoverV22Acquisition} from '../alberta-scanner-test/src/scanner-acquisition-v22.js';
import {lowerTailNoise,normalizePageSignals,adaptiveApertureGroup,attachV24Variance,v24VarianceReaders} from '../alberta-scanner-test/src/scanner-variance-v24.js';
import {calibratePythonKey,pythonPeerBaselines,pythonPageResiduals,collectPythonStudentSites,collectPythonKeySites,attachPythonStudentShadow,auditPythonKeyHeldOut,pythonReaders} from '../alberta-scanner-test/src/scanner-python-method-v24.js';
import {studentAuditEngines,parseStudentNrReference,auditStudentNrPage} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
import {recognitionAuditCsv} from '../alberta-scanner-test/src/scanner-bubble-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
const key=(id,j,s)=>JSON.stringify([id,j,s]);
const pose=(n,bad)=>frameObservability(Array.from({length:n},(_,i)=>({quality:{usable:i!==bad,backgroundSpread:.01}})),.1);
test('per-choice producer retains the original aggregate and every choice',()=>{for(const n of [4,10,11]){const p=pose(n,n-1);assert(!p.observable&&p.choiceObservable.length===n&&p.choiceObservable[n-1]===false);assert(p.choiceObservable.slice(0,-1).every(Boolean));}});
test('two poses of 11 choices are not two bubble flags',()=>{const a=pose(11,8),b=pose(11,10),f=choiceObservabilityForSlot([a.observable,b.observable],[a.choiceObservable,b.choiceObservable],11);assert(f.length===11&&!f[8]&&!f[10]&&f.filter(Boolean).length===9);});
test('inconsistent or incomplete producer evidence remains unknown',()=>{assert(choiceObservabilityForSlot([true,false],[[true,true],[true,true]],2)===null);assert(choiceObservabilityForSlot([true,false],[[true,true],[true]],2)===null);assert(choiceObservabilityForSlot([true,false],undefined,2)===null);});
test('background-spread criterion is identical to existing aggregate gate',()=>{const p=frameObservability([{quality:{usable:true,backgroundSpread:.3}},{quality:{usable:true,backgroundSpread:.05}}],.1);assert(!p.observable&&!p.choiceObservable[0]&&p.choiceObservable[1]);});
const fixture=()=>{const slots=Array.from({length:4},(_,j)=>({choices:['1','2','3'].map((symbol,k)=>({symbol,evidence:{source:{x:28+j*40,y:35+k*40},sourceRadius:8,observable:null,choiceObservable:!(j===0&&k===0)}}))}));const item={id:'N',kind:'nr',recognitionTrace:{unobservable:true},review:true,rawText:null,slots};const g={byKey:new Map(slots.flatMap((s,j)=>s.choices.map(c=>[key('N',j,c.symbol),{radius:8,ratio:1,cap:1.15}])))};return {item,g,observation:{items:[item]}};};
const image={width:180,height:180,pdfPage:{width:45,height:45},pixels:new Uint8ClampedArray(180*180*4).fill(255)};
test('corrected recovery projection leaves original v22 input untouched',()=>{const f=fixture(),snap=JSON.stringify(f.observation),p=prepareRecoveryObservation(f.observation);assert(JSON.stringify(f.observation)===snap&&p.items[0].slots[0].choices[0].evidence.observable===false&&p.items[0].slots[0].choices[1].evidence.observable===true&&p.items[0].review);});
test('corrected projection reaches actual recovery gate instead of missing observability',()=>{const f=fixture(),fit=(gray,m,c)=>({region:{x:c.x,y:c.y},outerRadius:c.radius,shift:0,edgeRms:.02});const old=recoverV22Acquisition(image,f.observation,f.g,[],1,{fitRing:fit}),next=recoverV22Acquisition(image,prepareRecoveryObservation(f.observation),f.g,[],1,{fitRing:fit});assert(old.summary.missingObservability===12&&next.summary.missingObservability===0&&next.summary.recovered===12&&next.measurements.length===12);});
const pair=(a,b,as=.04,bs=.04)=>[{symbol:'1',x:a,delta:{signal:a,spread:as}},{symbol:'2',x:b,delta:{signal:b,spread:bs}}];
test('adaptive weak signal clears only qualified ambiguity',()=>{const r=adaptiveApertureGroup(pair(.23,.01),.012,.20);assert(r.status==='single'&&r.symbol==='1');});
test('all rival uncertainty bounds are checked',()=>{const p=[...pair(.23,.02),{symbol:'3',x:.01,delta:{signal:.01,spread:.3}}];assert(adaptiveApertureGroup(p,.012,.20).review);});
test('large page noise and absent uncertainty cannot promote a response',()=>{assert(adaptiveApertureGroup(pair(.23,.01),.08,.20).review);const p=pair(.23,.01);p[0].delta.spread=null;assert(adaptiveApertureGroup(p,.012,.20).review);assert(adaptiveApertureGroup(pair(.23,.01),null,.20).review);});
test('old decisive, multiple and blank classifications preserved',()=>{assert(adaptiveApertureGroup(pair(.50,.01),.012,.20).symbol==='1');assert(adaptiveApertureGroup(pair(.8,.4),.012,.18).status==='multiple');assert(adaptiveApertureGroup(pair(.09,.01),.012,.18).status==='blank');});
test('lower-tail MAD and normalization preserve original inputs and reject insufficient noise data',()=>{assert(lowerTailNoise([0,1,2])===null&&lowerTailNoise(Array.from({length:16},(_,i)=>i*.001))>=.012);const rows=[{itemId:'n',slot:0,symbol:'1',delta:{signal:.3}},{itemId:'n',slot:0,symbol:'2',delta:{signal:.1}}],s=JSON.stringify(rows),v=normalizePageSignals(rows);assert(JSON.stringify(rows)===s&&v.every(x=>Number.isFinite(x.x)));});
const feature=mean=>({mean,median:mean,coverage:mean,sd:.02,quadrant:mean,connected:mean});
const site=(id,kind,slot,symbol,mean,page=1,low=.02)=>({key:key(id,slot,symbol),itemId:id,kind,slot,symbol,page,low,features:{fixed:feature(mean),local:feature(mean)}});
const mc=Array.from({length:4},(_,j)=>['A','B','C','D'].map((s,k)=>site('M'+j,'mc',0,s,k===0?.8:.01+k*.005))).flat();
const nr=(id,mark)=>Array.from({length:4},(_,j)=>Array.from({length:10},(_,k)=>site(id,'nr',j,String(k),.07+k*.002+j*.002+(String(k)===mark?.65:0)))).flat();
const answers={M0:'A',M1:'A',M2:'A',M3:'A',N:'1111',O:'2222'};
test('key calibration excludes teacher-confirmed positives and supports distinct negative sites',()=>{const sites=[...mc,...nr('N','1'),...nr('O','2')],c=calibratePythonKey(sites,answers,'fixed');assert(c.positiveControls===4&&c.negativeControls===12&&c.ks>.7&&c.nrSymbols===10&&c.nr.get('1')<.10);});
test('held-out key item excluded entirely from its calibration',()=>{const rows=[...mc,...nr('N','1'),...nr('O','2')],c=calibratePythonKey(rows,answers,'local',{excludeItem:'N'}),other=rows.filter(s=>s.itemId!=='N');assert(c.nr.get('1')===calibratePythonKey(other,answers,'local').nr.get('1'));assert(!c.nr.has('2'));});
test('peer baseline cannot use target page or duplicate positions',()=>{const bank=[1,2,3].flatMap(j=>[1,2,3].map(p=>site('N','nr',j,'1',p===1?.9:.10,p)));assert(Math.abs(pythonPeerBaselines(bank,1,'local').get('1')-.10)<1e-8);assert(!pythonPeerBaselines(bank.filter(s=>s.slot!==3),1,'local').has('1'));});
test('documented normalization computes shading cap and robust residual without reference answers',()=>{const cal=calibratePythonKey([...mc,...nr('N','1'),...nr('O','2')],answers,'local');const page=[...mc,...nr('N','1'),...nr('O','2')].map((s,k)=>({...s,features:{...s.features,local:feature(s.features.local.mean+((k*17)%13)*.001)}}));const p=pythonPageResiduals(page,'local',cal);assert(p&&p.S<=cal.ks&&p.noise>=.012&&p.byKey.size===80);});
test('disk sampling uses qualified geometry and does not retain raster coordinates',()=>{const f=fixture(),sites=f.item.slots.flatMap((g,j)=>g.choices.map(c=>({key:key('N',j,c.symbol),measure:{},low:.01}))),r=collectPythonStudentSites(image,f.observation,sites,1);assert(r.length===12&&r.every(s=>s.features.fixed?.mean===0&&!('p' in s)));const n=collectPythonStudentSites(image,f.observation,[],1);assert(n.every(s=>!s.features.local&&!s.features.fixed));});
test('key measurement has independent geometry and does not require answer labels',()=>{const f=fixture(),g={authorization:'geometry-proposal-only',nr:{blocks:[{items:[{id:'N',slots:f.item.slots.map(s=>({choices:s.choices.map(c=>({symbol:c.symbol,x:c.evidence.source.x,y:c.evidence.source.y}))}))}]}]}},r=collectPythonKeySites(image,g,[1,0,0,0,1,0,0,0,1]);assert(r.length===12&&r.every(s=>s.features.fixed&&s.features.fixed.mean===0));});
test('missing calibration produces review and immutable prior decisions',()=>{const f=fixture(),snap=JSON.stringify(f.observation),v=attachV24Variance(f.observation,[],[],f.g),p=attachPythonStudentShadow(v.observation,[],[],null,1);assert(JSON.stringify(f.observation)===snap&&p.observation.items[0].review&&p.observation.items[0].bubbleAudit.length===9&&p.observation.items[0].bubbleAudit.every(a=>a.shadow&&!a.selected));});
test('all nine v24 readers are in independent comparator and aggregate diagnostics',()=>{const names=[...v24VarianceReaders,...pythonReaders].map(e=>e.key);assert(names.length===9&&names.every(n=>studentAuditEngines.includes(n)));const d=createScannerDiagnostics('12345678');d.v24Page(Object.fromEntries(names.map(n=>[n,{items:1,review:1,secret:'DO_NOT_EXPORT'}])));d.v24KeyOracle({items:1,review:1,secret:'DO_NOT_EXPORT'});const j=JSON.parse(d.json());assert(names.every(n=>j.v24.readers[n].items===1)&&!d.json().includes('DO_NOT_EXPORT'));});

test('actual synthetic raster rings qualify the corrected recovery path',()=>{
 const f=fixture(),raster={...image,pixels:new Uint8ClampedArray(image.pixels)};
 for(const g of f.item.slots)for(const c of g.choices){const {x,y}=c.evidence.source;
  for(let dy=-10;dy<=10;dy++)for(let dx=-10;dx<=10;dx++){const d=Math.hypot(dx,dy),coverage=Math.max(0,Math.min(1,8.4-d,d-5.8)),v=Math.round(255*(1-coverage));for(let k=0;k<3;k++)raster.pixels[((y+dy)*raster.width+x+dx)*4+k]=v;}}
 const a=recoverV22Acquisition(raster,prepareRecoveryObservation(f.observation),f.g,[],1);
 assert(a.summary.qualifiedItems===1&&a.summary.recovered===12&&a.measurements.every(s=>s.measure));
});
test('documented-method student shadow resolves synthetic strong marks without changing operational review',()=>{
 const keySites=[...mc,...nr('N','1'),...nr('O','2')],cal=Object.fromEntries(['fixed','local'].map(m=>[m,calibratePythonKey(keySites,answers,m)]));
 const student=[...mc,...nr('N','1'),...nr('O','2')].map((s,k)=>({...s,features:Object.fromEntries(['fixed','local'].map(m=>[m,feature(s.features[m].mean+((k*17)%13)*.001)]))}));
 const items=['N','O'].map(id=>({id,kind:'nr',review:true,rawText:null,slots:Array.from({length:4},()=>({choices:Array.from({length:10},(_,k)=>({symbol:String(k)}))}))}));
 const o={items},before=JSON.stringify(o),r=attachPythonStudentShadow(o,student,[],cal,1);
 assert(JSON.stringify(o)===before&&r.observation.items.every(i=>i.review&&i.rawText===null));
 assert(r.observation.items[0].nrStudentAudit.v24PythonLocalKey.rawText==='1111'&&r.observation.items[1].nrStudentAudit.v24PythonLocalKey.rawText==='2222');
 assert(r.observation.items.every(i=>i.nrStudentAudit.v24PythonLocalPeer.review));
});

test('Python audit appends feature columns and preserves earlier fields',()=>{
 const a={engine:'synthetic',selected:false,shadow:true,status:'single',response:'1   ',groups:[{slot:1,status:'single',choices:[{symbol:'1',pythonDisk:{mode:'local',baseline:'key',mean:.6,d1:.5,d2:.4,d3:.3,noise:.012,S:.5,T:.2}}]}]};
 const grade={items:[{id:'N',raw:'1   ',recognitionStatus:'single',pending:false,points:1,bubbleAudit:[a]}]};
 const csv=recognitionAuditCsv({results:[{page:1,grade}]});
 assert(csv.includes('Python sampling mode')&&csv.includes('Python threshold T')&&csv.includes('"local","key","0.600"'));
 assert(csv.includes('"Aperture witness observations","Python sampling mode"'));
});
