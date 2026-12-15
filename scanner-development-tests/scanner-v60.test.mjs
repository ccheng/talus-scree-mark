import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../alberta-scanner-test/src/scanner-collective.js';
import {makeTemplate,provisional} from '../alberta-scanner-test/src/scanner-collective-batch.js';
function sheet(shift=0,options={}){
 const width=1530,height=1980,values=new Uint8Array(width*height).fill(250);
 const put=(x,y)=>values[(y-shift)*width+x+shift]=22;
 function disk(x,y,r,ink){
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   const d=Math.hypot(i,j);
   if(d<=r&&(d>=r-1.6||ink))put(x+i,y+j);
  }
 }
 for(let i=0;i<17;i++){
  const y=190+46*i;
  for(let j=0;j<4;j++){
   if(i===1&&j===2&&options.missing)continue;
   disk(240+j*38,y,8,j===(i+shift+4)%4||options.double&&i===0&&j===2);
  }
  if(!options.noPrint)for(let x=201;x<219;x++)for(let k=-6;k<7;k++)if(x<205||k===i%5||k===i%5+1)put(x,y+k);
 }
 for(let i=-1;i<10;i++)for(let j=0;j<4;j++){
  if(i<0&&(j===0||j===3))continue;
  disk(800+32*j,340+26*i,i<0?7:10,[1,-1,2,2][j]===i);
 }
 if(options.extra)for(let i=0;i<2;i++)for(let j=0;j<4;j++)disk(600+38*j,1200+46*i,8,false);
 return {width,height,values};
}
const scans=[0,2,-1,1].map(x=>sheet(x)),points=scans.map(c.circles);
const pool=c.recurring(points),layout=c.structure(pool);
test('Independent key and student layouts with varied fills, translation and decimal',()=>{
 assert.equal(layout.mc.length,17);
 assert.equal(layout.nr.length,1);
 assert.equal(c.allSites(layout).length,110);
 const key=c.structure(c.circles(sheet(23)));
 assert.ok(c.pairLayouts(key,layout));
 assert.equal(c.pairLayouts({...key,nr:[]},layout),null);
 for(const [i,g] of scans.entries()){
  const pose=c.register(layout,points[i]);
  const r=c.measure(g,pose.layout);
  assert.equal(r.nr[0].value,'1.22');
  assert.deepEqual(r.mc.map(x=>x.value),Array.from({length:17},(_,j)=>'ABCD'[(j+[0,2,-1,1][i]+4)%4]));
 }
});
test('One vote per page and no credit from a projected empty site',()=>{
 assert.deepEqual(c.recurring([points[0],points[0],[]]),[]);
 const g=sheet(0,{missing:true,double:true});
 const pose=c.register(layout,c.circles(g));
 assert.ok(pose.layout.mc[1][2].projected);
 const r=c.measure(g,pose.layout);
 assert.equal(r.mc[0].reason,'multiple');
 assert.equal(r.mc[1].reason,'missing');
 assert.equal(c.choose([0,.34,0,0],'mc').reason,'uncertain');
});
test('Reject extra lane, absent print and inadequate peer support',()=>{
 assert.equal(c.register(layout,c.circles(sheet(0,{extra:true}))),null);
 const windows=scans.map((g,i)=>c.printWindows(g,c.register(layout,points[i]).layout));
 assert.ok(c.verifyPrint(windows[0],windows.slice(1)));
 assert.ok(!c.verifyPrint(windows[0],windows.slice(1,2)));
 assert.ok(!c.verifyPrint(c.printWindows(sheet(0,{noPrint:true}),layout),windows));
});
test('Exact slot check precedes grade normalization and identity gates all scoring',()=>{
 const template=makeTemplate(layout),reading=c.measure(scans[0],layout);
 const answers=Object.fromEntries(template.items.map((t,i)=>[t.id,reading.mc[i]?.value??'1.20']));
 reading.nr[0].value='1.2 ';
 const grade=provisional(template,answers,reading,true);
 assert.equal(grade.pending,1);
 assert.equal(grade.score,17);
 assert.equal(grade.items.at(-1).reason,'check handwriting');
 reading.nr[0].value='1.20';
 assert.equal(provisional(template,answers,reading,true).score,18);
 const withheld=provisional(template,answers,reading,false);
 assert.equal(withheld.score,'');
 assert.ok(withheld.items.every(x=>x.pending&&!x.points));
});
