import test from 'node:test';
import assert from 'node:assert/strict';
import {inferNumericalGrid,interpretNumericalGrid,readScannerNumericalJoint,compareNrJoint,readScannerNumerical,compareNrAblation} from '../alberta-scanner-test/src/marks-d9jk2.js';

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
 ['all ablations retain repeated digits',()=>{const image=raster([0,1,2,3].map(j=>mark(0,j,'1')));for(const options of [{slotRule:'margin'},{slotRule:'margin',spatial:false},{slotRule:'margin',spatial:false,anchorOnePass:true},{slotRule:'margin',vertical:false}]){const r=readScannerNumericalJoint(image,I,nr,options);assert(r[0].rawText==='1111'&&!r[0].review);}}],
 ['all ablations retain multiple marks',()=>{const image=raster([mark(0,0,'1'),mark(0,0,'2')]);for(const options of [{slotRule:'margin'},{slotRule:'margin',spatial:false},{slotRule:'margin',spatial:false,anchorOnePass:true},{slotRule:'margin',vertical:false}]){const r=readScannerNumericalJoint(image,I,nr,options);assert(r[0].status==='multiple'&&r[0].provisionalWrong&&r[0].review);}}],
 ['anchored residual variant reproduces one-pass synthetic results',()=>{for(const fills of [[],[mark(0,0,'1')],[mark(0,0,'1'),mark(0,1,'.'),mark(0,2,'2')],[mark(0,0,'1'),mark(0,0,'2')],[mark(0,0,'1'),mark(0,2,'2')]]){const image=raster(fills),a=readScannerNumerical(image,I,nr),b=readScannerNumericalJoint(image,I,nr,{slotRule:'margin',spatial:false,anchorOnePass:true});assert(a.every((r,k)=>r.review===b[k].review&&(r.review||r.rawText===b[k].rawText)));}}],
 ['margin accepts a moderate rival only with decisive separation',()=>{const item={id:'n',kind:'nr',slots:Array.from({length:4},(_,i)=>({id:'s'+i,choices:['1','2'].map(symbol=>({symbol}))}))};const byChoice=new Map(),state=new Map();for(const [j,slot] of item.slots.entries())for(const c of slot.choices){const s={};byChoice.set(c,s);const signal=j===0?(c.symbol==='1'?.35:.13):.02;const p=1/(1+Math.exp(-(signal-.185)/.045));state.set(s,{baseline:.1,p,photo:p,signal,residual:signal});}const inf={state,initial:state,converged:true,iterations:1};const a=interpretNumericalGrid([item],byChoice,inf)[0],b=interpretNumericalGrid([item],byChoice,inf,{slotRule:'margin'})[0];assert(a.review&&!b.review&&b.rawText==='1   ');}],
 ['margin never suppresses two strong marks',()=>{const image=raster([mark(0,0,'1'),mark(0,0,'2'),mark(0,0,'3')]);const r=readScannerNumericalJoint(image,I,nr,{slotRule:'margin'});assert(r[0].status==='multiple'&&r[0].provisionalWrong);}],
 ['diagnostics distinguish absent calibration',()=>{const r=readScannerNumericalJoint(raster(nr.flatMap((i,j)=>i.slots.map((s,k)=>mark(j,k,'8')))),I,nr);assert(r.every(x=>x.review&&x.nrJointTrace.unknownReview&&x.nrJointTrace.unknown>0));}],
 ['ablation comparison returns only summary flags',()=>{const image=raster([mark(0,0,'1')]),control=readScannerNumerical(image,I,nr),a=compareNrAblation(image,I,nr,control);assert(Object.keys(a.get(nr[0].id)).length===4&&!JSON.stringify([...a]).includes('rawText')&&!JSON.stringify([...a]).includes('probability'));}]
];
for(const [name,fn] of checks)test(name,fn);
