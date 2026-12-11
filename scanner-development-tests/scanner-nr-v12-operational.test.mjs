import test from 'node:test';
import assert from 'node:assert/strict';
import {selectOperationalScannerNr,compareScannerNumerical} from '../alberta-scanner-test/src/marks-d9jk2.js';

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
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
import {parseStudentNrReference,auditStudentNrPage} from '../alberta-scanner-test/src/scanner-nr-reference-audit.js';
const primary=()=>nrPrimary(nr[0]);
const reading=(raw='12  ')=>({kind:'nr',status:raw==='    '?'blank':'single',review:false,rawText:raw,slots:[...raw].map(c=>({symbol:c===' '?null:c,status:c===' '?'blank':'single',review:false}))});
const pick=(p,c,e=null,m=null)=>selectOperationalScannerNr(p,c,e,m);
const template={id:'t',revision:1,items:[{id:nr[0].id,kind:'nr',slots:nr[0].slots.map(s=>s.choices.map(c=>c.symbol))}]};
const grade=r=>gradeScan({template,observation:{items:[r]},history:[]},{template,answers:{[nr[0].id]:'12'}});
const checks=[
 ['real raster promotion changes operational grading',()=>{const p=nr.map(nrPrimary);const r=compareScannerNumerical(raster([mark(0,0,'1'),mark(0,1,'2')]),nr,p,[],null,{promote:true});assert(r[0].rawText==='12  '&&!r[0].review&&grade(r[0]).score===1&&grade(r[0]).pending===0);assert(r[0].nrStudentAudit.primary.review&&r[0].nrStudentAudit.operational.rawText==='12  ');}],
 ['default shadow remains unchanged',()=>{const r=compareScannerNumerical(raster([mark(0,0,'1')]),nr,nr.map(nrPrimary));assert(r[0].review&&r[0].rawText===null&&!r[0].nrOperational);}],
 ['real raster blank is decisive, not credit',()=>{const r=compareScannerNumerical(raster(),nr,nr.map(nrPrimary),[],null,{promote:true})[0];assert(r.status==='blank'&&!r.review&&grade(r).score===0&&grade(r).pending===0);}],
 ['real raster multiple stays pending',()=>{const r=compareScannerNumerical(raster([mark(0,0,'1'),mark(0,0,'2')]),nr,nr.map(nrPrimary),[],null,{promote:true})[0];assert(r.review&&r.rawText===null&&grade(r).pending===1);}],
 ['nested ensemble disagreement vetoes decisive mask',()=>{const r=pick(primary(),reading(),{review:true,nrEnsembleTrace:{conflict:true}},reading());assert(r.review&&r.nrOperational.reason==='nr-engine-disagreement');}],
 ['nested multiple vetoes decisive mask',()=>{assert(pick(primary(),reading(),{review:true,nrEnsembleTrace:{multiple:true}}).status==='multiple');}],
 ['decisive CP29 disagreement vetoes promotion',()=>{assert(pick({...primary(),...reading('34  '),slots:primary().slots},reading()).review);}],
 ['unobservable geometry blocks promotion',()=>{assert(pick({...primary(),recognitionTrace:{unobservable:true}},reading()).review);}],
 ['missing geometry fails closed on real raster',()=>{const p=nr.map(nrPrimary);p[0].slots[0].choices[0].evidence.source.x=NaN;assert(compareScannerNumerical(raster(),nr,p,[],null,{promote:true})[0].review);}],
 ['invalid format or malformed slot evidence fails closed',()=>{assert(pick(primary(),reading('01  ')).review);const r=reading();r.slots[0].symbol='9';assert(pick(primary(),r).review);}],
 ['unavailable ensemble fails closed even if CP29 was decisive',()=>{assert(pick({...primary(),status:'single',review:false,rawText:'12  '},null).review);}],
 ['MC remains identical',()=>{const m=mcPrimary('single','A');assert(pick(m,reading())===m);}],
 ['accepted slots consistent, CP29 confidence not misrepresented',()=>{const r=pick({...primary(),confidence:.01,recognitionTrace:{lowConfidence:true}},reading());assert(!r.review&&!('confidence' in r)&&!r.recognitionTrace.lowConfidence&&r.slots[0].symbol==='1'&&r.slots[2].status==='blank');}],
 ['operational audit and diagnostics are aggregate only',()=>{const r=compareScannerNumerical(raster([mark(0,0,'1'),mark(0,1,'2')]),nr,nr.map(nrPrimary),[],null,{promote:true});const ref=parseStudentNrReference('Page,Question,Response\n1,NR1,12');const a=auditStudentNrPage(ref,1,template,r,{NR1:'12'});assert(a.engines.operational.exact===1&&a.engines.operational.gradeAgree===1&&a.engines.primary.review===1);const d=createScannerDiagnostics('12345678');d.studentReading({status:'read',items:r});d.studentReferenceStart({kind:'teacher-reference',expected:1});d.studentReferencePage(a);const j=JSON.parse(d.json());assert(j.recognitionRevision==='D9k4s-v14.1'&&j.studentRecognition.nrOperational.accepted>=1&&j.nrStudentReference.engines.operational.exact===1&&!JSON.stringify(j).includes('rawText')&&!JSON.stringify(j).includes('NR1'));}]
];
for(const [name,fn] of checks)test(name,fn);
