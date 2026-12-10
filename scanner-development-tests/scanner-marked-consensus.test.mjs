import test from 'node:test';
import assert from 'node:assert/strict';
import {alignMarkedScannerPages,corroborateScannerMc,scannerPageRows} from '../alberta-scanner-test/src/scanner-marked-consensus.js';
const page={width:612,height:289.44};
function sample(index,dx=0,dy=0){
 return {index,rows:Array.from({length:8},(_,i)=>({number:i+1,observed:4,header:true,conflict:false,points:Array.from({length:4},(_,j)=>({x:30+j*13+dx,y:40+i*15+dy,radius:3}))}))};
}
test('multi-page complete geometry, printed identity and headers corroborated',()=>{
 const a=alignMarkedScannerPages([sample(1),sample(2,1.2,-.7),sample(3,-.4,1.1)],page);
 assert.equal(a.length,3);const r=corroborateScannerMc(a,page);
 assert.equal(r.status,'corroborated');assert.equal(r.blocks[0].items.length,8);assert.ok(Math.abs(r.blocks[0].items[0].choices[0].x-30)<.01);
});
test('transient unnumbered extra row ignored, repeated extra row blocks',()=>{
 const s=[sample(1),sample(2),sample(3)];const extra={...s[0].rows[0],number:null,header:false,points:s[0].rows[0].points.map(p=>({...p,y:p.y+160}))};s[0].rows.push(extra);
 assert.equal(corroborateScannerMc(alignMarkedScannerPages(s,page),page).status,'corroborated');s[1].rows.push(extra);
 assert.equal(corroborateScannerMc(alignMarkedScannerPages(s,page),page).status,'unresolved');
});
test('missing identity or contradictory number blocks automatic acquisition',()=>{
 for(const mode of ['missing','conflict','header']){
 const s=[sample(1),sample(2),sample(3)];
 if(mode==='missing')s.forEach(p=>p.rows.splice(3,1));
 if(mode==='conflict')s[1].rows[3].number=40;
 if(mode==='header')s.forEach(p=>p.rows[3].header=false);
 assert.equal(corroborateScannerMc(alignMarkedScannerPages(s,page),page).status,'unresolved');
 }
});
test('NR overlap excluded without manufacturing MC geometry',()=>{
 const s=[sample(1),sample(2),sample(3)];
 const extra={...s[0].rows[0],number:null,header:false,points:s[0].rows[0].points.map(p=>({...p,x:p.x+300}))};
 s.forEach(p=>p.rows.push(extra));
 const r=corroborateScannerMc(alignMarkedScannerPages(s,page),page,[{bounds:{x:300,y:20,width:140,height:100}}]);
 assert.equal(r.status,'corroborated');assert.equal(r.stats.accepted,8);
});
test('missing physical ring is not an observed site',()=>{
 const row={points:[[20,30],[30,30],[40,30],[50,30]],observed:[true,true,true,true],number:1};
 const [r]=scannerPageRows({scale:1,mc:{rows:[row],outlines:[[20,30,3],[30,30,3],[40,30,3]],headers:[]}});
 assert.equal(r.observed,3);assert.equal(r.points[3].radius,null);
});
test('complementary partial rows recover only multiply observed physical sites',()=>{
 const s=[sample(1),sample(2),sample(3)];
 for(let i=0;i<3;i++){s[i].rows[3].points[i].radius=null;s[i].rows[3].observed=3;}
 assert.equal(corroborateScannerMc(alignMarkedScannerPages(s,page),page).status,'corroborated');
 for(let i=0;i<3;i++){s[i].rows[3].points.forEach((p,j)=>p.radius=j===0?null:3);s[i].rows[3].observed=3;}
 assert.equal(corroborateScannerMc(alignMarkedScannerPages(s,page),page).status,'unresolved');
});
test('partial numerical overlap cannot silently discard a row',()=>{
 const s=[sample(1),sample(2),sample(3)];
 const r=corroborateScannerMc(alignMarkedScannerPages(s,page),page,[{bounds:{x:60,y:30,width:20,height:25}}]);
 assert.equal(r.status,'unresolved');
});
