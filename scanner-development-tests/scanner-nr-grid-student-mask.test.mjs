import test from 'node:test';
import assert from 'node:assert/strict';
import {readKeyNrRefined,recoverKeyNrMask,selectLeadingNrKey,supportedKeyGridSite,readStudentNrMask,compareScannerNumerical} from '../alberta-scanner-test/src/marks-d9jk2.js';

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
 ['all unknown recovery candidates have a disposition even before sampling',()=>{const image=raster([mark(0,0,'1')]),a=readKeyNrRefined(image,I,nr,[],{selective:true});const c=a.get(nr[0].id).mask.slots[0].choices[2];Object.assign(c,{state:'unknown',signal:null,probability:null});const r=recoverKeyNrMask(image,I,nr,a).get(nr[0].id);assert(r.nrRecoveryTrace.candidates===1&&r.nrRecoveryTrace.unverifiedGeometry===1&&r.nrRecoveryTrace.attempted===0);}],
 ['fitted grid support requires measured peers on both axes',()=>{const sites=nr[0].slots.flatMap((slot,j)=>slot.choices.map(c=>({choice:{...c,provenance:'measured'},symbol:c.symbol,itemId:nr[0].id,column:j,p:{x:c.x,y:c.y},r:c.radius,region:{x:c.x,y:c.y,radius:c.radius},ink:{}})));const a=sites.find(s=>s.column===1&&s.symbol==='3');a.choice.provenance='fitted';a.region=null;assert(supportedKeyGridSite(a,sites)&&!supportedKeyGridSite(a,sites.filter(s=>s.column===1)));}],
 ['weak fitted blank with intact digit can be recovered without forcing fill',()=>{const original=nr[0].slots[1].choices.find(c=>c.symbol==='3'),image=raster([],{missing:original}),proposed=nr.map(i=>({...i,slots:i.slots.map(s=>({...s,choices:s.choices.map(c=>({...c,provenance:c===original?'fitted':'measured'}))}))}));const a=readKeyNrRefined(image,I,proposed,[],{selective:true}),b=recoverKeyNrMask(image,I,proposed,a).get(nr[0].id);assert(b.nrRecoveryTrace.candidates>=1&&b.slots[1].choices.find(c=>c.symbol==='3').state==='unfilled');}],
 ['different synthetic keys have distinct scan-derived suggestions',()=>{for(const answer of ['9072','58','3333','1.25']){const fills=[...answer].map((d,j)=>mark(0,j,d)),a=readKeyNrRefined(raster(fills),I,nr,[],{selective:true}).get(nr[0].id).mask;const r=selectLeadingNrKey(a);assert((r.rawText??r.provisionalText)?.trim()===answer);}}],
 ['student glyph mask preserves blank and repeated digit reading',()=>{const a=readStudentNrMask(raster([0,1,2,3].map(j=>mark(0,j,'7'))),nr);assert(a.get(nr[0].id).rawText==='7777'&&a.get(nr[1].id).status==='blank');}],
 ['student mask shadow leaves primary response unchanged',()=>{const obs=nr.map(nrPrimary),r=compareScannerNumerical(raster([mark(0,0,'8')]),nr,obs);assert(r[0].rawText===null&&r[0].review&&r[0].nrStudentAudit.mask.rawText==='8   '&&r[0].nrStudentMask.available);}],
 ['student mask multiple veto in experimental ensemble',()=>{const r=compareScannerNumerical(raster([mark(0,0,'1'),mark(0,0,'2')]),nr,nr.map(nrPrimary));assert(r[0].nrStudentAudit.mask.status==='multiple'&&r[0].nrStudentAudit.maskEnsemble.review);}]
];
for(const [name,fn] of checks)test(name,fn);
