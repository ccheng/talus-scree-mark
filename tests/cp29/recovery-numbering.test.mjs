import test from 'node:test';
import assert from 'node:assert/strict';
import {planDiscoveryIds,recoveryNrReservations} from '../../app/src/discovery-numbering.js';
const page={width:612,height:792};
const region={x:40,y:40,width:100,height:200},bounds={x:50,y:70,width:80,height:160};
const slots=[0,1,2,3].map(i=>({id:'s'+i,choices:[...(i===1||i===2?'.':'')+'0123456789'].map((symbol,j)=>({symbol,x:60+i*20,y:80+j*12,radius:3}))}));
const recovery={recovery:'nr',requiresResolution:true,bounds,documentLabel:'nr:1',semanticRecovery:{region,mapping:{semantic:true,headerVerified:true,numberSuggestion:1,slots}}};
const blocks=[2,3,4].map(i=>({id:'b'+i,kind:'nr',bounds:{x:150+(i-2)*110,y:40,width:100,height:200},items:[{id:'item'+i,kind:'nr',slots}]}));
const ids=new Set(blocks.map(b=>b.id));
const allocated=p=>blocks.map(b=>p.get(b.id).get(b.items[0].id).id);
test('reserve localized verified recovery without renumbering kept or printed claims',()=>{
 const reserve=recoveryNrReservations([recovery],blocks,page);
 assert.deepEqual(reserve,['NR1']);
 assert.deepEqual(allocated(planDiscoveryIds([],blocks,[],ids,reserve)),['NR2','NR3','NR4']);
 const kept=[{id:'kept',items:[{id:'NR1',slots:[{id:'NR1.1'}]}]}];
 assert.equal(kept[0].items[0].id,'NR1');
 assert.deepEqual(allocated(planDiscoveryIds(kept,blocks,[],ids,reserve)),['NR2','NR3','NR4']);
 const claims=[{id:'b2',numberSuggestion:1}];
 assert.equal(allocated(planDiscoveryIds([],blocks,claims,ids,reserve))[0],'NR1','explicit conflicting print claim remains for duplicate review');
 assert.deepEqual(allocated(planDiscoveryIds([],blocks,[],ids)),['NR1','NR2','NR3']);
});
test('no reservation for ambiguous, unsupported, excluded or locked recoveries',()=>{
 for(const c of [{...recovery,unlocalized:true},{...recovery,semanticBlocked:{hard:true}},{...recovery,documentLabel:'nr:2'},{...recovery,requiresResolution:false},{...recovery,semanticRecovery:{...recovery.semanticRecovery,mapping:{...recovery.semanticRecovery.mapping,headerVerified:false}}}]){
  assert.deepEqual(recoveryNrReservations([c],blocks,page),[]);
 }
 assert.deepEqual(recoveryNrReservations([recovery,structuredClone(recovery)],blocks,page),[]);
 assert.deepEqual(recoveryNrReservations([recovery],blocks,page,[bounds]),[]);
 assert.deepEqual(recoveryNrReservations([recovery],blocks,page,[],[{bounds,reviewed:false}]),[]);
 assert.deepEqual(recoveryNrReservations([recovery],blocks,page,[],[{reviewed:false}]),[]);
});
