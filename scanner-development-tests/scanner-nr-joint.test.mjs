import test from 'node:test';
import assert from 'node:assert/strict';
import {inferNumericalGrid,interpretNumericalGrid,readScannerNumericalJoint,compareNrJoint} from '../alberta-scanner-test/src/marks-d9jk2.js';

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
 ['blank grid',()=>{const r=readScannerNumericalJoint(raster(),I,nr);assert(r.every(x=>x.status==='blank'&&!x.review));}],
 ['1111 remains valid',()=>{const r=readScannerNumericalJoint(raster([0,1,2,3].map(j=>mark(0,j,'1'))),I,nr);assert(r[0].rawText==='1111'&&!r[0].review);}],
 ['decimal and trailing blanks',()=>{const r=readScannerNumericalJoint(raster([mark(0,0,'1'),mark(0,1,'.'),mark(0,2,'1'),mark(1,0,'8')]),I,nr);assert(r[0].rawText==='1.1 '&&r[1].rawText==='8   ');}],
 ['double marks not suppressed',()=>{const r=readScannerNumericalJoint(raster([mark(0,0,'1'),mark(0,0,'2')]),I,nr);assert(r[0].status==='multiple'&&r[0].review&&r[0].provisionalWrong&&r[0].rawText===null);}],
 ['triple marks same disposition',()=>{const r=readScannerNumericalJoint(raster([mark(0,0,'1'),mark(0,0,'2'),mark(0,0,'3')]),I,nr);assert(r[0].status==='multiple'&&r[0].provisionalWrong);}],
 ['whole digit row filled without independent print is uncertain',()=>{const r=readScannerNumericalJoint(raster(nr.flatMap((i,j)=>i.slots.map((s,k)=>mark(j,k,'8')))),I,nr);assert(r.every(x=>x.review));}],
 ['internal blank remains invalid',()=>{const r=readScannerNumericalJoint(raster([mark(0,0,'1'),mark(0,2,'2')]),I,nr);assert(r[0].review&&r[0].reasons.includes('nr-format'));}],
 ['leading zero remains invalid',()=>{const r=readScannerNumericalJoint(raster([mark(0,0,'0'),mark(0,1,'2')]),I,nr);assert(r[0].review);}],
 ['iteration cap fails closed',()=>{const r=readScannerNumericalJoint(raster([mark(0,0,'1')]),I,nr,{maxIterations:0});assert(r.every(x=>x.review&&!x.nrJointTrace.converged));}],
 ['missing outline remains uncertain',()=>{const r=readScannerNumericalJoint(raster([],{missing:nr[0].slots[0].choices[0]}),I,nr);assert(r[0].review);}],
 ['probabilities not normalized per slot',()=>{const r=readScannerNumericalJoint(raster([mark(0,0,'1'),mark(0,0,'2')]),I,nr);assert(r[0].slots[0].choices.filter(c=>c.probability>=.85).length===2);}],
 ['vertical feedback acquires varied glyph cohort',()=>{const pattern=v=>[v,v,0,0,0,0,0,0];const a={symbol:'1',slot:'a',score:.10,paper:.75,radius:8,pattern:pattern(.4)},b={symbol:'1',slot:'b',score:.22,paper:.75,radius:8,pattern:pattern(.88)},c={symbol:'2',slot:'a',score:.95,paper:0,radius:8,pattern:Array(8).fill(.95)},d={...c,slot:'b'},e={symbol:'2',slot:'c',score:.10,paper:.75,radius:8,pattern:pattern(.4)},f={...e,slot:'d'};const r=inferNumericalGrid([a,b,c,d,e,f]);assert(r.initial.get(a).baseline===null&&r.state.get(a).baseline!==null&&r.acquired===2&&r.converged);}],
 ['vertical off control cannot acquire same cohort',()=>{const pattern=v=>[v,v,0,0,0,0,0,0];const a={symbol:'1',slot:'a',score:.10,paper:.75,radius:8,pattern:pattern(.4)},b={symbol:'1',slot:'b',score:.22,paper:.75,radius:8,pattern:pattern(.88)},c={symbol:'2',slot:'a',score:.95,paper:0,radius:8,pattern:Array(8).fill(.95)},d={...c,slot:'b'},e={symbol:'2',slot:'c',score:.10,paper:.75,radius:8,pattern:pattern(.4)},f={...e,slot:'d'};const r=inferNumericalGrid([a,b,c,d,e,f],{vertical:false});assert(r.state.get(a).baseline===null&&r.acquired===0);}]
];
for(const [name,fn] of checks)test(name,fn);
