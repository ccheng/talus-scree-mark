import test from 'node:test';
import assert from 'node:assert/strict';
import {readKeyNrRefined,recoverKeyNrMask,provisionalNrKeyReading,selectLeadingNrKey} from '../alberta-scanner-test/src/marks-d9jk2.js';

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
 ['selective recovery preserves all previously classified states',()=>{const image=raster([mark(0,0,'1')]),a=readKeyNrRefined(image,I,nr,[],{selective:true}),b=recoverKeyNrMask(image,I,nr,a);for(const item of nr)assert(a.get(item.id).mask.slots.every((s,j)=>s.choices.every((c,k)=>c.state===b.get(item.id).slots[j].choices[k].state)));}],
 ['missing physical ring is not automatically called blank',()=>{const image=raster([],{missing:nr[0].slots[0].choices[0]}),a=readKeyNrRefined(image,I,nr,[],{selective:true}),b=recoverKeyNrMask(image,I,nr,a);assert(b.get(nr[0].id).slots[0].choices[0].state==='unknown');}],
 ['provisional candidate preserves unknown and review',()=>{const image=raster([mark(0,0,'1')]),a=readKeyNrRefined(image,I,nr,[],{selective:true}).get(nr[0].id).mask;const r={...a,status:'ambiguous',rawText:null,review:true,slots:a.slots.map((s,j)=>({...s,choices:s.choices.map((c,k)=>j===0&&k===2?{...c,state:'unknown',signal:null,probability:null}:c)}))};const v=selectLeadingNrKey(r);assert(v.provisionalText==='1   '&&v.review&&v.rawText===null&&v.slots[0].choices[2].state==='unknown');}],
 ['control multiple warns rather than erasing proposal',()=>{const a=readKeyNrRefined(raster([mark(0,0,'1')]),I,nr,[],{selective:true}).get(nr[0].id).mask;const v=selectLeadingNrKey(a,[{status:'multiple',review:true}]);assert(v.provisionalText==='1   '&&v.review&&v.nrKeyProposalTrace.controlMultiple);}],
 ['primary multiple never proposes singleton',()=>{const a=readKeyNrRefined(raster([mark(0,0,'1'),mark(0,0,'2')]),I,nr,[],{selective:true}).get(nr[0].id).mask;const v=selectLeadingNrKey(a);assert(v.status==='multiple'&&v.review&&!v.provisionalText);}],
 ['uncertain competitor cannot be erased',()=>{const a=readKeyNrRefined(raster([mark(0,0,'1')]),I,nr,[],{selective:true}).get(nr[0].id).mask;const r={...a,slots:a.slots.map((s,j)=>({...s,choices:s.choices.map((c,k)=>j===0&&k===2?{...c,state:'uncertain'}:c)}))};assert(!provisionalNrKeyReading(r));}],
 ['control decisive conflict requires confirmation',()=>{const a=readKeyNrRefined(raster([mark(0,0,'1')]),I,nr,[],{selective:true}).get(nr[0].id).mask;const v=selectLeadingNrKey(a,[{status:'single',rawText:'2   ',review:false}]);assert(v.review&&v.provisionalText==='1   '&&v.nrKeyProposalTrace.controlConflict);}]
];
for(const [name,fn] of checks)test(name,fn);
