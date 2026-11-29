import test from 'node:test';
import assert from 'node:assert/strict';
import {enrollmentDetails} from '../app/src/profile-diagnostics.js';
test('diagnostic identifies failed question, supported count and exact weak digit locations',()=>{
 const components=[{id:'nr2',items:[{id:'NR2'}]},{id:'nr3',items:[{id:'NR3'}]}];
 const check={blocks:[{id:'nr2',verified:false,checked:42,supported:37,missingSlots:1,spacingMismatch:true,relocatedChoices:2,sites:[{item:'NR2',column:3,symbol:'7',weak:true},{item:'NR2',column:2,symbol:'.',weak:true}]},{id:'nr3',verified:true,checked:42,supported:42}]};
 const [d]=enrollmentDetails(check,components);
 assert.match(d.summary,/NR2: 37\/42/);assert.match(d.summary,/unsupported NR column/);assert.match(d.summary,/inconsistent spacing/);assert.match(d.summary,/displaced centre/);
 assert.deepEqual(d.weak,['NR2 column 3, 7','NR2 column 2, decimal']);assert.equal(enrollmentDetails(check,components).length,1);
 assert.match(enrollmentDetails({blocks:[{id:'nr3',verified:true,inFrame:false,checked:42,supported:42}]},components)[0].summary,/clipped/);
});

import {refineFailedNr} from '../app/src/nr-metrology.js';
test('directed repair refines a weak ring using its column prior and leaves supported sites unchanged',()=>{
 const slots=Array.from({length:4},(_,c)=>({id:'NR2.'+(c+1),choices:[...(c===1||c===2?[{symbol:'.',x:25+c*15,y:16,radius:2.5}]:[]),...Array.from({length:10},(_,r)=>({symbol:String(r),x:25+c*15,y:28+r*12,radius:r===0?3.1:4.4}))]}));
 const truth=slots.flatMap(s=>s.choices);
 const width=300,height=480,pixels=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const darkness=Math.max(...truth.map(c=>Math.max(0,1-Math.abs(Math.hypot(x/3-c.x,y/3-c.y)-c.radius)/.7)));
  const v=235-180*darkness,i=(y*width+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=v;pixels[i+3]=255;
 }
 const bounds={x:0,y:0,width:100,height:160},matrix=[3,0,0,0,3,0,0,0,1],image={width,height,pixels};
 const shifted=structuredClone(slots);const weak=shifted[0].choices.find(c=>c.symbol==='7');weak.x+=2.5;weak.radius=2.7;
 const block={id:'b',kind:'nr',bounds,items:[{id:'NR2',kind:'nr',bounds,slots:shifted}]};
 const diagnostic={sites:shifted.flatMap((s,c)=>s.choices.map(p=>({item:'NR2',column:c+1,symbol:p.symbol,weak:p===weak})))};
 const fixed=refineFailedNr(image,matrix,block,diagnostic);
 const before=shifted.flatMap(s=>s.choices),after=fixed.items[0].slots.flatMap(s=>s.choices);
 const index=before.indexOf(weak);assert.notEqual(fixed,block);
 assert.ok(Math.hypot(after[index].x-truth[index].x,after[index].y-truth[index].y)<.7);
 assert.ok(Math.abs(after[index].radius-truth[index].radius)<.7);
 for(let i=0;i<before.length;i++){assert.equal(after[i].symbol,before[i].symbol);if(i!==index)assert.deepEqual(after[i],before[i]);}
 assert.equal(refineFailedNr(image,matrix,block,{...diagnostic,extraRows:1}),block);
 const blank={...image,pixels:new Uint8ClampedArray(width*height*4).fill(255)};
 assert.equal(refineFailedNr(blank,matrix,block,diagnostic),block);
});
