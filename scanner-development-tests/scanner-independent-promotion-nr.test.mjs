import test from 'node:test';
import assert from 'node:assert/strict';
import {promoteScannerMc,readScannerNumerical,compareScannerNumerical} from '../alberta-scanner-test/src/marks.js';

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
 ['MC rescue primary review',()=>{const r=promoteScannerMc(raster([{c:mc.choices[1]}]),mc,mcPrimary('ambiguous',null,true));assert(r.rawText==='B'&&!r.review&&r.mcShadow.independentOnly&&!('inferred'in r)&&!('confidence'in r));}],
 ['MC definitive conflict',()=>{const r=promoteScannerMc(raster([{c:mc.choices[1]}]),mc,mcPrimary('single','A'));assert(r.review&&r.rawText===null&&r.mcShadow.conflict);}],
 ['MC independent review not overridden',()=>{const r=promoteScannerMc(raster([{c:mc.choices[0]},{c:mc.choices[1]}]),mc,mcPrimary('single','A'));assert(r.review&&r.rawText===null);}],
 ['MC blank',()=>{const r=promoteScannerMc(raster(),mc,mcPrimary('ambiguous',null,true));assert(r.status==='blank'&&!r.review);}],
 ['MC missing region',()=>{const p=mcPrimary('single','A');p.choices[0].evidence.source.x=-1;assert(promoteScannerMc(raster(),mc,p).review);}],
 ['NR printed blank',()=>{const r=readScannerNumerical(raster(),I,nr);assert(r.every(x=>x.status==='blank'&&!x.review));}],
 ['NR repeated digits and decimal',()=>{const r=readScannerNumerical(raster([mark(0,0,'1'),mark(0,1,'.'),mark(0,2,'1'),mark(0,3,'1'),mark(1,0,'8'),mark(1,1,'8')]),I,nr);assert(r[0].rawText==='1.11'&&!r[0].review&&r[1].rawText==='88  '&&!r[1].review);}],
 ['NR double mark',()=>{const r=readScannerNumerical(raster([mark(0,0,'1'),mark(0,0,'2')]),I,nr);assert(r[0].review);}],
 ['NR internal blank rejected',()=>{const r=readScannerNumerical(raster([mark(0,0,'1'),mark(0,2,'2')]),I,nr);assert(r[0].review);}],
 ['NR leading zero rejected',()=>{const r=readScannerNumerical(raster([mark(0,0,'0'),mark(0,1,'2')]),I,nr);assert(r[0].review);}],
 ['NR no independent glyph witness',()=>{const r=readScannerNumerical(raster(nr.flatMap((i,j)=>i.slots.map((s,k)=>mark(j,k,'8')))),I,nr);assert(r.every(x=>x.review));}],
 ['NR shadow preserves grades',()=>{const p=nr.map(nrPrimary);const r=compareScannerNumerical(raster([mark(0,0,'1')]),nr,p);assert(r[0].review&&r[0].rawText===null&&r[0].nrShadow.independentOnly);}],
 ['NR missing geometry',()=>{const p=nr.map(nrPrimary);p[0].slots[0].choices[0].evidence.source.x=NaN;const r=compareScannerNumerical(raster(),nr,p);assert(!r[0].nrShadow.available);}]
];
for(const [name,fn] of checks)test(name,fn);
