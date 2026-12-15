import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleSites,maskSites,auditPdf,jpegZip} from '../alberta-scanner-test/src/scanner-pixel-export.js';
import {guideStudents} from '../alberta-scanner-test/src/scanner-key-first.js';
import {createScannerDiagnostics} from '../alberta-scanner-test/src/scanner-diagnostics-d9jk2.js';
globalThis.self=globalThis;
const {recenterRing}=await import('../alberta-scanner-test/src/scanner-key-inspection.js');
const {outerInk}=await import('../alberta-scanner-test/src/scanner-shadow-v55.js');
const {rowSites}=await import('../alberta-scanner-test/src/scanner-pixel-view.js');
const width=400,height=500;
const raster={width,height,pixels:new Uint8ClampedArray(width*height*4).fill(11)};
const choice=(x,y)=>({evidence:{source:{x,y},sourceRadius:5}});
test('MC and NR use source coordinates, masking all other source pixels',()=>{
 const sites=sampleSites([{kind:'mc',choices:[choice(50,40)]},{kind:'nr',slots:[{choices:[choice(200,200)]}]}]);
 const {data,counts}=maskSites(raster,sites);
 assert.deepEqual(counts,{mc:1,nr:1,projected:0,invalid:0});
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const inside=sites.some(p=>Math.hypot(x+.5-p.x,y+.5-p.y)<=6);
  assert.equal(data[4*(y*width+x)],inside?11:255);
 }
});
test('empty, malformed or oversized detections never expose the whole page',()=>{
 const bad=[{x:0,y:1,radius:800,kind:'mc'},{x:NaN,y:1,radius:8,kind:'nr'}];
 for(const sites of [[],bad])assert.ok(maskSites(raster,sites).data.every(v=>v===255));
});
test('page points to pixels, excluding unobserved sites',()=>{
 const image={pdfPage:{width:100,height:200},pdfCorners:[{x:0,y:0},{x:300,y:0},{x:300,y:600},{x:0,y:600}]};
 const out=rowSites(image,[{points:[{x:10,y:30,radius:3},{x:20,y:30,radius:null}]}]);
 assert.equal(out.length,1);assert.ok(Math.abs(out[0].x-30)<.01&&Math.abs(out[0].y-90)<.01);
});
test('PDF byte offsets include every JPEG in order',async()=>{
 const pages=['Key','Student 1','Student 2'].map(label=>({width,height,label,jpeg:new Blob([Uint8Array.of(255,216,255,217)])}));
 const s=Buffer.from(await auditPdf(pages).arrayBuffer()).toString('latin1');
 assert.ok(s.includes('/Count 3'));assert.ok(s.indexOf('(Key)')<s.indexOf('(Student 1)'));
 const table=s.slice(Number(s.split('startxref\n')[1].split('\n')[0])).split('\n');
 assert.equal(table[0],'xref');
 for(let i=1;i<=12;i++)assert.ok(s.slice(Number(table[i+2].slice(0,10))).startsWith(i+' 0 obj'));
});
test('JPEG archive checksums, order and cancellation',async()=>{
 const pages=[{jpeg:new Blob(['123456789'])},{jpeg:new Blob(['second'])}];
 const job=new AbortController();
 const bytes=Buffer.from(await (await jpegZip(pages,job.signal)).arrayBuffer());
 assert.equal(bytes.readUInt32LE(14),0xcbf43926);
 assert.equal(bytes.indexOf('0000-key.jpg'),30);
 assert.ok(bytes.indexOf('student-0001.jpg')>30);
 assert.equal(bytes.readUInt16LE(bytes.length-12),2);
 job.abort();await assert.rejects(jpegZip(pages,job.signal),{name:'AbortError'});
});
const page={width:612,height:792};
const rows=Array.from({length:8},(_,i)=>({number:i+1,header:true,observed:4,
 points:Array.from({length:4},(_,j)=>({x:40+16*j,y:70+i*16,radius:3}))}));
const grids=[{bounds:{x:310,y:40,width:72,height:130}}];
const overlap={...rows[0],number:23,header:false,points:rows[0].points.map(p=>({...p,x:p.x+240}))};
const samples=[1,2,3].map(index=>({index,rows:[...rows,overlap]}));
test('key anchors recover student-supported rows despite headerless NR crossings',()=>{
 const key=rows.map(r=>({...r,points:r.points.map(p=>({...p,x:p.x+3}))}));
 const trial=guideStudents(key,samples,page,grids);
 assert.equal(trial.reason,'verified');assert.equal(trial.result.blocks[0].items[0].choices[0].x,40);
});
test('competing key, extra student row, sparse support and missing row block recovery',()=>{
 for(const [key,stack] of [[[...rows,{...rows[1],number:1}],samples],[rows,samples.map(s=>({...s,rows:[...rows,{...overlap,header:true}]}))],[rows,samples.slice(0,1)],[rows,samples.map(s=>({...s,rows:rows.slice(0,-1)}))]])
  assert.equal(guideStudents(key,stack,page,grids).result,undefined);
});
test('local ring search rejects blank paper and recovers shifted print',()=>{
 const tile={x:0,y:0,width:100,height:100,data:new Uint8ClampedArray(40000).fill(255)};
 const p={x:12,y:12,radius:3.5};
 assert.equal(recenterRing(tile,p),null);
 for(let y=0;y<100;y++)for(let x=0;x<100;x++)if(Math.abs(Math.hypot(x+.5-52,y+.5-48)-14)<1.35)tile.data.fill(0,(100*y+x)*4,(100*y+x)*4+3);
 const q=recenterRing(tile,p);assert.ok(q&&Math.hypot(q.x-13,q.y-12)<.55);
});
test('annulus distinguishes dark core alone from broad fill',()=>{
 const values=new Uint8Array(10000).fill(255);
 const e={source:{x:50,y:50},sourceRadius:12};
 for(const radius of [4,10]){
  for(let i=0;i<values.length;i++)if(Math.hypot(i%100-50,Math.floor(i/100)-50)<radius)values[i]=0;
  assert.equal(outerInk({width:100,height:100,values},e),radius===4?0:1);
 }
});
test('diagnostics exclude arbitrary text and site coordinates',()=>{
 const d=createScannerDiagnostics('12345678');
 d.v59({guide:'private',sites:[choice(50,30)],keyRows:12});d.v58({excludedReason:'duplicate-spatial-row'});
 const r=JSON.parse(d.json());assert.deepEqual(r.v59,{guide:'other',keyRows:12});
 assert.equal(r.v58.excludedReason,'duplicate-spatial-row');
});
