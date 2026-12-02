// Reproduce committed experimental metrics, not a production acceptance gate.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {stressA} from './response-hypotheses.mjs';
import {experimentC} from './document-hypotheses.mjs';
import {experiment as poseExperiment} from './pose-response-inference.mjs';

function expected(name) {
  const content = readFileSync(new URL(name, import.meta.url), 'utf8');
  const match = content.match(/```json\s+([\s\S]*?)\s+```/);
  assert.ok(match, 'Missing committed metrics in ' + name);
  return JSON.parse(match[1]);
}
function verify(name, actual) {
  assert.deepEqual(actual, expected(name));
  console.log('PASS reproduction:', name);
}
verify('RRE-15-17-RESPONSE-HYPOTHESES.md', stressA());
const script = fileURLToPath(new URL('benchmark-morphology-fusion.mjs', import.meta.url));
verify('RRE-18-20-MORPHOLOGY-FUSION.md', JSON.parse(execFileSync(process.execPath, [script], {encoding:'utf8', maxBuffer: 2**20})));
verify('RRE-21-22-DOCUMENT-HYPOTHESES.md', experimentC());
verify('RRE-22B-POSE-RESPONSE.md', poseExperiment());
const hwr = fileURLToPath(new URL('benchmark-frozen-handwriting.mjs', import.meta.url));
verify('RRE-19B-FROZEN-HANDWRITING.md', JSON.parse(execFileSync(process.execPath, [hwr], {encoding:'utf8', maxBuffer: 2**20})));
