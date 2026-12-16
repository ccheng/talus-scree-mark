import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {shifted,contrast} from './v71/probes.mjs';
import {raster} from './v61-raster.mjs';
import {structure,circles,allSites} from '../alberta-scanner-test/src/scanner-collective.js';
test('V71 scanner benchmark replays all layouts from generated inputs',()=>{
 const rows=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('./v71/forms.mjs',import.meta.url))]));
 assert.equal(rows.length,48);
 for(const r of rows){
  if(r.path==='D'||r.path==='A')assert.equal(r.failure,undefined);
  if(!r.failure)assert.equal(r.contrastCorrect,r.n);
 }
});
test('V71 translation cannot resolve competing layouts or absent observations',()=>{
 const l=structure(circles(raster())),p=allSites(l);
 assert.equal(shifted(l,[]),null);
 assert.equal(shifted(l,[...p,...p.map(a=>({...a,x:a.x+16}))]),null);
 const g=raster();g.values.fill(245);
 assert.equal(contrast(g,l.mc[0]),'?');
});
test('V71 risk counts partition each set and reproduce frozen V70 decisions',()=>{
 const load=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
 const ref=load('./v70/qualification70.json');
 for(const [k,r] of Object.entries(load('./v71/results.json'))){
  for(const name of ['v69','v70','logistic','temperature','isotonic','quality']){
   const a=r[name];
   assert.equal(a.correct+a.wrong+a.withheld,r.rows);
   assert.ok(a.correct<=a.exact);
   assert.deepEqual(a.coverageCounts,[...a.coverageCounts].sort((a,b)=>a-b));
  }
  if(k!=='usps')assert.deepEqual([r.v70.correct,r.v70.wrong,r.v70.withheld],ref[k].fusion['boost-ts'].proposals);
 }
});
