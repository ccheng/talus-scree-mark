import test from 'node:test';
import assert from 'node:assert/strict';
import {refineKeyNrRing,readKeyNrRefined,collectNrWitnessPage} from '../alberta-scanner-test/src/marks-d9jk2.js';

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
 ['refined key clean repeated digits',()=>{const bank=[1,2,3].flatMap(p=>collectNrWitnessPage(raster(),I,nr,p));const a=readKeyNrRefined(raster([0,1,2,3].map(j=>mark(0,j,'1'))),I,nr,bank).get(nr[0].id);assert(a.selected.rawText==='1111'&&!a.selected.review&&a.trace.refined===42);}],
 ['offset and radius error recovered on flatbed',()=>{const shifted=nr.map(i=>({...i,slots:i.slots.map(s=>({...s,choices:s.choices.map(c=>({...c,x:c.x+1.5,y:c.y-.8,radius:c.radius*.86}))}))}));const a=readKeyNrRefined(raster([mark(0,0,'1')]),I,shifted).get(nr[0].id);assert(a.selected.rawText==='1   '&&!a.selected.review&&a.trace.shifted>30&&a.trace.radiusChanged>30);}],
 ['key mask preserves multiple marks',()=>{const a=readKeyNrRefined(raster([mark(0,0,'1'),mark(0,0,'2')]),I,nr).get(nr[0].id);assert(a.mask.status==='multiple'&&a.selected.review&&a.selected.provisionalWrong);}],
 ['missing ring remains review',()=>{const a=readKeyNrRefined(raster([],{missing:nr[0].slots[0].choices[0]}),I,nr).get(nr[0].id);assert(a.selected.review&&a.trace.refined<42);}],
 ['key mask blank',()=>{const a=readKeyNrRefined(raster(),I,nr).get(nr[0].id);assert(a.mask.status==='blank'&&!a.mask.review);}],
 ['partial mark has review or filled, never forced blank',()=>{const a=readKeyNrRefined(raster([mark(0,0,'1',150)]),I,nr).get(nr[0].id);assert(a.selected.review||a.selected.rawText==='1   ');}]
];
for(const [name,fn] of checks)test(name,fn);

test('photometric comparison separates cohort and outline failures',()=>{const bank=[1,2,3].flatMap(p=>collectNrWitnessPage(raster(),I,nr,p));const a=readKeyNrRefined(raster(),I,nr,bank).get(nr[0].id);assert(a.trace.photometricCompared===42&&a.trace.originalGlyphUnavailable===0&&Math.abs(a.trace.meanBaselineDifference)<.001&&a.trace.meanAbsoluteBaselineDifference<.001);});
