import test from 'node:test';
import assert from 'node:assert/strict';
import {compareScannerMcShadow} from '../alberta-scanner-test/src/marks.js';

const item={id:'MC1',kind:'mc',choices:'ABCD'.split('').map((symbol,i)=>({symbol,x:24+i*28,y:25,radius:8}))};
function raster(fill){
 const width=140,height=55,values=new Uint8Array(width*height).fill(245);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(const c of item.choices){
  const d=Math.hypot(x-c.x,y-c.y)/c.radius;
  if(d>=.83&&d<=1.13||d<=.76&&fill.includes(c.symbol))values[y*width+x]=25;
 }
 return {width,height,values};
}
function p(status,rawText,review=false){return {status,rawText,review,choices:item.choices.map(c=>({symbol:c.symbol,evidence:{source:{x:c.x,y:c.y},sourceRadius:c.radius}}))};}
const checks=[
 ['agreement',()=>assert(compareScannerMcShadow(raster(['B']),item,p('single','B')).agree)],
 ['different answer',()=>assert(compareScannerMcShadow(raster(['B']),item,p('single','A')).conflict)],
 ['independent only',()=>assert(compareScannerMcShadow(raster(['B']),item,p('ambiguous',null,true)).independentOnly)],
 ['primary only on double mark',()=>assert(compareScannerMcShadow(raster(['A','B']),item,p('single','A')).primaryOnly)],
 ['both review',()=>assert(compareScannerMcShadow(raster(['A','B']),item,p('ambiguous',null,true)).bothReview)],
 ['blank agreement',()=>assert(compareScannerMcShadow(raster([]),item,p('blank',null)).agree)],
 ['invalid local geometry',()=>{const v=p('single','B');v.choices[0].evidence.source.x=-4;assert(!compareScannerMcShadow(raster(['B']),item,v).available);}],
 ['symbol contradiction',()=>{const v=p('single','B');v.choices[0].symbol='D';assert(!compareScannerMcShadow(raster(['B']),item,v).available);}],
 ['no answer or coordinates exported',()=>{const r=compareScannerMcShadow(raster(['B']),item,p('single','B'));assert(Object.values(r).every(v=>typeof v==='boolean'));}]
];
for(const [name,fn] of checks)test(name,fn);
