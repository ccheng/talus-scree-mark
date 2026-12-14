import test from 'node:test';
import assert from 'node:assert/strict';
import {findPanels,classifyPanels} from '../alberta-scanner-test/src/scanner-research-v56.js';
const matrix=[1,0,0,0,1,0,0,0,1];
function fixture(mode){
 const width=340,height=460,values=new Uint8Array(width*height).fill(255);
 function circle(x,y){
  for(let u=-10;u<=10;u++)for(let v=-10;v<=10;v++){
   const d=mode==='square'?Math.max(Math.abs(u),Math.abs(v)):Math.hypot(u,v);
   if(mode==='solid'?d<=8:Math.abs(d-8)<=1)values[(y*2+v)*width+x*2+u]=25;
  }
 }
 const rows=Array.from({length:10},(_,i)=>({number:null,header:false,observed:4,
  points:Array.from({length:4},(_,j)=>({x:50+j*17,y:50+i*14,radius:4}))}));
 for(const r of rows)for(const p of r.points)circle(p.x,p.y);
 if(mode!=='noDecimal')circle(67,36);
 circle(84,36);
 if(mode==='extraDecimal')circle(50,36);
 if(mode==='fifth')circle(118,78);
 if(mode==='extended')circle(50,190);
 return [1,2,3,4].map(index=>({index,scale:2,matrix,gray:{width,height,values},rows:structuredClone(rows)}));
}
test('measure only complete grids and preserve unrelated MC rows',()=>{
 const s=fixture();
 s[0].rows.splice(4,1);
 const mc={number:1,header:true,observed:4,points:s[1].rows[0].points.map(p=>({...p,x:p.x+120}))};
 s.forEach(p=>p.rows.push(mc));
 const panels=findPanels(s);
 assert.equal(panels.length,1);assert.equal(panels[0].sites.length,42);
 assert.ok(classifyPanels(s,panels).every(p=>p.rows.length===1&&p.rows[0]===mc));
 assert.equal(s[1].rows.length,11);
});
for(const mode of ['noDecimal','extraDecimal','extended','fifth','square','solid']){
 test('reject '+mode,()=>assert.equal(findPanels(fixture(mode)).length,0));
}
test('an MC header or number on one page vetoes ownership',()=>{
 for(const flag of [{number:7},{header:true},{conflict:true}]){
  const s=fixture();Object.assign(s[2].rows[2],flag);
  assert.equal(findPanels(s).length,0);
 }
});
test('duplicate page indices do not count as independent votes',()=>{
 const s=fixture();s.forEach(p=>p.index=1);assert.equal(findPanels(s).length,0);
});
import {shadowLayout} from '../alberta-scanner-test/src/scanner-research-v56.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
test('independent trial isolates geometry, counts and identity',()=>{
 const s=fixture();
 for(const p of s){
  p.toPixels=[2,0,0,0,2,0,0,0,1];
  for(let n=1;n<=7;n++)p.rows.push({number:n,observed:4,header:true,
    points:[0,1,2,3].map(j=>({x:180+j*15,y:40+16*n,radius:3}))});
 }
 const original=structuredClone(s);
 const r=shadowLayout(s,{width:300,height:450});
 assert.equal(r.accepted,7);assert.equal(r.complete,1);assert.equal(r.panels,1);
 assert.equal(r.pendingBefore,10);assert.equal(r.pendingAfter,0);
 assert.deepEqual(s,original);
 const d=createScannerDiagnostics('12345678');
 d.v56({...r,answers:['private'],matrix,trialError:-1,rawText:1});
 assert.deepEqual(JSON.parse(d.json()).v56,r);
});
