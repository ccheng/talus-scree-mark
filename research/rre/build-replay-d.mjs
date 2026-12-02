import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
function assembleD({engine,fast,unified,ui,template,projective}){
 const strip=s=>s.replace(/export \{[^}]+\};/g,"");
 const change=(s,a,b)=>{if(!s.includes(a))throw Error("Replay source contract changed: "+a.slice(0,100));return s.replace(a,b)};
 let newUI=change(ui,"}show(engines,groups);report={format:'talus-rre-aggregate',version:1,researchOnly:true,engines:engines.map(e=>({name:e.name,elapsedMs:e.elapsedMs,matches:e.matches??null,heldOut:e.metrics?{count:e.metrics.held,inliers:e.metrics.heldInliers}:null,summary:e.result?summarize(e.result,groups):null}))};","}const dStart=performance.now(),candidate=RRE_D.unifiedSheetV2(reference,photo,groups,{sample,setDistribution:RRE_D.fastSetDistribution},{cleanBlank:false});engines.push({name:'RRE-22c.1 diagnostic (not qualified)',result:{...candidate,identity:[]},gate:candidate.identity.state,elapsedMs:Math.round(performance.now()-dStart)});show(engines,groups);report={format:'talus-rre-aggregate',version:2,researchOnly:true,engines:engines.map(e=>({name:e.name,elapsedMs:e.elapsedMs,matches:e.matches??null,heldOut:e.metrics?{count:e.metrics.held,inliers:e.metrics.heldInliers}:null,identityGate:e.gate??'not-qualified',summary:e.result?summarize(e.result,groups):null}))};");
 newUI=change(newUI,"say('Comparison completed. These are research observations, not authorized grades. Export contains aggregate counts only.')","say('Comparison completed. Diagnostic identity outcome: '+candidate.identity.state+'. Even a candidate result is not identity qualification. The new engine has known wrong-layout failures and may withhold valid sheets. Research observations only; aggregate export contains counts and gate status.')");
 newUI=change(newUI,"function refresh(){by('run').disabled=busy||!profile||Object.values(slots).some(s=>!s.image||s.corners?.length!==4);by('export').disabled=busy||!report}","function refresh(){by('run').disabled=busy||!profile||Object.values(slots).some(s=>!s.image||s.corners?.length!==4);by('export').disabled=busy||!report;if(!report&&!busy)by('results').replaceChildren();for(const id of ['profile-file','truth-file','blank-file','photo-file','profile-select'])if(id!=='profile-select'||profiles.length)by(id).disabled=busy;}");
 const script="'use strict';\n"+strip(engine)+"\n"+projective.replace(/export function /g,"function ")+"\nconst RRE_D=(()=>{\n"+strip(fast)+"\n"+strip(unified)+"\nreturn {unifiedSheetV2,fastSetDistribution};})();\n"+newUI;
 if(/<\/script/i.test(script))throw Error("Unsafe script closing sequence");
 const html=change(template,"Research only. No grading or assessment authorization.","Research only — Batch D experimental comparison. The new candidate is known to admit some incompatible layouts and withhold valid sheets. No grading or assessment authorization.");
 return {script,html};
}
const dir=fileURLToPath(new URL('.',import.meta.url));const read=n=>readFileSync(resolve(dir,n),'utf8');
const {script,html}=assembleD({engine:read('engine.mjs'),fast:read('fast-set-distribution.mjs'),unified:read('unified-sheet-v2.mjs'),ui:read('replay-ui.js'),template:read('replay-template.html'),projective:read('../../app/src/projective.js')});
const hash=createHash('sha256').update(script).digest('base64');
writeFileSync(resolve(process.argv[2]??'rre-private-replay-d.html'),html.replace('__HASH__',hash).replace('__SCRIPT__',()=>script));
console.log('Built Batch D research replay; CSP-hashed inline script and no external assets.');
