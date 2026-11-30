import test from 'node:test';
import assert from 'node:assert/strict';
import {neighboringNrSearchRegions} from '../app/src/semantic-page-recovery.js';
import {preferNrRepair,refinePrintedRing} from '../app/src/nr-metrology.js';
const page={width:612,height:792};
const bounds=(x,y=160)=>({x,y,width:52,height:114});
const result={components:[{kind:'mc',bounds:{x:200,y:110,width:60,height:190}}],conflictRegions:[308,381,454].map(x=>({bounds:bounds(x),recovery:'nr',requiresResolution:true}))};
test('R1 three regular NR regions predict a bounded missing-neighbor search, not a mapping',()=>{
 const r=neighboringNrSearchRegions(result,page);
 assert.deepEqual(r,[bounds(527)]);
 assert.deepEqual(neighboringNrSearchRegions(result,page,[bounds(527)]),[]);
 assert.deepEqual(neighboringNrSearchRegions({...result,conflictRegions:result.conflictRegions.slice(0,2)},page),[]);
 assert.deepEqual(neighboringNrSearchRegions({...result,conflictRegions:[308,381,480].map(x=>({bounds:bounds(x),recovery:'nr'}))},page),[]);
 assert.equal(result.conflictRegions.length,3);
});
test('R1 partial repair retains support without authorizing a failed grid',()=>{
 const site=(symbol,weak)=>({item:'NR2',column:1,symbol,weak});
 const before={checked:42,supported:33,missingRows:2,sites:[site('1',true),site('2',false)]};
 const after={...before,supported:35,missingRows:1,sites:[site('1',false),site('2',false)]};
 assert.equal(preferNrRepair(before,after),true);assert.equal(after.verified,undefined);
 assert.equal(preferNrRepair(before,{...after,extraRows:1}),false);
 assert.equal(preferNrRepair(before,{...after,sites:[site('1',false),site('2',true)]}),false);
 assert.equal(preferNrRepair(before,{...after,inFrame:false}),false);
});
test('R1 verifier-aligned repair requires outer ring, not printed glyph fragments',()=>{
 const q={x:30,y:30,radius:5,symbol:'1'},neighbor={x:30,y:42,radius:5};
 const b={x:10,y:10,width:50,height:50};
 const sample=(x,y)=>Math.abs(Math.hypot(x-30.4,y-30.2)-5.25)<.45?25:245;
 const fit=refinePrintedRing(sample,q,[q,neighbor],b,{strict:true,validationAligned:true,minRadius:4,maxRadius:5.6});
 assert.ok(fit);assert.ok(Math.hypot(fit.x-30.4,fit.y-30.2)<.6);
 assert.equal(refinePrintedRing((x,y)=>Math.abs(x-30)<.5&&Math.abs(y-30)<3?25:245,q,[q,neighbor],b,{strict:true,validationAligned:true,minRadius:4,maxRadius:5.6}),null);
});
