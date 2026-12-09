import {discoverR8} from '../r8/discovery.js';
import {createBrowserEngine} from './engine.js';
import {createEnrollment,prepareScannerBlank,readCandidate,storageKey} from './adapter.js';
import {blankReference} from '../cpas-recognition/reference-store.js';
let enrollment=null;
const engines=new Map();
function engine(orientation='portrait'){
 if(!engines.has(orientation)){
  engines.set(orientation,createBrowserEngine({orientation}).catch(error=>{
   engines.delete(orientation);
   throw error;
  }));
 }
 return engines.get(orientation);
}
let queue=Promise.resolve();
async function dispatch(m){
 const {id,type}=m??{};
 try{
  if(type==='clear'){enrollment=null;self.postMessage({id,ok:true});return;}
  const e=await engine((m.profile?.page??m.page)?.orientation);let result;
  if(type==='enroll-profile')result=createEnrollment(e,m.profile,m.reference);
  else if(type==='read-profile')result=readCandidate(e,m.profile,m.envelope,m.image,m.options);
  else if(type==='prepare-scanner-blank')result=prepareScannerBlank(e,m.profile,await blankReference(storageKey(m.profile),'get'),m.image,m.corners);
  else if(type==='read-profile-local')result=readCandidate(e,m.profile,await blankReference(storageKey(m.profile),'get'),m.image,m.options);
  else if(type==='discover')result=await e.discoverPage(m.image,m.corners,m.options);
  else if(type==='discover-r8')result=await discoverR8({...m,engine:e});
  else if(type==='enroll'){enrollment=null;enrollment=e.enroll(m.reference);result={status:'enrolled'};}
  else if(type==='recognize'){if(!enrollment)throw Error('Confirm and enroll a blank first');result=e.recognize(enrollment,m.image,m.options);}
  else throw Error('Unknown CP29 operation');
  self.postMessage({id,ok:true,result});
 }catch(error){self.postMessage({id,ok:false,error:String(error?.message??error)});}
}
self.addEventListener('message',({data})=>{queue=queue.then(()=>dispatch(data));});
