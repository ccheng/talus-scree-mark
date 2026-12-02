// Checkpoint 18: reproduce evidence contracts and controlled feature-domain fusion.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {instrumentSemanticGeometry} from './sre-nr-semantic-evidence.mjs';
import {instrumentClassifier,instrumentStructure,classifierContract,structureControls,semanticGeometryCorpus,compareGeometry} from './sre-nr-semantic-structural-fusion.mjs';
import {compareGlobalLocal} from './sre-nr-semantic-global-local.mjs';
const root=resolve(process.argv[2]??'.'),hashes={'psa-nr/semantic-lattice.js':'704fa5d108161b7d01f4dd2aeb660a16c34117f3','psa-nr/semantic-corrective.js':'14d60b3dde25cbf5268e3b026ed735d9859db090','psa-nr/semantic-structure.js':'379459c75b6cffad193c709c373639ced72d8efb'};
function read(p){const b=readFileSync(resolve(root,'app/src',p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hashes[p]);return b.toString('utf8')}
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/\bexport (?=(function|const|class|let|var)\b)/g,'').replace(/^export \{[^}]+\};$/gm,'');
const load=(s,n)=>Function(strip(s)+'\nreturn {'+n+'};')();
const local=n=>readFileSync(new URL(n,import.meta.url),'utf8'),json=n=>JSON.parse(local(n));
function eq(a,b,path='root'){if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),path+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),path);for(const k of Object.keys(a))eq(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);}
const lattice=read('psa-nr/semantic-lattice.js'),structure=read('psa-nr/semantic-structure.js'),corrective=read('psa-nr/semantic-corrective.js');
const orig=load(lattice,'createClassifier'),shadow=load(instrumentClassifier(lattice),'createClassifier'),a=load(structure,'corroborateStructure'),b=load(instrumentStructure(structure),'corroborateStructure'),c=load(corrective,'auditSites,auditGeometry,fit,predict'),d=load(instrumentSemanticGeometry(corrective),'auditGeometry');
const expected=json('sre-nr-semantic-structural-fusion-results.json');
eq(classifierContract(orig.createClassifier,shadow.createClassifier),expected.classifier);
eq(structureControls(a.corroborateStructure,b.corroborateStructure),expected.structural);
const corpus=semanticGeometryCorpus(c.auditSites,c.auditGeometry,d.auditGeometry);
eq(corpus.map(({affine,quadratic,truth,...x})=>x),expected.corpus);eq(compareGeometry(corpus),expected.fusion);
console.log('PASS classifier trace contract, structural raster and global geometry controls');
const source=local('sre-nr-semantic-structural-fusion.mjs'),extended=source.replace('family<40','family<64');assert.notEqual(source,extended);
const extendedCorpus=load(extended,'semanticGeometryCorpus').semanticGeometryCorpus,audits=[];
const rows=extendedCorpus((grid,glyphs)=>{const audit=c.auditSites(grid,glyphs);audits.push(audit);return audit;},c.auditGeometry,d.auditGeometry);
assert.equal(rows.length,64);assert.equal(audits.length,64);
const result=compareGlobalLocal(rows,audits,c.fit,c.predict,compareGeometry(rows.slice(0,40)).fit);
eq(result,json('sre-nr-semantic-global-local-results.json'));
console.log('PASS global-local geometry fusion replay');
