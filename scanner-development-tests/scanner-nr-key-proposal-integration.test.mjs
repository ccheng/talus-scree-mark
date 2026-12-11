import test from 'node:test';
import assert from 'node:assert/strict';
import {readKeyNrRefined,recoverKeyNrMask,selectLeadingNrKey,auditConfirmedNr} from '../alberta-scanner-test/src/marks-d9jk2.js';
import {readIndependentKey} from '../alberta-scanner-test/src/scanner-key-reader-d9jk2.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {recoveredKeyField} from '../alberta-scanner-test/src/scanner-key-review.js';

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






const checks=[
['provisional suggestion is shown but remains review and counted separately',()=>{const a=readKeyNrRefined(raster([mark(0,0,'1')]),I,nr,[],{selective:true}).get(nr[0].id).mask;const r=selectLeadingNrKey(a,[{status:'multiple',review:true}]);const field=recoveredKeyField(nr[0],r);const item={...r,nrAudit:{grid:nr[0].slots.map(s=>s.choices.map(c=>c.symbol)),final:r}};const d=createScannerDiagnostics('12345678');d.nrKeyTruth(auditConfirmedNr([item],{[item.id]:'1'}));const j=JSON.parse(d.json());assert(field.value==='1'&&field.provisional&&field.label.includes('multiple')&&r.review&&j.nrKeyTruth.final.proposalExact===1&&j.nrKeyTruth.final.exact===0&&!JSON.stringify(j).includes('provisionalText'));}],
['primary multiple has empty field',()=>{const a=readKeyNrRefined(raster([mark(0,0,'1'),mark(0,0,'2')]),I,nr,[],{selective:true}).get(nr[0].id).mask;const r=selectLeadingNrKey(a);assert(recoveredKeyField(nr[0],r).value===''&&r.status==='multiple');}],
['recovery restores artificially withheld clean glyph without answer input',()=>{const image=raster([mark(0,0,'1')]),proposed=nr.map(i=>({...i,slots:i.slots.map(s=>({...s,choices:s.choices.map(c=>({...c,provenance:'measured'}))}))}));const a=readKeyNrRefined(image,I,proposed,[],{selective:true});const first=a.get(nr[0].id).mask.slots[0].choices.find(c=>c.symbol==='2');Object.assign(first,{state:'unknown',signal:null,probability:null});const b=recoverKeyNrMask(image,I,proposed,a).get(nr[0].id);assert(b.slots[0].choices.find(c=>c.symbol==='2').state==='unfilled'&&b.nrRecoveryTrace.recovered===1);}],
['integrated key reader includes recovery and proposal diagnostics',()=>{const proposed=nr.map(i=>({...i,slots:i.slots.map(s=>({...s,choices:s.choices.map(c=>({...c,provenance:'measured'}))}))}));const geometry={authorization:'geometry-proposal-only',nr:{status:'review',authorization:'geometry-proposal-only',blocks:[{items:proposed}]}};const profile={components:[{kind:'nr',items:nr}]};const r=readIndependentKey({profile,geometry,keyGray:raster([mark(0,0,'1'),mark(1,0,'2')]),keyMatrix:I});const d=createScannerDiagnostics('12345678');d.keyReading(r);d.nrKeyTruth(auditConfirmedNr(r.items,{[nr[0].id]:'1',[nr[1].id]:'2'}));const j=JSON.parse(d.json());assert(r.authorization==='teacher-key-confirmation-required'&&j.keyReading.nrKeyRecoveredMask.items===2&&j.nrKeyTruth.recoveredMask.tp===2&&j.recognitionRevision==='D9k4s-v14.1'&&!JSON.stringify(j).includes('provisionalText')&&!JSON.stringify(j).includes('rawText'));}]
];
for(const [name,fn] of checks)test(name,fn);
