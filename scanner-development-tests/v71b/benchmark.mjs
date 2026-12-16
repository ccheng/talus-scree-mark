import {createRequire} from 'node:module';
import {circles,recurring,numberedLayout,register,measure,allSites,printWindows} from '../../alberta-scanner-test/src/scanner-collective.js';
import {recover,read,identity} from './geometry.mjs';
import {shifted} from '../v71/probes.mjs';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const ref=[1,0,1,1,0,1,0,0,1,0,0,1];
function form(n,opt,dx,dy,angle,ink,seed,version='same',fraction=.87){
 const width=1635,height=1980,c=createCanvas(width,height),p=c.getContext('2d');
 const gradient=p.createLinearGradient(0,0,width,height);
 gradient.addColorStop(0,'#eeeeee');gradient.addColorStop(1,'#ffffff');p.fillStyle=gradient;p.fillRect(0,0,width,height);
 const pos=(x,y)=>({x:Math.round(x+dx-angle*(y-500)),y:Math.round(y+dy+angle*(x-700))});
 function disk(x,y,radius,fill,label){
  const a=pos(x,y);
  p.beginPath();p.arc(a.x,a.y,radius-.8,0,2*Math.PI);p.strokeStyle='#222';p.lineWidth=1.6;p.stroke();
  if(label){p.fillStyle='#555';p.font='10px sans-serif';p.textAlign='center';p.fillText(label,a.x,a.y+3);}
  if(fill){p.beginPath();p.arc(a.x,a.y,radius*fraction,0,2*Math.PI);p.fillStyle='rgb('+[ink,ink,ink].join(',')+')';p.fill();}
  return {...a,radius};
 }
 const mc=[],nr=[],truth=[],numbers=seed%2?['4.44','730 ']:['1111','5.06'];
 const m=Math.ceil(n/2);
 for(let i=0;i<n;i++){
  const x=180+310*Math.floor(i/m),y=240+54*(i%m)+(i%m>=6?22:0);
  const mark=(seed+3*i)%opt;
  truth.push(i%11===1?' ':i%11===4?'multiple':'ABCDE'[mark]);
  const a=pos(x-34,y);
  p.fillStyle='#111';p.textAlign='right';p.font='18px sans-serif';p.fillText(String(i+1),a.x,a.y+5);
  mc.push(Array.from({length:opt},(_,j)=>disk(x+41*j,y,9,i%11===4?j<2:i%11!==1&&j===mark)));
 }
 for(const [k,x] of [890,1190].entries()){
  const panel=[];
  for(let i=-1;i<10;i++)for(let j=0;j<4;j++){
   if(i<0&&(j===0||j===3))continue;
   const label=i<0?'.':String(i);
   panel.push(disk(x+35*j,480+31*i,i<0?8:11,label===numbers[k][j],label));
  }
  nr.push(panel);
 }
 if(version!=='absent')ref.forEach((v,i)=>{
  const a=pos(200+i*16,115);
  p.fillStyle=(version==='wrong'?1-v:v)?'#151515':'#aaaaaa';p.fillRect(a.x-4,a.y-4,9,9);
 });
 const rgba=p.getImageData(0,0,width,height).data,values=new Uint8Array(width*height);
 for(let i=0;i<values.length;i++)values[i]=rgba[4*i];
 return {g:{width,height,values},layout:{mc,nr},truth,numbers};
}
function code(g,l){
 const a=l.mc[0][0];
 return ref.map((_,i)=>{
  const v=g.values[Math.round(a.y-125)*g.width+Math.round(a.x+20+i*16)];
  return v<80?1:v>=135&&v<=195?0:null;
 });
}
function summarize(r,t){
 const result={};
 for(const [name,truth] of [['mc',t.truth],['nr',t.numbers]]){
  const words=r[name].map(x=>typeof x==='string'?x:x.value??x.reason);
  const correct=words.filter((x,i)=>x===truth[i]).length;
  const withheld=words.filter(x=>!x||x.includes('?')||['missing','uncertain','format'].includes(x)).length;
  result[name]=[correct,words.length-correct-withheld,withheld];
 }
 return result;
}
const report=[];
for(const [n,opt] of [[13,4],[22,5],[31,4]]){
 const donors=[-2,-1,0,1,2].map((d,i)=>form(n,opt,d,-d,0,25,i));
 const l=numberedLayout(recurring(donors.map(t=>circles(t.g))),{numberedRows:0});
 const peers=donors.map(t=>printWindows(t.g,t.layout));
 for(const [dx,dy,a,ink,version,fraction] of [[0,0,0,25],[19,-16,0,163],[-22,17,.003,156],[27,21,-.004,100],[3,5,0,182],[1,1,0,112,'same',.4],[2,1,0,20,'wrong'],[0,0,0,20,'absent']]){
  const t=form(n,opt,dx,dy,a,ink,report.length,version,fraction),pts=circles(t.g);
  const row={n,opt,dx,dy,a,ink,version:version??'same',fraction:fraction??.87,exact:summarize(read(t.g,t.layout),t)};
  report.push(row);
  if(l?.mc.length!==n||l.nr.length!==2||l.mc.some(r=>r.length!==opt)){row.failure='discovery';continue;}
  const standard=register(l,pts);
  row.registered=!!standard;
  row.previous=!!(standard??shifted(l,pts));
  const fit=standard??recover(l,pts);
  if(!fit){row.failure='registration';continue;}
  const sites=allSites(t.layout);
  row.maxError=Math.max(...allSites(fit.layout).map((p,i)=>Math.hypot(p.x-sites[i].x,p.y-sites[i].y)));
  row.identity=identity(printWindows(t.g,fit.layout),peers,{ref,obs:code(t.g,fit.layout)});
  row.old=summarize(measure(t.g,fit.layout),t);
  row.probe=summarize(read(t.g,fit.layout),t);
 }
}
console.log(JSON.stringify(report,null,2));
