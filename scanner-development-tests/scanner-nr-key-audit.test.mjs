import test from 'node:test';
import assert from 'node:assert/strict';
import {readKeyNrRefined,pythonDiskFeatures,pythonDocumentedChoose,readKeyNrPythonControl,auditConfirmedNr} from '../alberta-scanner-test/src/marks-d9jk2.js';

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
 ['selective mask preserves usable original geometry',()=>{const r=readKeyNrRefined(raster([mark(0,0,'1')]),I,nr,[],{selective:true}).get(nr[0].id);assert(r.trace.retained===42&&r.trace.refinedInk===42&&r.mask.rawText==='1   '&&!r.mask.review);}],
 ['selective mask keeps unsupported rings unresolved',()=>{const r=readKeyNrRefined(raster([],{missing:nr[0].slots[0].choices[0]}),I,nr,[],{selective:true}).get(nr[0].id);assert(r.trace.refinedInk<42&&r.selected.review);}],
 ['selective mask preserves multiple marks',()=>{const r=readKeyNrRefined(raster([mark(0,0,'1'),mark(0,0,'2')]),I,nr,[],{selective:true}).get(nr[0].id);assert(r.mask.status==='multiple'&&r.mask.review);}],
 ['documented Python strong and weak criteria preserve multiple selections',()=>{const f={coverage:.4,quadrant:.2,connected:.3,median:.3,sd:.2};const r=pythonDocumentedChoose([f,f,f],[.5,.30,.03],.012,.5);assert(r[0].selected&&r[1].selected&&r[1].review&&!r[2].selected);}],
 ['Python disk feature bounds',()=>{const c=nr[0].slots[0].choices[0],f=pythonDiskFeatures(raster(),{...c,radius:5});assert(f&&Object.values(f).every(x=>x>=0&&x<=1));}],
 ['audit distinguishes false marks from abstention',()=>{const item={id:'NR1',kind:'nr',nrAudit:{grid:[['1','2'],['1','2'],['1','2'],['1','2']],onePass:{review:true,slots:[{choices:[{symbol:'1',state:'filled'},{symbol:'2',state:'filled'}]},{choices:[{symbol:'1',state:'unfilled'},{symbol:'2',state:'uncertain'}]},{choices:[{symbol:'1',state:'unfilled'},{symbol:'2',state:'unfilled'}]},{choices:[]}]}}};const a=auditConfirmedNr([item],{NR1:'12'}).onePass;assert(a.tp===1&&a.fp===1&&a.tn===3&&a.uncertainPositive===1&&a.unknownNegative===2&&a.review===1);}]
];
for(const [name,fn] of checks)test(name,fn);
