import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const functionText=(name,next)=>html.slice(html.indexOf('function '+name+'('),html.indexOf('function '+next+'('));
const sandbox={};
vm.createContext(sandbox);
vm.runInContext(functionText('next84','nextPanel84')+functionText('holds','showHeld')+'const versions=v=>[v,...(v.others||[])];',sandbox);
const next=v=>sandbox.next84(v);
const v=(extra={})=>({parts:2,next:2,qs:[{type:'MC',part:0},{type:'NR',part:1}],rows:[{name:'Synthetic',check:false,cells:[{score:1},{score:1}]}],...extra});
const row=(cells,check=false)=>[{check,cells}];
test('blank form directs to key acquisition before marking',()=>assert.equal(next(v({blankOnly:true,next:0})).action,'attachKey84()'));
test('unconfirmed pairing blocks marking',()=>assert.equal(next(v({mapping:[[1,2]],paired:false,next:0})).action,'pairing()'));
test('saved incomplete stack directs back to scanning',()=>assert.equal(next(v({next:1})).action,'scan()'));
test('confirmed key without students directs to acquisition',()=>assert.equal(next(v({rows:[]})).action,'importOptions84()'));
test('held pages take precedence, not individual response review',()=>assert.equal(next(v({rows:row([{score:null},{score:null,held:true}])})).action,'resolvePage(0,1)'));
test('identity must be checked then ordinary response review',()=>{
 assert.equal(next(v({rows:row([{score:1},{score:null}],true)})).action,'confirmName(0)');
 assert.equal(next(v({rows:row([{score:1},{score:null}])})).action,"go('Review')");
});
test('unfinished other version directs to that version',()=>assert.equal(next(v({others:[v({next:0})]})).action,'switchTo(1)'));
test('complete version directs to results',()=>assert.equal(next(v()).action,"go('Results')"));
test('disabled response not counted as work',()=>assert.equal(next(v({qs:[{disabled:true,part:0},{part:1}],rows:row([{score:null,held:true},{score:1}])})).action,"go('Results')"));
test('sample allows review without profile',()=>assert.equal(next(v({sample:true,next:undefined,rows:row([{score:1},{score:null}])})).action,"go('Review')"));
test('preview storage separate and exact service worker release',()=>{assert.ok(html.includes('scree-assessment-desk-84-preview'));assert.ok(!html.includes("indexedDB.open('scree-assessment-desk-83'"));assert.ok(html.includes('sw.js?release=843e11r1'))});

test('multiple unresolved names offer bulk matching without workspace navigation',()=>assert.equal(next(v({rows:[...row([{score:1},{score:1}],true),...row([{score:1},{score:1}],true)]})).action,'identityOptions84()'));

test('name diagnostics panel labels legacy missing traces and records actual call path',()=>{
 assert.ok(html.includes('Recognition details'));assert.ok(html.includes('No execution trace was saved'))
 assert.ok(html.includes('name84.recognizeName(await engine,input,centers,trace)'))
 assert.ok(html.includes('nameOCR(p.cleaned,p.centers,p)'))
})
test('name-only reread preserves teacher identity and mark decisions',()=>{
 const code=html.slice(html.indexOf('async function rereadName84'),html.indexOf('function confirmName(i)'))
 assert.ok(code.includes('await nameWorkflow84.readRegisteredName(doc,target,session)'));assert.ok(code.includes('nameWorkflow84.saveNameEvidence(doc,target,result)'))
 assert.ok(!/row\.(name|check|cells)\s*=/.test(code))
})

test('bulk defaults to registered path; manual remains explicit and fallback',()=>{
 const bulk=html.slice(html.indexOf('function startNameRead84'),html.indexOf('function showNameBulk84'))
 assert.ok(bulk.includes('if(!nameWorkflow84.hasRegisteredName(a))return nameRegion()'))
 assert.ok(bulk.includes('nameWorkflow84.readRegisteredName(doc,t,session)'))
 assert.ok(bulk.includes('persist:()=>save()'))
 assert.ok(html.includes("button('Read names','startNameRead84()')"))
 assert.ok(html.includes("button('Select name area manually','nameRegion()')"))
})
test('bulk UI explicitly offers both scopes and opens original readings without committing identity',()=>{
 const code=html.slice(html.indexOf('function startNameRead84'),html.indexOf('async function nameRegion'))
 assert.ok(code.includes("runBulkNameRead84('unchecked')"));assert.ok(code.includes("runBulkNameRead84('all')"))
 assert.ok(code.includes("bulkNameTargets(doc,reset?'all':scope)"));assert.ok(code.includes('confirmedNameComparisons(a,completed)'))
 assert.ok(code.includes("confirmName(i,false)"));assert.ok(!code.includes('commitName('))
})
test('reset has explicit confirmation and saves cleared identities before any fresh read',()=>{
 const code=html.slice(html.indexOf('function startNameRead84'),html.indexOf('async function nameRegion'))
 assert.ok(code.includes("button('Reset and reread all names','confirmNameReset84()')"))
 assert.ok(code.includes("button('Cancel','startNameRead84()')"))
 assert.ok(code.includes("runBulkNameRead84('reset')"))
 assert.ok(code.indexOf('resetNameIdentities(doc)')<code.indexOf('try{await save()}catch(e){undo();throw e}'))
 assert.ok(code.indexOf('try{await save()}catch(e){undo();throw e}')<code.indexOf('runNameTargets(doc,targets'))
 assert.ok(code.includes('targets=nameWorkflow84.bulkNameTargets(doc)'))
})
