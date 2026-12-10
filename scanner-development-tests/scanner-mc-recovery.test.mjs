import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverScannerMcRow,expandScannerMcBlock} from '../alberta-scanner-test/src/scanner-mc-recovery.js';
const page={width:612,height:289.44},scale=2.4;
function fixture(){
 const outlines=[0,1,2,3].map(j=>[(20+j*14)*scale,30*scale,3*scale]);
 const row={points:outlines.map(p=>p.slice(0,2)),observed:[true,true,true,true],number:1,source:'number+grid'};
 const item={id:'MC1',kind:'mc',bounds:{x:15,y:25,width:40,height:10},choices:[0,2].map(j=>({symbol:'AB'[j/2],x:20+j*14,y:30,radius:3}))};
 return {item,rows:[row],outlines};
}
const recover=f=>recoverScannerMcRow(f.item,f.rows,f.outlines,scale,page);
test('recover complete numbered row with two corroborating observed sites',()=>{const r=recover(fixture());assert.equal(r.choices.length,4);assert.equal(r.choices.map(c=>c.symbol).join(''),'ABCD');assert.ok(r.choices.every(c=>c.provenance==='observed'));assert.ok(expandScannerMcBlock({bounds:{x:15,y:25,width:40,height:10}},[r]).bounds.width>40);});
test('reject missing, conflicting or ambiguous structured evidence',()=>{for(const mode of ['missing','unobserved','duplicate','conflict','unnumbered','unmatched']){const f=fixture();if(mode==='missing')f.outlines.pop();if(mode==='unobserved')f.rows[0].observed[3]=false;if(mode==='duplicate')f.rows.push({...f.rows[0]});if(mode==='conflict')f.rows[0].source='choice-count-conflict';if(mode==='unnumbered')delete f.rows[0].number;if(mode==='unmatched')f.item.choices[1].x+=7;assert.equal(recover(f),null,mode);}});
