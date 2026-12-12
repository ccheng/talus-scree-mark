import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=name=>readFile(new URL('../alberta-scanner-test/src/'+name,import.meta.url),'utf8');
const [local,adapter,worker,diag]=await Promise.all(['cp29/local-d9jk2.js','cp29/adapter-d9jk2.js','cp29/worker-d9jk2.js','scanner-diagnostics-d9jk2.js'].map(src));
const revision=adapter.match(/export const scannerRecognitionRevision='([^']+)'/)[1];
function fixture(){
 const state={mode:'ok',revision};
 class MockWorker{
  constructor(){this.listeners={};}
  addEventListener(n,f){this.listeners[n]=f;}
  removeEventListener(n,f){if(this.listeners[n]===f)delete this.listeners[n];}
  terminate(){}
  postMessage(m){this.listeners.message?.({data:{id:m.id,revision:state.revision,ok:state.mode==='ok',result:{probe:'accepted'},error:'worker rejection'}});}
 }
 const code=local.replace(/^import .*;\n/gm,'').replace(/^export /gm,'').replace('import.meta.url',JSON.stringify('https://example.invalid/preview/src/cp29/local-d9jk2.js'));
 const create=new Function('Worker','scannerRecognitionRevision','blankReference','storageKey','setTimeout','clearTimeout','URL','DOMException','globalThis',code+'\nreturn {requestCandidate,closeCandidateWorker};');
 return {state,client:create(MockWorker,revision,()=>{},()=>{},()=>0,()=>{},URL,DOMException,{})};
}
test('scanner client and worker share revision and diagnostics identify it',()=>{assert(local.includes('data.revision!==scannerRecognitionRevision'));assert(local.includes("storageKey,scannerRecognitionRevision} from './adapter-d9jk2.js'"));assert(worker.includes("storageKey,scannerRecognitionRevision} from './adapter-d9jk2.js'"));assert(diag.includes("recognitionRevision:'"+revision+"'"));});
test('actual client accepts current native discovery response',async()=>{const {client}=fixture();assert.equal((await client.requestCandidate('probe-scanner-mc',{})).probe,'accepted');});
test('actual client accepts current registration response',async()=>{const {client}=fixture();assert.equal((await client.requestCandidate('read-profile',{})).probe,'accepted');});
test('actual client rejects mismatched worker revision',async()=>{const {client,state}=fixture();state.revision='wrong-revision';await assert.rejects(client.requestCandidate('probe-scanner-mc',{}),/version mismatch/);});
test('actual client propagates current worker error',async()=>{const {client,state}=fixture();state.mode='error';await assert.rejects(client.requestCandidate('probe-scanner-mc',{}),/worker rejection/);});
