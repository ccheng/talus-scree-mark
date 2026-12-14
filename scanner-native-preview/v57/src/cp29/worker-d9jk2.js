import {discoverR8} from '../r8/discovery.js';
import {createBrowserEngine} from './engine.js';
import {nativePdfPage,scannerEngineKey} from '../scanner-page.js';
import {createEnrollment,prepareScannerBlank,readCandidate,storageKey,scannerRecognitionRevision} from './adapter-d9jk2.js';
import {proposeScannerKeyCorners,verifyScannerKeyNumbering} from '../scanner-key-layout.js';
import {inspectIndependentScannerKeyMC,inspectIndependentScannerKeyNR} from '../scanner-key-independent.js';
import {blankReference} from '../cpas-recognition/reference-store.js';
import {probeScannerMc} from '../scanner-mc-probe.js';
let enrollment=null;
const engines=new Map();
function engine(orientation='portrait',nativePage=null){
 const page=nativePage?nativePdfPage(nativePage.width,nativePage.height):null;
 const key=page?scannerEngineKey(page):orientation;
 if(!engines.has(key)){
  // Keep at most one native PDF engine in the worker cache. The immutable
  // model assets can be reloaded locally; page-sized rasters must not accumulate.
  if(page)for(const k of engines.keys())if(k.startsWith('pdf:'))engines.delete(k);
  engines.set(key,createBrowserEngine({orientation,page}).catch(error=>{
   engines.delete(key);
   throw error;
  }));
 }
 return engines.get(key);
}
async function readScannerKey(engine, { profile, envelope, image, options }) {
 const first=readCandidate(engine,profile,envelope,image,options);
 const trace={first:{status:first.status,reasons:first.registration?.reasons},global:{status:'not-attempted'}};
 const finish=result=>({...result,keyTrace:trace});
 if(first.status==='read')return finish(first);
 const failure=first.registration?.reasons?.[0];
 if(!['displaced-row','unobserved-geometry','missing-print','printed-content'].includes(failure))return finish(first);
 const corners=proposeScannerKeyCorners({...image,pdfCorners:options.corners},profile,trace.global);
 if(!corners)return finish(first);
 const recovered=readCandidate(engine,profile,envelope,image,{...options,corners,scannerKeyPaperCorners:options.corners});
 trace.recovered={status:recovered.status,reasons:recovered.registration?.reasons};
 if(recovered.status!=='read')return finish(recovered);
 trace.numbering=await verifyScannerKeyNumbering(image,profile,corners);
 if(trace.numbering)return finish(recovered);
 return finish({...first,registration:{...first.registration,reasons:['scanner-key-numbering']}});
}

let queue=Promise.resolve();
async function dispatch(m){
 const {id,type}=m??{};
 try{
  if(type==='clear'){enrollment=null;self.postMessage({revision:scannerRecognitionRevision,id,ok:true});return;}
  if(type==='probe-scanner-mc'){
   const result=await probeScannerMc(m.image,m.corners,m.variant);
   self.postMessage({revision:scannerRecognitionRevision,id,ok:true,result});return;
  }
  if(type==='inspect-scanner-key-geometry'){
   let nativeNr=null,nr={status:'not-required',blocks:[]};
   if(m.profile.components.some(b=>b.kind==='nr')){
    if(!m.image.pdfPage)nr={status:'unresolved',reason:'key-native-page-missing'};
    else {
     const e=await engine(m.image.pdfPage.orientation,m.image.pdfPage);
     const discovered=await e.discoverPage(m.image,m.corners);
     nr=inspectIndependentScannerKeyNR(discovered.nr,m.profile,m.image.pdfPage,m.tokens??[]);
     if(m.regionalKey&&nr.status==='unresolved'&&discovered.nr?.status==='ok'&&!discovered.nr.incomplete)
       nativeNr=discovered.nr;
    }
   }
   const mc=await inspectIndependentScannerKeyMC(m.image,m.profile,m.corners,nr,m.readers??[]);
   self.postMessage({revision:scannerRecognitionRevision,id,ok:true,result:{status:'review',authorization:'geometry-proposal-only',mc,nr,nativeNr}});return;
  }
  const e=await engine((m.profile?.page??m.page)?.orientation,m.nativePage??null);let result;
  if(type==='read-key-handwriting')result=e.readKeyHandwriting(m.crops);
  else if(type==='enroll-profile')result=createEnrollment(e,m.profile,m.reference);
  else if(type==='enroll-scanner-profile')result=createEnrollment(e,m.profile,m.reference,{allowMissingWritingBoxes:true,nativeScanner:Boolean(m.nativePage)});
  else if(type==='read-scanner-key')result=await readScannerKey(e,m);
  else if(type==='read-profile')result=readCandidate(e,m.profile,m.envelope,m.image,m.options);
  else if(type==='prepare-scanner-blank')result=prepareScannerBlank(e,m.profile,await blankReference(storageKey(m.profile),'get'),m.image,m.corners);
  else if(type==='read-profile-local')result=readCandidate(e,m.profile,await blankReference(storageKey(m.profile),'get'),m.image,m.options);
  else if(type==='discover')result=await e.discoverPage(m.image,m.corners,m.options);
  else if(type==='discover-r8')result=await discoverR8({...m,engine:e});
  else if(type==='enroll'){enrollment=null;enrollment=e.enroll(m.reference);result={status:'enrolled'};}
  else if(type==='recognize'){if(!enrollment)throw Error('Confirm and enroll a blank first');result=e.recognize(enrollment,m.image,m.options);}
  else throw Error('Unknown CP29 operation');
  self.postMessage({revision:scannerRecognitionRevision,id,ok:true,result});
 }catch(error){self.postMessage({revision:scannerRecognitionRevision,id,ok:false,error:String(error?.message??error)});}
}
self.addEventListener('message',({data})=>{queue=queue.then(()=>dispatch(data));});
