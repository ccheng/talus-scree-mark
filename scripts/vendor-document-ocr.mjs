// Development-time procurement only. No classroom pixels or runtime network.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const tmp=mkdtempSync(resolve(tmpdir(),'talus-ocr-'));
const out=resolve('app/assets/document-ocr');
const specs=[
 {name:'tesseract.js',version:'6.0.1',files:{'dist/tesseract.min.js':'tesseract.min.js','dist/worker.min.js':'worker.min.js','LICENSE.md':'LICENSE-tesseract-js.md'}},
 {name:'tesseract.js-core',version:'6.0.0',files:{'tesseract-core-lstm.wasm.js':'tesseract-core-lstm.wasm.js','LICENSE':'LICENSE-tesseract-core'}},
 {name:'@tesseract.js-data/eng',version:'1.0.0',files:{'4.0.0_best_int/eng.traineddata.gz':'eng.traineddata.gz'}}
];
const sha=b=>createHash('sha256').update(b).digest('hex');
try{
 mkdirSync(out,{recursive:true});
 const assets={},packages=[];
 for(const spec of specs){
  const [info]=JSON.parse(execFileSync('npm',['pack',spec.name+'@'+spec.version,'--ignore-scripts','--json','--registry=https://registry.npmjs.org'],{cwd:tmp,encoding:'utf8',maxBuffer:4000000}));
  if(info.name!==spec.name||info.version!==spec.version||!info.integrity?.startsWith('sha512-'))throw Error('Unexpected package identity');
  const archive=resolve(tmp,info.filename);
  const members=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).split('\n');
  const chosen={...spec.files};
  if(spec.name==='tesseract.js'&&!members.includes('package/LICENSE.md')){
   delete chosen['LICENSE.md'];
   const license=members.find(f=>/^package\/LICEN[CS]E(?:\.\w+)?$/i.test(f));if(!license)throw Error('Missing Tesseract.js license');chosen[license.slice(8)]='LICENSE-tesseract-js.md';
  }
  if(spec.name==='tesseract.js-core'&&!members.includes('package/LICENSE')){
   delete chosen.LICENSE;
   const license=members.find(f=>/^package\/LICEN[CS]E(?:\.\w+)?$/i.test(f));if(!license)throw Error('Missing core license');chosen[license.slice(8)]='LICENSE-tesseract-core';
  }
  for(const [from,to] of Object.entries(chosen)){
   if(!members.includes('package/'+from))throw Error('Missing pinned member '+from);
   const bytes=execFileSync('tar',['-xOzf',archive,'package/'+from],{maxBuffer:16000000});
   writeFileSync(resolve(out,to),bytes);assets[to]={sha256:sha(bytes),bytes:bytes.length};
  }
  packages.push({name:info.name,version:info.version,integrity:info.integrity});
 }
 // Official English data comes from the Tesseract traineddata project.
 // Keep provenance and license references alongside the upstream JS notices.
 const dataLicense='English model: @tesseract.js-data/eng@1.0.0, MIT package metadata; upstream Tesseract training data Apache-2.0 (https://github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE). See upstream notices.\n';
 writeFileSync(resolve(out,'MODEL-NOTICE.txt'),dataLicense);assets['MODEL-NOTICE.txt']={sha256:sha(dataLicense),bytes:Buffer.byteLength(dataLicense)};
 writeFileSync(resolve(out,'provenance.json'),JSON.stringify({schema:1,packages,assets},null,2)+'\n');
 console.log('Vendored OCR assets',JSON.stringify({packages,assets}));
}finally{rmSync(tmp,{recursive:true,force:true});}
