import {shifted,contrast} from './probes.mjs';
import {circles,recurring,numberedLayout,register,measure,allSites,rim} from '../../alberta-scanner-test/src/scanner-collective.js';
import assert from 'node:assert/strict';
function sheet(n,options,shift,seed,mode){
 const width=1635,height=1980,values=new Uint8Array(width*height).fill(250);
 const mc=[],nr=[],answers=[],numbers=['2.22','3971'];
 function site(x,y,radius,fill){
  x+=shift;y+=shift;
  for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){
   const d=Math.hypot(a,b);
   if(d<=radius&&(d>=radius-1.6||fill&&d<=radius*.9))values[(y+b)*width+x+a]=d>=radius-1.6?15:mode==='light'?153:15;
  }
  return {x,y,radius};
 }
 const m=Math.ceil(n/2);
 for(let i=0;i<n;i++){
  const j=(seed+i)%options;
  const special=mode==='mixed'&&i%5===0;
  answers.push(special?(i%10?' ':'multiple'):'ABCDE'[j]);
  mc.push(Array.from({length:options},(_,k)=>site(180+320*Math.floor(i/m)+42*k,240+50*(i%m)+(i%m>=5?24:0),9,special?i%10===0&&k<2:k===j)));
 }
 for(const [i,x] of [840,1150].entries()){
  const cells=[];
  for(let k=-1;k<=9;k++)for(let j=0;j<4;j++){
   if(k<0&&(j===0||j===3))continue;
   cells.push(site(x+j*36,480+k*30,k<0?8:11,(k<0?'.':String(k))===numbers[i][j]));
  }
  nr.push(cells);
 }
 return {g:{width,height,values},layout:{mc,nr},answers,numbers};
}
const results=[];
for(const [n,options] of [[17,4],[26,5],[9,4]]){
 const ref=sheet(n,options,0,0,'dark').layout;
 const detected=numberedLayout(recurring([-2,-1,0,1,2].map((s,i)=>circles(sheet(n,options,s,i,'dark').g))),{numberedRows:0});
 for(const [mode,shift] of [['dark',3],['light',6],['mixed',2],['dark',13]]){
  const {g,layout,answers,numbers}=sheet(n,options,shift,3,mode);
  const pts=circles(g);
  for(const [path,l] of [['A',layout],['B',ref],['C',detected],['D',detected]]){
   const r={n,options,mode,shift,path,mcRows:l?.mc.length,nrPanels:l?.nr.length};
   results.push(r);
   if(l?.mc.length!==n||l.nr.length!==2||l.mc.some(row=>row.length!==options)){r.failure='layout';continue;}
   const fit=path==='A'?{layout}:register(l,pts)??(path==='D'?shifted(l,pts):null);
   if(!fit){r.failure='registration';continue;}
   const sites=allSites(fit.layout),truth=allSites(layout);
   const max=Math.max(...sites.map(({x,y},i)=>Math.hypot(x-truth[i].x,y-truth[i].y)));
   Object.assign(r,{max,held:fit.held?.rms,projected:sites.filter(p=>p.projected).length,unsupported:sites.filter(p=>p.projected&&rim(g,p)<18).length});
   if(max>4){r.failure='localization';continue;}
   const {mc,nr}=measure(g,fit.layout);
   r.contrastCorrect=fit.layout.mc.filter((row,i)=>contrast(g,row)===answers[i]).length;
   r.mcCorrect=mc.filter((a,i)=>(a.value??a.reason)===answers[i]).length;
   r.mcWrong=mc.filter((a,i)=>a.value!=null&&a.value!==answers[i]).length;
   r.nrCorrect=nr.filter((a,i)=>a.value===numbers[i]).length;
   if(path==='A'&&mode==='dark')assert.equal(r.mcCorrect,n);
  }
 }
}
console.log(JSON.stringify(results,null,2));
