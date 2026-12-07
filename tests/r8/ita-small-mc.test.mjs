import test from 'node:test';import assert from 'node:assert/strict';
import * as E from '../../app/src/cp29/geometry.js';
import {smallMcAnchors,smallMcEvidence} from '../../app/src/cp29/small-mc.js';
import {prepareComponents} from '../../app/src/cp29/adapter.js';
const S=2.5,W=1530,H=1980;
const make=()=>({width:W,height:H,pixels:new Float32Array(W*H).fill(1)});
const rect=(im,x,y,w,h)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)im.pixels[j*W+i]=.05;};
const items=[1,2].map((n,j)=>({id:'MC'+n,kind:'mc',bounds:{x:97,y:100+j*20-3,width:48,height:6},choices:Array.from('ABCD',(symbol,k)=>({x:100+k*14,y:100+j*20,radius:3,symbol,provenance:'observed'}))}));
const block={id:'isolated',kind:'mc',bounds:{x:97,y:97,width:48,height:26},items};
function image({eraseLabel=false,shiftRing=false}={}){
 const im=make();for(const [j,i] of items.entries()){
  const y=i.choices[0].y*S;
  if(!(eraseLabel&&j===0)){
   rect(im,194,y-8,3,16);rect(im,190,y-8,7,3);rect(im,190,y+5,10,3);
   if(j===1){rect(im,201,y-5,3,12);rect(im,200,y+5,7,3);}
  }
  for(const c of i.choices)for(let v=-10;v<=10;v++)for(let u=-10;u<=10;u++)if(Math.abs(Math.hypot(u,v)-c.radius*S)<1.25)im.pixels[(Math.round(c.y*S)+v+(shiftRing&&j===0?5:0))*W+Math.round(c.x*S)+u]=.05;
 }return im;
}
test('legacy restriction stays; ITA admits only independently qualified two-row path',()=>{
 const p={id:'test',name:'test',revision:1,page:{width:612,height:792,units:'pt',origin:'top-left',orientation:'portrait'},components:[block]};
 assert.throws(()=>prepareComponents(p,{smallMc:false}),/isolated/);
 assert.equal(prepareComponents(p,{smallMc:true})[0].smallMc,true);
 assert.throws(()=>prepareComponents({...p,components:[{...block,items:[items[0]],bounds:items[0].bounds}]},{smallMc:true}),/isolated/);
});
test('two independent printed patches and all held-out rings required',()=>{
 const ref=image(),anchors=smallMcAnchors(ref,block,[block],S,E);
 assert.equal(anchors.length,2);
 const good=smallMcEvidence(ref,ref,block,anchors,S,E);assert(good.available,JSON.stringify(good));
 assert(!smallMcEvidence(ref,image({eraseLabel:true}),block,anchors,S,E).available);
 assert(!smallMcEvidence(ref,image({shiftRing:true}),block,anchors,S,E).available);
 assert(!smallMcEvidence(ref,ref,block,[],S,E).available);
});
