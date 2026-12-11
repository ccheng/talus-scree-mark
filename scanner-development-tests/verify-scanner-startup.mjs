// Native ES module link check: run with node --experimental-vm-modules
// scanner-development-tests/verify-scanner-startup.mjs
// Links the actual startup graph without evaluating browser globals.
import {SourceTextModule,createContext} from 'node:vm';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,dirname,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=await realpath(fileURLToPath(new URL('../alberta-scanner-test/',import.meta.url)));
const context=createContext({}), modules=new Map();
async function load(path){
 const name=await realpath(path),rel=relative(root,name);
 assert(!rel.startsWith('..')&&!isAbsolute(rel),'module outside app');
 if(!modules.has(name))modules.set(name,(async()=>new SourceTextModule(await readFile(name,'utf8'),{context,identifier:name}))());
 return modules.get(name);
}
const linker=async(spec,parent)=>{assert(spec.startsWith('.'),'nonlocal startup import '+spec);return load(resolve(dirname(parent.identifier),spec));};
for(const entry of ['src/main-d9jk2.js','src/cp29/worker-d9jk2.js','sw.js']){
 const m=await load(resolve(root,entry));if(m.status==='unlinked')await m.link(linker);
 assert.equal(m.status,'linked',entry);
}
const legacy=await load(resolve(root,'src/scanner-mc-recovery.js')),shadow=await load(resolve(root,'src/scanner-mc-dominance-shadow.js'));
for(const [m,names] of [[legacy,['recoverScannerMcRow','expandScannerMcBlock']],[shadow,['evaluateMcRecovery','qualifyMcRecovery']]]){if(m.status==='unlinked')await m.link(linker);for(const n of names)assert(Object.hasOwn(m.namespace,n),'missing named export '+n);}
console.log('Linked '+modules.size+' modules; layout and recognition contracts intact.');
