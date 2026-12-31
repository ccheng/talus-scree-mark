import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const root=process.argv[2]||'../../e19';
const {nameBubbleSlots}=await import(pathToFileURL(path.resolve(root,'name-bubbles84.js')));
const {readPrintedGroups}=await import(pathToFileURL(path.resolve(root,'recognition15.js')));
const {spatialMcFeatures}=await import(pathToFileURL(path.resolve(root,'../v73/src/scanner-mc-dominance-shadow.js')));
const data=JSON.parse(fs.readFileSync('probe-private.json'));
const symbols='*ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const keys=['rawGray','binary','coverage','minorSpread','spread','primary','secondary','binaryExcess','darkness','observed','dominance','roughness','controls'];
const results=[],unsafeByCondition={V83:{},V84:{}},decision={V83:{correct:0,multiple:0,hold:0,unsafe:0},V84:{correct:0,multiple:0,hold:0,unsafe:0}};
function tally(count,r,q,v84){
 const t=r.condition,k=r.target;
 if(t!==0&&(r.symbols[k]===0||(t===5&&r.symbols[(k+1)%27]===0)))return;
 const state=q.state,blank=v84?state==='blank':state==='BLANK',mark=v84?state==='clear':state==='MARKED',value=v84?q.letter:q.value;
 const key=blank?(t===0?'correct':'unsafe'):mark?([1,2].includes(t)&&value===symbols[r.symbols[k]]?'correct':'unsafe'):state==='MULTIPLE'?(t===5?'multiple':'unsafe'):'hold';
 count[key]++;
 if(key==='unsafe'){const by=unsafeByCondition[v84?'V84':'V83'];by[t]=(by[t]||0)+1;}
}
for(const cohort of [...new Set(data.map(r=>r.cohort))]){
 const rows=data.filter(r=>r.cohort===cohort),n=27,width=n*38+38,height=rows.length*38+38;
 const g={width,height,values:new Uint8Array(width*height).fill(255)};
 const groups=rows.map((r,j)=>r.pixels.map((a,k)=>{const x=19+k*38,y=19+j*38;for(let v=0;v<21;v++)for(let u=0;u<21;u++)g.values[(y+v-10)*width+x+u-10]=a[v][u];return {p:{x,y,radius:11.6,registered:true,ringDetected:true},symbol:symbols[r.symbols[k]]};}));
 const reads=readPrintedGroups(g,groups);
 if(rows[0].split==='test'){
  const names=nameBubbleSlots(g,groups.map(r=>r.map(c=>c.p)));
  rows.forEach((r,j)=>{tally(decision.V83,r,reads[j],false);tally(decision.V84,r,names[j],true);});
 }
 for(let j=0;j<rows.length;j++) results.push({id:rows[j].id,features:reads[j].qualification.map((e,k)=>{
 const p=groups[j][k].p,s=spatialMcFeatures(g,{quality:{usable:true,background:255,contrast:255},evidence:{source:p,sourceRadius:p.radius}});
 return [...keys.map(x=>Number.isFinite(e[x])?e[x]:null),s.mean,s.coverage20,s.coverage50,s.coverage75,reads[j].spatial.noise??null];
 })});
}
fs.writeFileSync('measurements-private.json',JSON.stringify(results));

fs.writeFileSync('decision-results.json',JSON.stringify({decision,unsafeByCondition},null,2));
console.log(decision,unsafeByCondition);
