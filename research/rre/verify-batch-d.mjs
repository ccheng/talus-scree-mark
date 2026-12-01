import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sample,inferV4} from './engine.mjs';
import {setDistribution} from './pose-response-inference.mjs';
import {fastSetDistribution,testSetOptimization} from './fast-set-distribution.mjs';
import {evaluateUnified} from './unified-sheet.mjs';
import {evaluateUnifiedV2} from './unified-sheet-v2.mjs';
const api={sample,inferV4,setDistribution};
function expected(name){const s=readFileSync(new URL(name,import.meta.url),'utf8');return [...s.matchAll(/```json\s+([\s\S]*?)\s+```/g)].map(x=>JSON.parse(x[1]));}
assert.deepEqual(evaluateUnified(api),expected('RRE-22C-23-FULL-SHEET.md')[0]);
const [old,fresh]=expected('RRE-22C1-23-CORRECTION.md');
assert.deepEqual(evaluateUnifiedV2(api),old);
assert.deepEqual(evaluateUnifiedV2(api,57331),fresh);
const perf=testSetOptimization(setDistribution,fastSetDistribution);
for(const p of perf){assert.equal(p.disagree,0);assert.ok(p.maxDelta<1e-12);assert.ok(p.maxNorm<1e-12)}
console.log('PASS deterministic Batch D characterization reproduction and posterior equivalence', JSON.stringify(perf));
