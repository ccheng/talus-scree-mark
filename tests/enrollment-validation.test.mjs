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
