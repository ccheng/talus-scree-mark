import test from 'node:test';
import assert from 'node:assert/strict';
import {proposeHandwritingBoxes} from '../../app/src/cpas-recognition/handwriting-boxes.js';
import {validatedWritingBoxes} from '../../app/src/completed-handwriting.js';

// Synthetic coordinates only. Never commit the Product Owner's photograph,
// diagnostics, real question identifiers or raw geometry.
const page={width:120,height:180};
function fixture({skew=.035,outlier=1.2,missing=false,large=false}={}){
 const scale=4,width=page.width*scale,height=page.height*scale;
 const values=new Uint8Array(width*height).fill(245);
 const centers=[32,46,60,74],origin=53;
 const slots=centers.map((x,c)=>({id:'NR1.'+(c+1),choices:[...((c===1||c===2)?[{symbol:'.',x,y:51+skew*(x-origin),radius:2}]:[]),...Array.from({length:10},(_,n)=>({symbol:String(n),x:x+(c===3&&n===2?-outlier:large&&c===3&&n<4?-4:0),y:65+n*10+skew*(x-origin),radius:3.5}))]}));
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=i/scale,y=j/scale-skew*(x-origin);
  const horizontal=x>=25&&x<=81&&(Math.abs(y-22)<.4||(!missing&&Math.abs(y-38)<.4));
  const vertical=y>=22&&y<=38&&[25,39,53,67,81].some(v=>Math.abs(x-v)<.4);
  if(horizontal||vertical)values[j*width+i]=15;
 }
 const components=[{id:'b',kind:'nr',bounds:{x:20,y:16,width:65,height:145},items:[{id:'NR1',kind:'nr',bounds:{x:20,y:16,width:65,height:145},slots}]}];
 return {gray:{width,height,values},profile:{page,components},registration:{status:'registered',pageToSource:[scale,0,0,0,scale,0,0,0,1]}};
}
function propose(f,robustFrame){return proposeHandwritingBoxes(f.gray,f.profile,f.registration,{extendedFrame:true,robustFrame}).items[0];}
test('R8 robust writing frame measures real edges without moving an isolated bubble',()=>{
 const f=fixture(),before=JSON.stringify(f.profile);
 assert.equal(propose(f,false).reason,'unsupported-column-geometry');
 const r=propose(f,true);
 assert.equal(r.status,'proposed',JSON.stringify(r));
 assert.equal(r.boxes.length,4);
 const inset=Object.fromEntries(r.boxes.map(q=>[q.id,{x:q.x+.35,y:q.y+.35,width:q.width-.7,height:q.height-.7}]));
 assert.equal(Object.keys(validatedWritingBoxes(inset,page,f.profile.components)).length,4);
 assert.equal(JSON.stringify(f.profile),before);
});
test('R8 robust writing frame rejects missing printed edge and excessive column displacement',()=>{
 assert.notEqual(propose(fixture({missing:true}),true).status,'proposed');
 assert.notEqual(propose(fixture({large:true}),true).status,'proposed');
});
