import test from 'node:test';
import assert from 'node:assert/strict';
import {collectNrWitnessPage,collectScannerNrWitnesses,readScannerNumericalCross,arbitrateNrReadings,readNrEnsemble,compareNrEnsemble,readScannerNumerical} from '../alberta-scanner-test/src/marks-d9jk2.js';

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
['external witnesses recover a fully marked same-digit row',()=>{const bank=[1,2,3,4].flatMap(p=>collectNrWitnessPage(raster(),I,nr,p));const r=readScannerNumericalCross(raster(nr.flatMap((i,j)=>i.slots.map((s,k)=>mark(j,k,'8')))),I,nr,bank);assert(r.every(x=>x.rawText==='8888'&&!x.review&&x.nrJointTrace.externalSites===42));}],
['cross-page requires three independent pages',()=>{const bank=[1,2,3].flatMap(p=>collectNrWitnessPage(raster(),I,nr,p));const r=readScannerNumericalCross(raster(),I,nr,bank,1);assert(r.every(x=>x.review&&!x.nrJointTrace.crossCompatible));}],
['witness bank contains no coordinates or answers',()=>{const bank=collectNrWitnessPage(raster(),I,nr,1);assert(bank.length===11&&bank.every(x=>Object.keys(x).every(k=>['symbol','page','score','radius','pattern','witnesses'].includes(k))));}],
['incompatible print is rejected',()=>{const bank=[1,2,3].flatMap(p=>collectNrWitnessPage(raster(),I,nr,p)).map(v=>({...v,pattern:v.pattern.map(x=>1-x)}));const r=readScannerNumericalCross(raster(),I,nr,bank);assert(r.every(x=>x.review&&!x.nrJointTrace.crossCompatible));}],
['cross-page preserves double marks',()=>{const bank=[1,2,3].flatMap(p=>collectNrWitnessPage(raster(),I,nr,p));const r=readScannerNumericalCross(raster([mark(0,0,'1'),mark(0,0,'2')]),I,nr,bank);assert(r[0].status==='multiple'&&r[0].provisionalWrong&&r[0].review);}],
['cross-page preserves missing outline',()=>{const bank=[1,2,3].flatMap(p=>collectNrWitnessPage(raster(),I,nr,p));const r=readScannerNumericalCross(raster([],{missing:nr[0].slots[0].choices[0]}),I,nr,bank);assert(r[0].review);}],
['ensemble permits complementary decisive evidence',()=>{const r=arbitrateNrReadings([{status:'ambiguous',review:true},{status:'single',review:false,rawText:'1   '}]);assert(!r.review&&r.rawText==='1   ');}],
['ensemble disagreement never votes away minority',()=>{const a={status:'single',review:false,rawText:'1   '},b={...a,rawText:'2   '};const r=arbitrateNrReadings([a,a,b]);assert(r.review&&r.rawText===null&&r.nrEnsembleTrace.conflict);}],
['ensemble multiple veto even with unavailable other slot',()=>{const r=arbitrateNrReadings([{status:'single',review:false,rawText:'1   '},{status:'unreadable',review:true,slots:[{status:'multiple'}]}]);assert(r.status==='multiple'&&r.review&&r.provisionalWrong&&r.rawText===null);}],
['cross-page and ensemble integration',()=>{const bank=[1,2,3].flatMap(p=>collectNrWitnessPage(raster(),I,nr,p));const image=raster(nr.flatMap((i,j)=>i.slots.map((s,k)=>mark(j,k,'8'))));const r=readNrEnsemble(image,I,nr,readScannerNumerical(image,I,nr),bank);assert(r.get(nr[0].id).combined.rawText==='8888'&&!r.get(nr[0].id).combined.review&&r.get(nr[0].id).local.review);}]
];
for(const [name,fn] of checks)test(name,fn);

test('initial-to-final definitive conflict vetoes ensemble',()=>{const a={status:'single',review:false,rawText:'1   ',nrJointTrace:{initialConflict:true}},b={status:'single',review:false,rawText:'1   '};const r=arbitrateNrReadings([a,b]);assert(r.review&&r.nrEnsembleTrace.conflict&&r.rawText===null);});
