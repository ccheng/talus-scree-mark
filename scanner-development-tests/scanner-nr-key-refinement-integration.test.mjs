import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRefinedNrKey} from '../alberta-scanner-test/src/marks-d9jk2.js';
import {readIndependentKey} from '../alberta-scanner-test/src/scanner-key-reader-d9jk2.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';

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





const tests=[
['key refinement integrated with teacher confirmation and aggregate diagnostics',()=>{const proposed=nr.map(i=>({...i,slots:i.slots.map(s=>({...s,choices:s.choices.map(c=>({...c,x:c.x+1.5,y:c.y-.8,radius:c.radius*.86,provenance:'measured'}))}))}));const geometry={authorization:'geometry-proposal-only',nr:{status:'review',authorization:'geometry-proposal-only',blocks:[{items:proposed}]}};const profile={components:[{kind:'nr',items:nr}]};const r=readIndependentKey({profile,geometry,keyGray:raster([mark(0,0,'1')]),keyMatrix:I});const d=createScannerDiagnostics('12345678');d.keyReading(r);const j=JSON.parse(d.json());assert(r.authorization==='teacher-key-confirmation-required'&&j.keyReading.nrKeyMeasurement.refined===84&&j.keyReading.nrKeyMeasurement.shifted>60&&j.keyReading.nrKeyRefined.items===2&&!JSON.stringify(j).includes('rawText')&&!JSON.stringify(j).includes('pattern'));}],
['refinement never conceals earlier multiple or decisive conflict',()=>{const r={selected:{status:'single',rawText:'1   ',review:false},trace:{refinedInk:42,sites:42}};const a=selectRefinedNrKey({status:'multiple',review:true,rawText:null},r),b=selectRefinedNrKey({status:'single',rawText:'2   ',review:false},r);assert(a.review&&a.provisionalWrong&&b.review&&b.rawText===null);}],
['refinement cannot bypass a missing outline',()=>{const a=selectRefinedNrKey({status:'ambiguous',review:true},{selected:{status:'single',review:false,rawText:'1   '},trace:{refinedInk:41,sites:42}});assert(a.review);}],
['refined single can replace prior abstention',()=>{const a=selectRefinedNrKey({status:'ambiguous',review:true},{selected:{status:'single',review:false,rawText:'1   '},trace:{refinedInk:42,sites:42}});assert(!a.review&&a.rawText==='1   ');}]
];
for(const [name,fn] of tests)test(name,fn);
