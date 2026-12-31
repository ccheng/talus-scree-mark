import fs from 'node:fs';
import {readPrintedGroups} from '../../e19/recognition15.js';
import {nameBubbleSlots} from '../../e19/name-bubbles84.js';
import {readResponses} from '../../desk83/recognition15.js';
const data=JSON.parse(fs.readFileSync(new URL('./evaluation-private.json',import.meta.url)));
const symbols='*ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function predictions(rows){
 const n=rows[0].symbols.length,width=n*38+38,height=rows.length*38+38,g={width,height,values:new Uint8Array(width*height).fill(255)};
 const geom=rows.map((r,j)=>r.pixels.map((a,k)=>{const x=19+k*38,y=19+j*38;for(let v=0;v<21;v++)for(let u=0;u<21;u++)g.values[(y+v-10)*width+x+u-10]=a[v][u];return {x,y,radius:11.6,registered:true,ringDetected:true};}));
 const groups=geom.map((r,j)=>r.map((p,k)=>({p,symbol:symbols[rows[j].symbols[k]]})));
 const a=readPrintedGroups(g,groups);
 const adapt=(q,letters)=>q.state==='BLANK'?{kind:'blank'}:q.state==='MULTIPLE'?{kind:'multiple',marks:q.marks===undefined?null:[...q.marks].map(c=>letters.indexOf(c))}:q.state==='MARKED'?{kind:'mark',target:letters.indexOf(q.value)}:{kind:'hold'};
 const out={V83Printed:a.map((q,j)=>adapt(q,groups[j].map(c=>c.symbol)))};
 if(n===5)out.V83NativeMC=readResponses(g,{mc:geom,nr:[],methods:geom.map(()=> 'printed')}).mc.map(q=>adapt(q,[...'ABCDE']));
 if(n===27){const b=nameBubbleSlots(g,geom);out.V84Name=b.map((q,j)=>q.state==='blank'?{kind:'blank'}:q.state==='clear'?{kind:'mark',target:rows[j].symbols.indexOf(symbols.indexOf(q.letter))}:{kind:'hold'});}
 return out;
}
const results=[];
for(const n of [5,10,27]){
 const rows=data.filter(r=>r.symbols.length===n);
 for(const mode of ['pooled','source-cohort']){
  const batches=mode==='pooled'?[rows]:[...new Set(rows.map(r=>r.source))].map(s=>rows.filter(r=>r.source===s));
  for(const batch of batches){const out=predictions(batch);for(const [reader,ps] of Object.entries(out))for(let i=0;i<batch.length;i++)results.push({reader,mode,n,source:batch[i].source,t:batch[i].condition,target:batch[i].target,star:batch[i].symbols.indexOf(0),p:ps[i]});}
  console.error('done',n,mode)
 }
}
fs.writeFileSync(new URL('./control-predictions.json',import.meta.url),JSON.stringify(results));
