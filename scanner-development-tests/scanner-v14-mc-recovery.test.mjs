import test from 'node:test';
import assert from 'node:assert/strict';
import {promoteScannerMc as promoteOperationalMc,evaluateScannerMc,compareScannerNumerical,thresholds} from '../alberta-scanner-test/src/marks-d9jk2.js';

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






import {gradeScan} from '../alberta-scanner-test/src/grading.js';
import {attachBatchEvidence,recognitionAuditCsv} from '../alberta-scanner-test/src/scanner-bubble-audit.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {evaluateMcRecovery} from '../alberta-scanner-test/src/scanner-mc-dominance-shadow.js';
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
const promoteScannerMc=(gray,item,primary)=>promoteOperationalMc(gray,item,primary,{recover:false});
const run=(h,l,pattern,radius)=>{const x=mixed(h,l,pattern,radius);return promoteScannerMc(x.image,x.item,x.p)};
const checks=[
 ['strong single remains accepted and no shadow proposal',()=>{const r=run(.90,0);assert(!r.review&&r.rawText==='A'&&r.mcRecovery.status==='not-applicable');}],
 ['blank remains blank',()=>{const r=run(0,0);assert(!r.review&&r.status==='blank'&&!r.mcRecovery.candidate);}],
 ['similar strong doubles remain rejected',()=>{const r=run(.95,.8);assert(r.review&&r.mcRecovery.status==='rejected');}],
 ['unequal but substantial doubles remain rejected by cap',()=>{const r=run(1,.39);assert(r.review&&!r.mcRecovery.capped&&r.mcRecovery.relative);}],
 ['low strong mark is not rescued',()=>{const r=run(.55,.16);assert(r.review&&!r.mcRecovery.capped);}],
 ['uniform unequal intentional double passes scalar but not spatial gate',()=>{const r=run(.90,.32);assert(r.review&&r.mcRecovery.capped&&!r.mcRecovery.spatial&&r.mcRecovery.candidate==='A');}],
 ['uniform faint competing mark passes scalar but not spatial gate',()=>{const r=run(.68,.16);assert(r.review&&r.mcRecovery.capped&&!r.mcRecovery.spatial);}],
 ['patchy residual is a spatial candidate yet not graded',()=>{const r=run(.90,.32,'patchy');assert(r.review&&r.mcRecovery.spatial&&grade(r).score===0&&grade(r).pending===1);}],
 ['partial intentional fill indistinguishable from patchy erasure',()=>{const r=run(.90,.32,'patchy');assert(r.mcRecovery.spatial&&r.review);}],
 ['primary disagreement veto',()=>{const x=mixed(.9,.32);x.p.review=false;x.p.status='single';x.p.rawText='C';const r=promoteScannerMc(x.image,x.item,x.p);assert(r.review&&r.mcRecovery.status==='control-disagreement'&&!r.mcRecovery.candidate);}],
 ['unobservable primary veto',()=>{const x=mixed(.9,.32);x.p.recognitionTrace={unobservable:true};const r=promoteScannerMc(x.image,x.item,x.p);assert(r.review&&r.mcRecovery.status==='unavailable');}],
 ['missing geometry veto',()=>{const x=mixed(.9,.32);x.p.choices[0].evidence.source.x=NaN;const r=promoteScannerMc(x.image,x.item,x.p);assert(r.review&&r.mcRecovery.status==='unavailable');}],
 ['review reason explicitly says shadow proposal not graded',()=>{const r=run(.9,.32),g=attachBatchEvidence(grade(r),[r]);assert(g.items[0].reason.includes('experimental recovery candidate A')&&g.items[0].reason.includes('still requires review')&&g.pending===1);}],
 ['audit exposes per-bubble spatial features and shadow decisions',()=>{const r=run(.9,.32),g=attachBatchEvidence(grade(r),[r]),csv=recognitionAuditCsv({results:[{page:1,grade:g}]});assert(csv.includes('MC recovery candidate')&&csv.includes('Spatial spread')&&csv.includes('scalar-candidate')&&csv.split('\r\n').length===6);}],
 ['aggregate diagnostic includes counts only',()=>{const r=run(.9,.32),d=createScannerDiagnostics('12345678');d.studentReading({status:'read',items:[r]});const j=JSON.parse(d.json());assert(j.recognitionRevision==='D9k4s-v16'&&j.studentRecognition.mcRecovery.scalarCandidate===1&&j.studentRecognition.mc.review===1&&!d.json().includes('MC1')&&!d.json().includes('spatialFeatures'));}]
];
for(const [name,fn] of checks)test(name,fn);
