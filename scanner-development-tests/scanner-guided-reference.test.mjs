import test from 'node:test';
import assert from 'node:assert/strict';
import {improvesReference} from '../alberta-scanner-test/src/scanner-guided-reference.js';
test('guided reference requires nondegrading improvement',()=>{
 assert.equal(improvesReference({usable:2,blank:2},{usable:4,blank:3}),true);
 assert.equal(improvesReference({usable:4,blank:2},{usable:3,blank:3}),false);
 assert.equal(improvesReference({usable:3,blank:3},{usable:4,blank:2}),false);
 assert.equal(improvesReference({usable:4,blank:4},{usable:4,blank:4}),false);
});
