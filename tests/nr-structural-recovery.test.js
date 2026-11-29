import test from 'node:test';
import assert from 'node:assert/strict';
import {structuralProposal} from '../app/src/psa-nr/structural-recovery.js';
import {auditSites} from '../app/src/psa-nr/semantic-corrective.js';
import {resolveSemanticOutput} from '../app/src/semantic-review.js';
import {applySemanticRecovery} from '../app/src/semantic-page-recovery.js';

const w=76,h=176,region={x:10,y:20,width:w,height:h},page={width:612,height:792};
const raster=new Uint8Array(w*h).fill(235);
function ring(x,y,r){for(let j=0;j<h;j++)for(let i=0;i<w;i++)raster[j*w+i]=Math.max(0,raster[j*w+i]-Math.round(Math.max(0,1-Math.abs(Math.hypot(i-x,j-y)-r)/1.2)*175));}
for(let r=0;r<10;r++)for(let c=0;c<4;c++)ring(13+c*15,48+r*12,r===0?3.5:5.16);
for(const c of [1,2])ring(13+c*15,36,2.64);
const deps={auditSites,extractInterior:()=>null,classify:()=>null};
const unresolved={status:'unresolved'};
test('structure-first fallback stays inferred and preserves existing hard semantic output',()=>{
 const result=structuralProposal(raster,w,h,unresolved,[],[],deps);
 assert.equal(result.status,'structural-review');
 assert.equal(result.automaticAcceptance,false);
 const mapping=resolveSemanticOutput(result,region,1);
 assert.ok(mapping?.structural);
 assert.equal(mapping.slots.flatMap(s=>s.choices).length,42);
 assert.ok(mapping.slots.flatMap(s=>s.choices).every(c=>c.observed===false&&c.provenance==='inferred'));
 assert.equal(resolveSemanticOutput({...result,automaticAcceptance:true},region,1),null);
 assert.equal(resolveSemanticOutput({...result,centers:result.centers.slice(1)},region,1),null);
 assert.equal(resolveSemanticOutput({...result,decimals:[result.decimals[0],result.decimals[0]]},region,1),null);
 for(const status of ['blocked-symbols','blocked-uncertain','provisional-review']){
  const prior={status};assert.equal(structuralProposal(raster,w,h,prior,[],[],deps),prior);
 }
 const site=result.centers[0];
 const contradicted=structuralProposal(raster,w,h,unresolved,[[site.x,site.y,3,5,9,1,.5,9,.2]],[],deps);
 assert.equal(contradicted.status,'blocked-symbols');
 assert.equal(resolveSemanticOutput(contradicted,region,1)?.hard,true);
 const candidate={bounds:region,recovery:'nr',requiresResolution:true};
 const initial={components:[],conflictRegions:[candidate],issues:['psa-conflicting-grids'],diagnostics:[],psa:{}};
 const next=applySemanticRecovery(initial,0,mapping,region,page,[]);
 assert.equal(next.components.length,0);
 assert.equal(next.conflictRegions.length,1);
 assert.equal(next.conflictRegions[0].semanticRecovery.mapping.structural,true);
 const lock={...candidate,semanticBlocked:{hard:true}};
 const locked={...initial,conflictRegions:[lock]};
 assert.equal(applySemanticRecovery(locked,0,mapping,region,page,[]),locked);
 assert.equal(applySemanticRecovery(initial,0,mapping,region,page,[region]),initial);
});
