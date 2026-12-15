import fs from 'node:fs';
import {features} from '../../alberta-scanner-test/src/scanner-hog-v65.js';
import {normalizeFrame} from '../../alberta-scanner-test/src/scanner-handwriting-v64.js';
import {createBrowserEngine} from '../../alberta-scanner-test/src/cp29/engine.js';
const [dir,name]=process.argv.slice(2),file=dir+'/'+name;
const bytes=new Uint8Array(fs.readFileSync(file+'.raw')),size=36*52;
const data=new Float32Array(bytes.length/size*340);
const engine=['clean','degraded'].includes(name)?await createBrowserEngine({load:path=>new Uint8Array(fs.readFileSync('../../alberta-scanner-test/assets/'+path))}):null;
const labels=[...'0123456789.','blank','other'],answers=[],batch=[];
for(let i=0;i<bytes.length;i+=size){
 const box={width:36,height:52,pixels:bytes.subarray(i,i+size)};
 const normal=normalizeFrame(box);
 data.set(features(box,normal),i/size*340);
 if(engine){
  batch.push(normal.paper);
  if(batch.length===100||i+size===bytes.length){
   for(const p of engine.readKeyHandwriting(batch).poses)answers.push(labels.indexOf(p?.label));
   batch.length=0;
  }
 }
}
if(engine)fs.writeFileSync(file+'.cnn',Uint8Array.from(answers));
fs.writeFileSync(file+'.x',data);
