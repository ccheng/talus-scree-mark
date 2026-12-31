import test from 'node:test';
import assert from 'node:assert/strict';
import {multiBlocks} from './fixtures.mjs';
import {locate as baseline} from '../../desk83/unified80.js';
import {locate as candidate} from '../unified80.js';
import {inspectTrace,heldReport,recoverySummary} from '../diagnostic84.js';
import {analyse} from '../held83.js';
import {diagnostics} from '../fresh83.js';

function checkPrivacy(o){
 let str=JSON.stringify(o);
 for(const k of ['geometry','matrix','rotationMatrix','seed','coords','x','y','radius','points','image','pixels','answers','studentName']) assert.ok(!str.includes('"'+k+'":'),'private field '+k);
 assert.ok(!str.includes('private_sentinel'));
}
for(const type of ['coherent','local'])test('independent block holdout: '+type,()=>{
 const expected=type==='coherent'?'held rows supported':'held rows contradicted';
 const f=multiBlocks({type}),before=structuredClone(f.model),srcBefore=structuredClone(f.input);
 assert.throws(()=>baseline(structuredClone(f.g),f.model,f.input),/student registration failed/);
 assert.throws(()=>candidate(f.g,f.model,f.input,{geometryTrace:true}),/student registration failed/);
 const evidence=inspectTrace(f.g.context.recovery,f.model.blocks),h=evidence.hypothesis;
 assert.equal(evidence.details.verified,true);
 assert.equal(h.status,expected);
 assert.equal(h.trainBlocks,3);assert.equal(h.heldBlocks,1);
 assert.equal(h.heldSelected,15);assert.equal(h.heldSupported,type==='coherent'?15:0);
 assert.ok(h.rows.filter(r=>r.held).every(r=>r.block===4));
 assert.ok(evidence.predictions.some(p=>p.id==='hypothesis'&&p.label.includes('not accepted')));
 assert.deepEqual(f.model,before);assert.deepEqual(f.input,srcBefore);
 const report=heldReport([{paper:1,position:1,status:'Layout mismatch',recovery:recoverySummary(f.g.context.recovery,evidence)}]);
 assert.equal(report.pages[0].recovery.hypothesis.status,expected);
 checkPrivacy(report);
});
test('new gate and hypothesis export is allowlisted recursively; no arrays of pose coordinates',()=>{
 const f=multiBlocks({type:'coherent'});
 assert.throws(()=>candidate(f.g,f.model,f.input,{geometryTrace:true}));
 const evidence=inspectTrace(f.g.context.recovery,f.model.blocks);
 const malicious={x:999999999,y:999999999,private:'private_sentinel'};
 evidence.details.direct.matrix=[malicious];
 evidence.details.direct.inner={gate:'private_sentinel',seed:[malicious],row:2};
 evidence.details.rotation.probes[0].rotationMatrix=[malicious];
 evidence.hypothesis.matrix=[malicious];
 evidence.hypothesis.rows[0].coords=malicious;
 evidence.predictions[0].matrix=[malicious];evidence.predictions[0].anchors=[malicious];evidence.predictions[0].reference=[malicious];evidence.predictions[0].rows[0].coords=malicious;evidence.predictions[0].label='private_sentinel';
 const report=heldReport([{paper:1,position:1,status:'Layout mismatch',recovery:recoverySummary(f.g.context.recovery,evidence)}]);
 checkPrivacy(report);
 assert.ok(!JSON.stringify(report).includes('999999999'));
 assert.equal(report.pages[0].recovery.attemptDetails.verified,true);
 assert.ok(report.pages[0].recovery.attemptDetails.rotation.probes.length<=10);
 assert.ok(report.pages[0].recovery.predictions.length>0);
 for(const p of report.pages[0].recovery.predictions)assert.ok(Object.keys(p).every(k=>['id','gate','rms','rows'].includes(k)));
 const fresh=diagnostics([{k:0,i:0,p:0,status:'blocked',stage:'registration',registered:false,count:5,pending:[],differences:[],compared:0,reason:'Layout mismatch',recovery:recoverySummary(f.g.context.recovery,evidence)}]);
 checkPrivacy(fresh);assert.ok(!JSON.stringify(fresh).includes('999999999'));
 assert.ok(fresh.pages[0].recovery.predictions.length>0);

});
