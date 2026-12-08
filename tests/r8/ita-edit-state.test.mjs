import test from 'node:test';import assert from 'node:assert/strict';
import {activeAuthoringEdits} from '../../app/src/profile-editor.js';
test('one shared edit predicate includes zero index, empty taps and pending confirmation',()=>{
 assert.deepEqual(activeAuthoringEdits({}),[]);
 assert.deepEqual(activeAuthoringEdits({exclusionEdit:0,endpoints:[],nrReviewPending:{}}),['nr-confirmation','exclusion-edit','bubble-placement']);
 assert.deepEqual(activeAuthoringEdits({grid:null,editing:null,exclusionEdit:undefined,endpoints:null,recoveringNr:null,manualNrTarget:null}),[]);
 assert.deepEqual(activeAuthoringEdits({mappingBlock:'x',renumberBlock:'y',recoveringNr:{}}),['symbol-mapping','renumbering','nr-recovery']);
});
