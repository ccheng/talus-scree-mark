// Produce a separate CP29 PWA without altering the normal application or its data.
import assert from 'node:assert/strict';
import {cp,mkdir,mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(new URL('..',import.meta.url).pathname);
assert(process.argv[2],'Usage: node scripts/build-r8-preview.mjs /absolute/new-output-directory');
const output=resolve(process.argv[2]);
const ux=process.argv.includes('--ux-e1');
assert(!ux||process.argv.includes('--ita'),'UX-E1 uses the qualified ITA configuration');
const mirage=process.argv.includes('--mirage'),ita=process.argv.includes('--ita'),tiny=process.argv.includes('--tiny')||ita;assert(!(tiny&&mirage),'Select one preview OCR backend');const suffix=ux?'ux-e1-engine':ita?'ita-preview':tiny?'tiny-ocr-preview':mirage?'mirage-preview':'r8-preview';
assert(!output.startsWith(join(root,'app'))&&output!==root,'Preview must not overwrite the source app');
const stage=await mkdtemp(join(tmpdir(),'r8-preview-'));
const app=join(stage,'app');
async function replace(path,old,next){
 const f=join(app,path),s=await readFile(f,'utf8');
 assert(s.includes(old)&&s.indexOf(old)===s.lastIndexOf(old),'Unexpected preview input: '+path);
 await writeFile(f,s.replace(old,next));
}
try{
 await cp(join(root,'app'),app,{recursive:true});
 if(mirage){
  await mkdir(join(app,'assets/mirage'),{recursive:true});
  for(const f of ['cactus.js','cactus.wasm','mirage.cact','LICENSE','provenance.json','MODEL-CARD.md'])await cp(join(root,'mirage-r1-runtime',f),join(app,'assets/mirage',f));
  await replace('src/profile-editor.js','const mirageMode=()=>false; // Enabled only in the dedicated Mirage preview','const mirageMode=()=>true; // Dedicated Mirage preview');
 }
 if(tiny){
  await mkdir(join(app,'assets/tiny-ocr'),{recursive:true});
  for(const f of await readdir(join(root,'mirage-r1-runtime')))if(/^(?:det-|rec-)(?:inference\.(?:onnx|yml)|README\.md)$|^dict\.json$|^provenance\.json$|^ort.*\.(?:mjs|wasm)$|^ORT-(?:LICENSE|NOTICES|PROVENANCE\.json)$/.test(f))await cp(join(root,'mirage-r1-runtime',f),join(app,'assets/tiny-ocr',f));
  await replace('src/profile-editor.js','const mirageMode=()=>false; // Enabled only in the dedicated Mirage preview','const mirageMode=()=>true; // Dedicated Tiny OCR preview');
  if(ita){await replace('src/profile-editor.js','const itaMode=()=>false;','const itaMode=()=>true;');await replace('src/cp29/adapter.js','const smallMcMode=()=>false;','const smallMcMode=()=>true;');}
  await replace('src/ocr/adapter.js',"export const authoringBackend='mirage';","export const authoringBackend='tiny';");
 }
 await mkdir(join(stage,'scripts'));
 await cp(join(root,'scripts/build-release.mjs'),join(stage,'scripts/build-release.mjs'));
 await writeFile(join(stage,'package.json'),'{"type":"module"}\n');
 const stores=[
  ['src/profile-store.js','talus-scree-mark-profiles'],
  ['src/grading-store.js','talus-scree-mark-classroom'],
  ['src/cpas-recognition/reference-store.js','talus-scree-mark-cpas-blank-v1']
 ];
 for(const [file,name] of stores)await replace(file,"'"+name+"'","'"+name+"-"+suffix+"'");
 // Refuse to ship if an additional direct IndexedDB opening has appeared.
 const all=await readdir(join(app,'src'),{recursive:true});
 for(const path of all.filter(p=>p.endsWith('.js'))){
   const s=await readFile(join(app,'src',path),'utf8');
   if(/\bindexedDB\s*\.\s*open\s*\(/.test(s))assert(stores.some(([file])=>file==='src/'+path),'Unreviewed database: '+path);
 }
 await replace('src/cp29/adapter.js',"export const candidateMode=()=>new URLSearchParams(globalThis.location?.search??'').get('cp29')==='preview';","export const candidateMode=()=>true; // Dedicated CP29 development preview");
 await replace('src/profile-editor.js',"const r8Mode=()=>candidateMode()&&new URLSearchParams(globalThis.location?.search??'').get('r8')==='preview';","const r8Mode=()=>true; // Dedicated R8 development preview");
 await replace('src/classroom.js',"export const classroomEnabled = new URLSearchParams(location.search).get('classroom') === '1';","export const classroomEnabled = new URLSearchParams(location.search).get('classroom') !== '0';");
 await replace('index.html','<title>Talus Scree Mark</title>',ita?'<title>Talus Scree Mark — ITA Preview</title>':tiny?'<title>Talus Scree Mark — Tiny OCR Preview</title>':mirage?'<title>Talus Scree Mark — Mirage Preview</title>':'<title>Talus Scree Mark — R8 Preview</title>');
 await replace('index.html','</header>',ita?'<p role="note"><strong>ITA experimental preview — mock sheets only.</strong> Local automatic label checks; separate storage; physical qualification outstanding.</p>\n    </header>':tiny?'<p role="note"><strong>Tiny OCR experimental preview — mock sheets only.</strong> Optional on-device OCR assistance during blank authoring. Separate local storage. Physical qualification outstanding.</p>\n    </header>':mirage?'<p role="note"><strong>Mirage experimental preview — mock sheets only.</strong> Optional on-device text assistance during blank authoring. Separate local storage. Physical qualification outstanding.</p>\n    </header>':'<p role="note"><strong>R8 experimental preview — mock sheets only.</strong> Separate R8 local storage; measured structural alternatives and explicit teacher review; independent physical qualification outstanding. Letter portrait, multi-row MC and complete Alberta-style NR writing geometry only.</p>\n    </header>');
 await replace('index.html','href="?cpas=preview"','href="?classroom=0&cp29=preview"');
 if(ux){
  await replace('index.html','<body>','<body class="ux-e1">');
  await replace('src/profile-editor.js',"new URLSearchParams(location.search).get('ux')==='e1'","true /* Dedicated UX-E1 preview */");
  await replace('index.html','Talus Scree Mark — ITA Preview','Talus Scree Mark — UX-E1 Engine Preview');
  await replace('index.html','ITA experimental preview — mock sheets only.','UX-E1 engine preview — mock sheets only.');
 }
 const mf=join(app,'manifest.webmanifest'),m=JSON.parse(await readFile(mf,'utf8'));
 Object.assign(m,{id:'./',name:ux?'Talus Scree Mark UX-E1 Engine Preview':ita?'Talus Scree Mark ITA Preview':tiny?'Talus Scree Mark Tiny OCR Preview':mirage?'Talus Scree Mark Mirage Preview':'Talus Scree Mark R8 Preview',short_name:ux?'Talus Scree Mark UX-E1 Engine Preview':ita?'ITA Preview':tiny?'Tiny OCR Preview':mirage?'Mirage Preview':'R8 Preview',start_url:'./?classroom=1&cp29=preview',scope:'./'});
 await writeFile(mf,JSON.stringify(m,null,2)+'\n');
 execFileSync(process.execPath,[join(stage,'scripts/build-release.mjs')],{stdio:'inherit'});
 execFileSync(process.execPath,[join(stage,'scripts/build-release.mjs'),'--check'],{stdio:'inherit'});
 // Never overwrite an existing directory (including a deployment checkout).
 await mkdir(output);
 await cp(app,output,{recursive:true});
 console.log('R8_PREVIEW_BUILT '+output);
}finally{await rm(stage,{recursive:true,force:true});}
