import test from 'node:test';
import assert from 'node:assert/strict';
import {readScannerMcKey,readIndependentKey} from '../alberta-scanner-test/src/scanner-key-reader.js';

const I=[1,0,0,0,1,0,0,0,1];
const choices='ABCD'.split('').map((symbol,i)=>({symbol,x:24+i*28,y:25,radius:8,provenance:'measured'}));
const item={id:'MC1',kind:'mc',choices};
function raster(fills,opts={}){
 const width=140,height=55,values=new Uint8Array(width*height).fill(opts.paper??245);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let j=0;j<choices.length;j++){
  const c=choices[j],d=Math.hypot(x-c.x,y-c.y)/c.radius;
  if(d>=.83&&d<=1.13&&j!==opts.missing)values[y*width+x]=opts.ring??28;
  if(d<=.76&&fills[j]!==undefined)values[y*width+x]=fills[j];
 }
 return {width,height,values};
}
function run(fills,blank,opts={}){return readScannerMcKey(item,choices,{keyGray:raster(fills,opts),keyMatrix:I,blankGray:blank? raster(blank):null,blankMatrix:blank?I:null});}
const checks=[
 ['contaminated correct bubble',()=>{const r=run([25], [20]);assert(r.status==='single'&&r.rawText==='A'&&!r.review&&!r.mcReferenceTrace.clean);}],
 ['contaminated distractor',()=>{const r=run([undefined,25],[20]);assert(r.status==='single'&&r.rawText==='B');}],
 ['no reference',()=>{const r=run([undefined,undefined,25],null);assert(r.rawText==='C'&&!r.review);}],
 ['clean control',()=>{const r=run([undefined,25],[]);assert(r.rawText==='B'&&r.mcReferenceTrace.clean&&!r.mcReferenceTrace.conflict);}],
 ['blank remains blank',()=>{const r=run([], [20]);assert(r.status==='blank'&&!r.review);}],
 ['double mark',()=>{const r=run([25,30],[20]);assert(r.status==='multiple'&&r.review&&r.rawText===null);}],
 ['faint mark',()=>{const r=run([205],[]);assert(r.review&&r.rawText===null);}],
 ['erased competing mark',()=>{const r=run([25,200],[]);assert(r.review&&r.rawText===null);}],
 ['missing outline',()=>{const r=run([25],[],{missing:2});assert(r.review&&r.status==='unreadable');}],
 ['gray paper',()=>{const r=run([undefined,undefined,40],[20],{paper:190,ring:40});assert(r.rawText==='C'&&!r.review);}],
 ['independent key integration',()=>{const profile={components:[{kind:'mc',items:[item]}]},geometry={authorization:'geometry-proposal-only',mc:{status:'review',authorization:'geometry-proposal-only',blocks:[{items:[item]}]}};const r=readIndependentKey({profile,geometry,keyGray:raster([25]),keyMatrix:I,blankGray:raster([20]),blankMatrix:I});assert(r.status==='review'&&r.authorization==='teacher-key-confirmation-required'&&r.items[0].rawText==='A');}],
 ['no key geometry authorization',()=>{const r=readIndependentKey({profile:{components:[{items:[item]}]},geometry:{},keyGray:raster([25]),keyMatrix:I});assert(r.status==='unresolved');}]
];

for(const [name,fn] of checks)test(name,fn);
