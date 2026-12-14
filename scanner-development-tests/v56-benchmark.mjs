// Generate controlled rasters, then discard generator geometry before discovery.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadBank,discoverNative} from '../alberta-scanner-test/src/psa-mc/raster.js';
import {scannerPageRows,alignMarkedScannerPages,corroborateScannerMc} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
import {recoverScannerTargets} from '../alberta-scanner-test/src/scanner-targeted-recovery.js';
import {readBubbleRegions} from '../alberta-scanner-test/src/marks-d9jk2.js';
import {findPanels,classifyPanels} from '../alberta-scanner-test/src/scanner-research-v56.js';
import {witnessMissing} from '../alberta-scanner-test/src/scanner-research-v56.js';
const asset=name=>readFileSync(new URL('../alberta-scanner-test/assets/psa-mc/'+name,import.meta.url));
const bank=loadBank(JSON.parse(asset('glyph-bank.json')),asset('glyph-bank.f32'));
const scale=2.4,page={width:612,height:792};
function render(count,panels,seed,labelled=false){
 const mc=Array.from({length:count},(_,i)=>({kind:'mc',id:'MC'+(i+1),choices:Array.from('ABCD',(symbol,j)=>({symbol,x:90+j*18,y:85+17*i,radius:4}))}));
 const nr=panels.map(([x,y,pitch,step],k)=>({kind:'nr',id:'NR'+(k+1),slots:Array.from({length:4},(_,j)=>({id:String(j),choices:Array.from('0123456789'+(j===1||j===2?'.':''),symbol=>({symbol,x:x+pitch*j,y:y+(symbol==='.'?-1:Number(symbol))*step,radius:3.5}))}))}));
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const truth=[],images=[];
 for(let n=0;n<4;n++){
  const dx=n*2-3,dy=4-n*2,blur=n*.35;
  const answers=['','AC',...mc.slice(2).map(()=> 'ABCD'[Math.floor(random()*4)]),...nr.map((_,k)=>['1111','1.25','22.2','34  '][(n+k)%4])];
  const values=execFileSync('python3',[fileURLToPath(new URL('v55-render.py',import.meta.url))],{input:JSON.stringify({items:[...mc,...nr],labelled,answers,dx,dy,blur}),maxBuffer:4000000});
  images.push({width:1469,height:1901,values});
  truth.push({answers,dx,dy});
 }
 return {mc,truth,images};
}
function discover(images){
 const samples=images.map((gray,i)=>{
  const rows=scannerPageRows({scale,mc:discoverNative(gray.values,gray.width,gray.height,bank)});
  return {gray,scale,index:i+1,rows:witnessMissing(gray,rows,scale)};
 });
 const aligned=alignMarkedScannerPages(samples,page);
 const run=s=>corroborateScannerMc(s,page,[],{recover:recoverScannerTargets});
 const before=run(aligned),panels=findPanels(aligned),after=run(classifyPanels(aligned,panels));
 return {aligned,before,panels,after};
}
function evaluate({mc,truth,images}){
 const {aligned,before,panels,after}=discover(images);
 const summary=q=>({status:q.status,clusters:q.stats.clusters,accepted:q.stats.finalAccepted??q.stats.accepted,pending:q.stats.unresolved});
 const result={aligned:aligned.length,panels:panels.length,before:summary(before),after:summary(after)};
 if(after.status!=='corroborated')return result;
 const items=after.blocks.flatMap(b=>b.items);
 const errors=items.flatMap(item=>item.choices.map((q,i)=>{
  const p=mc.find(r=>r.id===item.id)?.choices[i];
  return p?Math.hypot(q.x-p.x-truth[0].dx/scale,q.y-p.y-truth[0].dy/scale):Infinity;
 }));
 result.sites=errors.length;
 result.withinOnePoint=errors.filter(v=>v<=1).length;
 result.maxError=Math.max(...errors);
 const scores=result.mc={correct:0,wrong:0,review:0,flaggedDouble:0};
 for(const s of aligned){
  const readings=readBubbleRegions(s.gray,s.matrix.map((v,i)=>i<6?v*scale:v),items);
  for(const o of readings){
   const i=mc.findIndex(q=>q.id===o.id);
   if(o.review){scores.review++;if(i===1&&o.status==='multiple')scores.flaggedDouble++;}
   else scores[(o.rawText??'')===truth[s.index-1].answers[i]?'correct':'wrong']++;
  }
 }
 return result;
}
const original=[[324,100,16,11]];
const cases={development:[17,original,173],evaluation:[17,original,8917],
 shifted:[13,[[240,194,15,12]],2049],twoPanels:[21,[[270,133,16,11],[416,133,16,11]],3957],
 mcOnly:[17,[],283],printed17:[17,[[250,100,16,11],[410,100,16,11]],18329,true],
 printed27:[27,[[251,240,16,11],[420,240,16,11]],63177,true]};
for(const [name,args] of Object.entries(cases)){
 if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue;
 console.log(JSON.stringify({name,...evaluate(render(...args))}));
}
