globalThis.self=globalThis;
import test from 'node:test';
import assert from 'node:assert/strict';
const {promoteScannerMc,evaluateScannerMc,compareScannerNumerical,thresholds}=await import('../alberta-scanner-test/src/marks-d9jk2.js');

const I=[1,0,0,0,1,0,0,0,1];
const mc={id:'MC1',kind:'mc',choices:'ABCD'.split('').map((symbol,i)=>({symbol,x:22+i*26,y:20,radius:8}))};
const nr=Array.from({length:2},(_,i)=>({id:'NR'+(i+1),kind:'nr',slots:Array.from({length:4},(_,j)=>({id:'S'+j,choices:[...'0123456789',...(j===1||j===2?['.']:[])].map((symbol,k)=>({symbol,x:20+(i*4+j)*27,y:48+k*25,radius:8}))}))}));
const all=[...mc.choices,...nr.flatMap(i=>i.slots.flatMap(s=>s.choices))];
const glyphs=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
function raster(fills=[],options={}){
 const width=240,height=325,values=new Uint8Array(width*height).fill(245);
 for(const c of all)for(let y=c.y-11;y<=c.y+11;y++)for(let x=c.x-11;x<=c.x+11;x++){
  const dx=x-c.x,dy=y-c.y,d=Math.hypot(dx,dy)/c.radius;
  if(d>=.83&&d<=1.13&&c!==options.missing)values[y*width+x]=25;
  if(nr.some(i=>i.slots.some(s=>s.choices.includes(c)))){
   const gx=Math.floor((dx+3)/2),gy=Math.floor((dy+5)/2);
   if(c.symbol==='.'?Math.abs(dx)<=1&&Math.abs(dy-2)<=1:gx>=0&&gx<3&&gy>=0&&gy<5&&glyphs[Number(c.symbol)][gy*3+gx]==='1')values[y*width+x]=25;
  }
  const fill=fills.find(f=>f.c===c);
  if(fill&&d<=.76)values[y*width+x]=fill.gray??25;
 }
 return {width,height,values};
}
const mark=(i,j,d,gray)=>({c:nr[i].slots[j].choices.find(c=>c.symbol===d),gray});
const mcPrimary=(status,rawText,review=false)=>({id:'MC1',kind:'mc',status,rawText,review,inferred:'D',confidence:.99,choices:mc.choices.map(c=>({symbol:c.symbol,evidence:{source:{x:c.x,y:c.y},sourceRadius:c.radius}}))});
const nrPrimary=i=>({id:i.id,kind:'nr',status:'ambiguous',rawText:null,review:true,slots:i.slots.map(s=>({choices:s.choices.map(c=>({symbol:c.symbol,evidence:{source:{x:c.x,y:c.y},sourceRadius:c.radius}}))}))});






