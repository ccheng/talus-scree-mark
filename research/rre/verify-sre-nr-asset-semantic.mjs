// RRE-23b/g: actual bundled HOG/CNN, synthetic raster evidence, review-only.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {instrumentClassifier,instrumentStructure} from './sre-nr-semantic-structural-fusion.mjs';
import {instrumentSemanticGeometry,instrumentSemanticLattice} from './sre-nr-semantic-evidence.mjs';
const root=resolve(process.argv[2]??'.'),output=resolve(process.argv[3]??'rre-asset-semantic.json');
const hashes={'psa-mc/glyph-bank.f32':'7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b','psa-mc/glyph-bank.json':'82d02d2b2a97ad67d2d66e9b085a878ed7829396040606229f514177e5cd0ba4','cpas/adapted.f32':'cd0bb644a9d9a311d927f4e454eb1b1e4302978f64c95e3c9280858081d6563a'};
const blobHashes={'psa-nr/semantic-lattice.js':'704fa5d108161b7d01f4dd2aeb660a16c34117f3','psa-nr/semantic-corrective.js':'14d60b3dde25cbf5268e3b026ed735d9859db090','psa-nr/semantic-structure.js':'379459c75b6cffad193c709c373639ced72d8efb','psa-nr/hog.js':'74ace0a46e9c7152007c2bcc69a2f8b64503c360','cpas-recognition/digit-cnn.js':'bbbd5282bb6d732813c54a620a85c7e8607d15d0'};
function source(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blobHashes[p],p);return b.toString('utf8');}
function asset(p){const b=readFileSync(resolve(root,'app/assets',p));assert.equal(createHash('sha256').update(b).digest('hex'),hashes[p],p);return b;}
function floats(b){assert.equal(b.length%4,0);const a=Float32Array.from({length:b.length/4},(_,i)=>b.readFloatLE(i*4));assert.ok(a.every(Number.isFinite));return a;}
const bank=floats(asset('psa-mc/glyph-bank.f32')),meta=JSON.parse(asset('psa-mc/glyph-bank.json').toString('utf8')),weights=floats(asset('cpas/adapted.f32'));
assert.equal(meta.dimension,324);assert.equal(meta.labels.length,540);assert.equal(bank.length,540*324);assert.equal(weights.length,9098);
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
const load=(s,n)=>Function(strip(s)+'\nreturn {'+n+'};')();
const lattice=source('psa-nr/semantic-lattice.js'),corrective=source('psa-nr/semantic-corrective.js'),structure=source('psa-nr/semantic-structure.js');
const L=load(lattice,'createClassifier,locateDigits,reconstructWithConsensus'),S=load(instrumentSemanticLattice(instrumentClassifier(lattice)),'createClassifier,reconstruct'),C=Function('normalizeGlyph',strip(corrective)+'\nreturn {auditSites,auditGeometry,extractInterior};')(load(lattice,'normalizeGlyph').normalizeGlyph),D=load(instrumentSemanticGeometry(corrective),'auditGeometry');
const {hog324}=load(source('psa-nr/hog.js'),'hog324'),{infer}=load(source('cpas-recognition/digit-cnn.js'),'infer'),config={hog324,infer,bank,weights,labels:meta.labels};
const {makeFixture,fonts}=await import(pathToFileURL(resolve(root,'tests/fixtures/cr2-semantic-fixtures.mjs')).href);
const same=(a,b)=>assert.deepEqual(a,b),rows=[],vectors=[];
for(let fi=0;fi<fonts.length;fi++)for(const mode of ['clean','shadow','filled','swapped','occluded']){
 const fixture=makeFixture(fonts[fi],{mode,scale:3,shift:1.2,local:.5}),b=fixture.components[0],slots=b.items[0].slots,ox=Math.floor((b.bounds.x-8)*3),oy=Math.floor((b.bounds.y-8)*3),w=Math.ceil((b.bounds.width+16)*3),h=Math.ceil((b.bounds.height+16)*3),im=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)im[y*w+x]=fixture.gray.values[(oy+y)*fixture.gray.width+ox+x];
 const trace=[],original=L.createClassifier(config),shadow=S.createClassifier({...config,trace:t=>trace.push(t)});
 let calls=0;const classify=(...args)=>{const a=original(...args),z=shadow(...args);same(a,z);calls++;return z;};
 const start=performance.now(),glyphs=L.locateDigits(im,w,h,classify),directCalls=calls,grid=L.reconstructWithConsensus(glyphs,w,h);
 const latticeTrace=[],strict=S.reconstruct(glyphs,w,h,{trace:t=>latticeTrace.push(t)});if(grid.consensus!==true&&strict.reason!=='insufficient-consistent-sequences')same(strict,grid);
 // Separate known-reference geometry control: not a free-discovery result.
 const centers=Array.from({length:40},(_,i)=>{const c=slots[i%4].choices.find(v=>v.symbol===String(Math.floor(i/4)));return [(c.x+1.7)*3-ox,(c.y+.48)*3-oy];});
 const nominal={status:'provisional',centers,pitch:[51,51]},interior=[];
 for(let i=0;i<40;i++){const c=slots[i%4].choices.find(v=>v.symbol===String(Math.floor(i/4))),xy=centers[i],r=c.radius*3,v=C.extractInterior(im,w,h,[...xy,r,r],classify);if(v)interior.push([...v.glyph,'ring-interior',r,r]);}
 const audit=C.auditSites(nominal,[...glyphs,...interior]),geometryTrace=[],originalGeometry=C.auditGeometry(nominal,audit),geometry=D.auditGeometry(nominal,audit,t=>geometryTrace.push(t));same(originalGeometry,geometry);
 for(const t of trace){assert.equal(t.hog.length,324);assert.equal(t.distances.length,10);assert.equal(t.logits.length,10);assert.ok(t.hog.every(Number.isFinite)&&t.distances.every(Number.isFinite)&&t.logits.every(Number.isFinite));}
 // Preserve genuine model vectors for later fusion and label only controlled fixture identity.
 vectors.push({font:fi,mode,trace,glyphs,interior,audit,geometryTrace});
 const row={font:fi,mode,calls,directCalls,glyphs:glyphs.length,interior:interior.length,latticeStatus:grid.status,latticeReason:grid.reason??null,latticeMatches:grid.matched??null,latticeCandidates:latticeTrace.filter(t=>t.kind==='candidate').length,contradictions:audit.contradictions.length,uncertain:audit.uncertain.length,geometry:geometry.status,cv:geometryTrace.map(t=>({witnesses:t.witnesses,affine:t.affine&&{rms:t.affine.rms,max:t.affine.max},quadratic:t.quadratic&&{rms:t.quadratic.rms,max:t.quadratic.max}})),ms:Math.round(performance.now()-start)};
 rows.push(row);console.log('ASSET_CONTROL '+JSON.stringify(row));
}
assert.ok(rows.reduce((s,r)=>s+r.calls,0)>0,'no actual classifier observations');
assert.ok(rows.some(r=>r.directCalls>0),'no actual component classification');
const report={assetHashes:hashes,sourceHashes:blobHashes,fixture:'existing authored synthetic CR2 bitmap forms; known reference interior probes separated from free discovery',rows,counts:{cases:rows.length,classifierParity:rows.reduce((s,r)=>s+r.calls,0),directCalls:rows.reduce((s,r)=>s+r.directCalls,0)}};
writeFileSync(output,JSON.stringify(report,null,2)+'\n');writeFileSync(output.replace(/\.json$/,'-vectors.json'),JSON.stringify(vectors)+'\n');
console.log('ASSET_SUMMARY '+JSON.stringify(report.counts));
