import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const base=path.resolve(new URL('../qualification-v83-18b-handwriting/',import.meta.url).pathname), candidate=path.resolve(new URL('./',import.meta.url).pathname);
const mod=(dir,name)=>import(pathToFileURL(path.join(dir,name)).href);
const b=await mod(base,'scanner-collective-writing.js'), c=await mod(candidate,'scanner-collective-writing.js');
const ref=await mod(base,'candidate/nr-order.js'), next=await mod(candidate,'candidate/nr-order.js');
const keys=['raw','padded','attenuated','full','two','four','eight','fourteen','normalized'];
const conf=[.65,.79,.8,.84,.90,.92,.949,.95,.97,.999];
let seed=731869;function rnd(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
const symbols='0123456789. ';
function digit(){return symbols[rnd(symbols.length)]||' '}
function label(x){return x===' '?'blank':x}
function slots(){const w=Array.from({length:4},digit);return w.map(x=>({cnn:[0,1].map(()=>[label(rnd(5)?x:digit()),conf[rnd(conf.length)]]),tiny:[0,1,2,3].map(()=>{const g=rnd(5)?x:digit();return [label(g),conf[rnd(conf.length)],g===' '?'blank-evidence':'glyph']})}))}
function nrSlots(){return Array.from({length:4},()=>{const x=digit(),kind=rnd(7);return kind===0?{reason:'multiple'}:kind===1?{reason:'uncertain',fractions:Array(11).fill(.02)}:kind===2?{reason:'missing'}:{value:x}})}
for(let i=0;i<2048;i++){
 const s=slots(),rs=[{sequence:'1234',confidence:.98},{sequence:'9876',confidence:.91}].slice(0,rnd(3));
 const vars=Object.fromEntries(['handwritingPoseA','handwritingPoseB','tinyHandEnhancedConsensus','tinyHandRawA','tinyHandRawB'].map(k=>[k,{status:rnd(3)?'single':'uncertain',rawText:rnd(3)?'1234':'9876'}]));
 assert.deepEqual(c.independentHand(vars),b.independentHand(vars));
 assert.deepEqual(c.stableHand(s),b.stableHand(s));
 assert.deepEqual(c.wholeHand(s,rs),b.wholeHand(s,rs));
 const h={status:['verified','uncertain','conflict','no frame'][rnd(4)],aligned:rnd(2)===0,value:rnd(2)?'1234':'9876',slots:s};
 const q={slots:nrSlots(),hand:h};
 const diag={...h,sequences:{frame:'direct',stack:{word:'5555'},character:{word:'5555'},v72:{word:'5555'},v73:{top:'5555'}}};
 assert.deepEqual(next.selectNR({...q,hand:diag}),ref.selectNR(q));
 assert.deepEqual(next.selectHandwritingNR(diag),ref.selectHandwritingNR(h));
 assert.deepEqual(next.selectNR({...q,hand:undefined}),ref.selectNR({...q,hand:undefined}));
}
console.log('PASS 2048 policy combinations; no hand decision or OMR-only changes, arbitrary shadow outputs ignored');
for (const f of ['nr-order.js','frozen-nr-order.js','omr-state.js','recognition15.js','batch76.js','regions78.js','mc82.js']){
 assert.equal(fs.readFileSync(base+'/candidate/'+f,'utf8'),fs.readFileSync(candidate+'/candidate/'+f,'utf8'),f);
}
console.log('PASS 7 frozen decision and recognition JS byte-identical');
// Four rows: full, trailing blank, a broken box, and completely absent frames.
const width=1635,height=1980,values=new Uint8Array(width*height).fill(255);
const gray={width,height,values},layout={nr:[],mc:[]};
function dark(x,y){if(x>=0&&x<width&&y>=0&&y<height)values[y*width+x]=0;}
function line(x,y,x1,y1){if(x===x1){for(let k=y;k<=y1;k++)dark(x,k)}else{for(let k=x;k<=x1;k++)dark(k,y)}}
for(let q=0;q<4;q++){
 const x=160+300*q,y=700,w=30,h=48;
 const cells=[];
 for(let j=1;j<=2;j++)cells.push({x:x+30*j,y:y-30,radius:10});
 for(let k=0;k<10;k++)for(let j=0;j<4;j++)cells.push({x:x+j*30,y:y+k*30,radius:10});
 for(const cell of cells)for(let theta=0;theta<360;theta++){
  const a=theta*Math.PI/180;dark(Math.round(cell.x+10*Math.cos(a)),Math.round(cell.y+10*Math.sin(a)));
 }
 if(q===3){layout.nr.push(cells);continue}
 for(let j=0;j<4;j++){
  const left=x+j*30-15,top=y-125;
  line(left,top,left+w,top);line(left,top+h,left+w,top+h);line(left,top,left,top+h);
  if(!(q===2&&j===3))line(left+w,top,left+w,top+h);
  if(q!==1||j!==3){line(left+8,top+6,left+8,top+35);line(left+8,top+35,left+20,top+35)}
 }
 layout.nr.push(cells);
}
const p={width:612,height:741.36};const oldAudit=[],newAudit=[];
const old=b.writingCrops(gray,p,layout,oldAudit),current=c.writingCrops(gray,p,layout,newAudit);
assert.deepEqual(old,current);
for(let i=0;i<oldAudit.length;i++){
 assert.deepEqual(newAudit[i].originals,oldAudit[i].originals);
 assert.deepEqual(newAudit[i].regions,oldAudit[i].regions);
}
console.log('PASS writing frame acquisition unchanged; acquired slots per row '+oldAudit.map(a=>a.originals.filter(Boolean).length));