const {gradeScan}=await import('../alberta-scanner-test/src/grading.js');
const {attachBatchEvidence,recognitionAuditCsv}=await import('../alberta-scanner-test/src/scanner-bubble-audit.js');
const {createScannerDiagnostics}=await import('../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js');
const {evaluateMcRecovery}=await import('../alberta-scanner-test/src/scanner-mc-dominance-shadow.js');
const primary=()=>mcPrimary('ambiguous',null,true);
const template={id:'t',revision:1,items:[{id:'MC1',kind:'mc',choices:[...'ABCD']}]};
const grade=r=>gradeScan({template,observation:{items:[r]},history:[]},{template,answers:{MC1:'A'}});
function mixed(h,l,pattern='uniform',radius=8){
 const choices=mc.choices.map(c=>({...c,radius})),item={...mc,choices},width=140,height=55,values=new Uint8Array(width*height).fill(245);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(const c of choices){
  const dx=x-c.x,dy=y-c.y,d=Math.hypot(dx,dy)/radius;
  if(d>=.83&&d<=1.13)values[y*width+x]=25;
  if(d<=.76&&c.symbol==='A')values[y*width+x]=Math.round(245-220*h);
  if(d<=.76&&c.symbol==='C'){
   const v=pattern==='uniform'?l:pattern==='patchy'?(dx<-.18*radius?l*2.6:0):pattern==='streak'?(Math.abs(dy)<.2*radius?l*2.6:0):l;
   values[y*width+x]=Math.round(245-220*Math.min(1,v));
  }
 }
 const p={...primary(),choices:choices.map(c=>({symbol:c.symbol,evidence:{source:{x:c.x,y:c.y},sourceRadius:c.radius}}))};
 return {image:{width,height,values},item,p};
}
const run=(h,l,pattern,radius)=>{const x=mixed(h,l,pattern,radius);return promoteScannerMc(x.image,x.item,x.p)};
const {qualifyMcRecovery}=await import('../alberta-scanner-test/src/scanner-mc-dominance-shadow.js');
const {quickBatchCsv}=await import('../alberta-scanner-test/src/scanner-quick-batch-d9jk2.js');
const checks=[
 ['light residual recovered and grade awarded normally',()=>{const r=run(.68,.16);assert(!r.review&&r.rawText==='A'&&r.mcOperationalRecovery.method==='light-residual'&&grade(r).score===1&&grade(r).pending===0);}],
 ['patchy residual recovered and grade awarded normally',()=>{const r=run(.9,.32,'patchy');assert(!r.review&&r.rawText==='A'&&r.mcOperationalRecovery.method==='patchy-residual'&&grade(r).score===1);}],
 ['recovery does not use the key and wrong response gets zero',()=>{const r=run(.68,.16);const g=gradeScan({template,observation:{items:[r]},history:[]},{template,answers:{MC1:'C'}});assert(r.rawText==='A'&&g.score===0&&g.pending===0);}],
 ['strong single and blank remain unchanged',()=>{const a=run(.9,0),b=run(0,0);assert(!a.review&&a.rawText==='A'&&!a.mcOperationalRecovery.accepted&&!b.review&&b.status==='blank'&&!b.mcOperationalRecovery.accepted);}],
 ['uniform moderate rival remains manual review',()=>{const r=run(.9,.32);assert(r.review&&r.mcOperationalRecovery.reason==='spatial-rejected');}],
 ['similar double and substantial rival remain review',()=>{assert(run(.95,.8).review&&run(1,.39).review);}],
 ['weak strongest mark stays unresolved',()=>assert(run(.55,.16).review)],
 ['third substantial mark prevents recovery',()=>{const x=mixed(.9,.16);const c=x.item.choices[1];for(let y=0;y<x.image.height;y++)for(let i=0;i<x.image.width;i++)if(Math.hypot(i-c.x,y-c.y)<=.76*c.radius)x.image.values[y*x.image.width+i]=210;const r=promoteScannerMc(x.image,x.item,x.p);assert(r.review&&r.mcOperationalRecovery.reason==='additional-rival');}],
 ['decisive contrary primary still blocks recovery',()=>{const x=mixed(.68,.16);x.p.review=false;x.p.status='single';x.p.rawText='C';const r=promoteScannerMc(x.image,x.item,x.p);assert(r.review&&r.rawText===null&&r.mcRecovery.status==='control-disagreement');}],
 ['unobservable and missing geometry still block recovery',()=>{const x=mixed(.68,.16);x.p.recognitionTrace={unobservable:true};assert(promoteScannerMc(x.image,x.item,x.p).review);x.p.recognitionTrace={};x.p.choices[0].evidence.source.x=NaN;assert(promoteScannerMc(x.image,x.item,x.p).review);}],
 ['spatial missing and inadequate winner coverage fail closed',()=>{const x=mixed(.68,.16),e=evaluateScannerMc(x.image,x.item,x.p),r=evaluateMcRecovery(x.image,e.reading,x.p);const a={...r,spatialFeatures:r.spatialFeatures.filter(v=>v.symbol!=='C')};assert(!qualifyMcRecovery(a,e.reading).accepted);r.spatialFeatures.find(v=>v.symbol==='A').features.coverage50=.59;assert(qualifyMcRecovery(r,e.reading).reason==='winner-coverage');}],
 ['accepted recovery remains traceable in results CSV but not review questions',()=>{const r=run(.68,.16),g=attachBatchEvidence(grade(r),[r]),csv=quickBatchCsv({results:[{page:1,grade:g}],answers:{MC1:'A'}});assert(g.items[0].recovered&&g.items[0].reason.includes('dominant-mark-recovery (light-residual)')&&!g.items[0].reason.includes('still requires review')&&csv.includes('"final","","MC1 dominant-mark-recovery')&&csv.includes('accepted A via light-residual'));}],
 ['detailed audit preserves baseline rejection and operational acceptance separately',()=>{const r=run(.9,.32,'patchy'),g=attachBatchEvidence(grade(r),[r]),csv=recognitionAuditCsv({results:[{page:1,grade:g}]});assert(csv.includes('MC operational recovery')&&csv.includes('patchy-residual')&&csv.includes('"multiple"')&&csv.includes('"single","no","1"'));}],
 ['aggregate diagnostic counts operational method and no private response',()=>{const d=createScannerDiagnostics('12345678');d.studentReading({status:'read',items:[run(.68,.16),run(.9,.32,'patchy'),run(.9,.32)]});const j=JSON.parse(d.json()),s=j.studentRecognition;assert(j.recognitionRevision==='D9k4s-v22'&&s.mcOperationalRecovery.accepted===2&&s.mcOperationalRecovery.lightResidual===1&&s.mcOperationalRecovery.patchyResidual===1&&s.mcOperationalRecovery.spatialRejected===1&&s.mc.review===1&&!d.json().includes('MC1')&&!d.json().includes('spatialFeatures'));}],
 ['explicit frozen control preserves shadow-only semantics',()=>{const x=mixed(.68,.16),r=promoteScannerMc(x.image,x.item,x.p,{recover:false});assert(r.review&&!r.mcOperationalRecovery&&r.mcRecovery.capped);}]
];
for(const [name,fn] of checks)test(name,fn);
