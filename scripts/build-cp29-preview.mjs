// Produce a separate CP29 PWA without altering the normal application or its data.
import assert from 'node:assert/strict';
import {cp,mkdir,mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(new URL('..',import.meta.url).pathname);
assert(process.argv[2],'Usage: node scripts/build-r123-preview.mjs /absolute/new-output-directory');
const output=resolve(process.argv[2]);
assert(!output.startsWith(join(root,'app'))&&output!==root,'Preview must not overwrite the source app');
const stage=await mkdtemp(join(tmpdir(),'cp29-preview-'));
const app=join(stage,'app');
async function replace(path,old,next){
 const f=join(app,path),s=await readFile(f,'utf8');
 assert(s.includes(old)&&s.indexOf(old)===s.lastIndexOf(old),'Unexpected preview input: '+path);
 await writeFile(f,s.replace(old,next));
}
try{
 await cp(join(root,'app'),app,{recursive:true});
 await mkdir(join(stage,'scripts'));
 await cp(join(root,'scripts/build-release.mjs'),join(stage,'scripts/build-release.mjs'));
 await writeFile(join(stage,'package.json'),'{"type":"module"}\n');
 const stores=[
  ['src/profile-store.js','talus-scree-mark-profiles'],
  ['src/grading-store.js','talus-scree-mark-classroom'],
  ['src/cpas-recognition/reference-store.js','talus-scree-mark-cpas-blank-v1']
 ];
 for(const [file,name] of stores)await replace(file,"'"+name+"'","'"+name+"-r123-preview'");
 // Refuse to ship if an additional direct IndexedDB opening has appeared.
 const all=await readdir(join(app,'src'),{recursive:true});
 for(const path of all.filter(p=>p.endsWith('.js'))){
   const s=await readFile(join(app,'src',path),'utf8');
   if(/\bindexedDB\s*\.\s*open\s*\(/.test(s))assert(stores.some(([file])=>file==='src/'+path),'Unreviewed database: '+path);
 }
 await replace('src/cp29/adapter.js',"export const candidateMode=()=>new URLSearchParams(globalThis.location?.search??'').get('cp29')==='preview';","export const candidateMode=()=>true; // Dedicated CP29 development preview");
 await replace('src/classroom.js',"export const classroomEnabled = new URLSearchParams(location.search).get('classroom') === '1';","export const classroomEnabled = new URLSearchParams(location.search).get('classroom') !== '0';");
 await replace('index.html','<title>Talus Scree Mark</title>','<title>Talus Scree Mark — R1–R3 Preview</title>');
 await replace('index.html','</header>','<p role="note"><strong>R1–R3 experimental preview — mock sheets only.</strong> Separate R1–R3 local storage; targeted digit-1 and writing-frame recovery; independent physical qualification outstanding. Letter portrait, multi-row MC and complete Alberta-style NR writing geometry only.</p>\n    </header>');
 await replace('index.html','href="?cpas=preview"','href="?classroom=0&cp29=preview"');
 const mf=join(app,'manifest.webmanifest'),m=JSON.parse(await readFile(mf,'utf8'));
 Object.assign(m,{id:'./',name:'Talus Scree Mark R1–R3 Preview',short_name:'R1–R3 Preview',start_url:'./?classroom=1&cp29=preview',scope:'./'});
 await writeFile(mf,JSON.stringify(m,null,2)+'\n');
 execFileSync(process.execPath,[join(stage,'scripts/build-release.mjs')],{stdio:'inherit'});
 execFileSync(process.execPath,[join(stage,'scripts/build-release.mjs'),'--check'],{stdio:'inherit'});
 // Never overwrite an existing directory (including a deployment checkout).
 await mkdir(output);
 await cp(app,output,{recursive:true});
 console.log('CP29_PREVIEW_BUILT '+output);
}finally{await rm(stage,{recursive:true,force:true});}
