import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [research,root]=process.argv.slice(2).map(p=>resolve(p));
const src=resolve(research,'research/rre'),folder=resolve(root,'tests/acceptance/m4/fixtures'),port=pathToFileURL(resolve(root,'app/src/cp29/engine.js')).href;
for(const [harness,archive,expected] of [['reference','cp28-final-reference-ci-results.json',66],['historical','cp28-historical-ci-results.json',150]]){
 const original=readFileSync(resolve(src,'verify-rre-cp28-'+harness+'.mjs'),'utf8');
 const code=original.replace("import {createReferenceEngine,pin,enginePin} from './cp28-reference-engine.mjs';",`import {createBrowserEngine,pin,enginePin} from '${port}';\nconst createReferenceEngine=async root=>createBrowserEngine({load:async p=>new Uint8Array(readFileSync(resolve(root,'app/assets',p)))});`);
 assert.notEqual(code,original);
 const script=resolve(src,'cp29-port-'+harness+'.mjs'),output=resolve(src,'cp29-'+harness+'.json');
 writeFileSync(script,code);execFileSync(process.execPath,[script,root,folder,output],{stdio:'inherit'});
 const actual=JSON.parse(readFileSync(output)),prior=JSON.parse(readFileSync(resolve(src,archive)));
 const key=r=>[r.family,r.condition,r.mode].join('|'),lookup=new Map(prior.rows.map(r=>[key(r),r]));
 assert.equal(actual.rows.length,expected);assert.equal(lookup.size,expected);
 let n=0;for(const row of actual.rows){const prev=lookup.get(key(row));assert.ok(prev);assert.equal(row.admitted,prev.admitted,key(row));assert.equal(row.reason,prev.reason,key(row));for(const item of row.items){const old=prev.items.find(i=>i.id===item.id);assert.ok(old);assert.deepEqual([item.answer,item.review,item.p],[old.answer,old.review,old.p],key(row)+' '+item.id);n++;}}
 if(harness==='reference')assert.deepEqual(actual.pageRows,prior.pageRows);
 console.log('CP29_PARITY '+JSON.stringify({harness,scans:expected,items:n,pass:true}));
}
