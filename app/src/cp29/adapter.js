// CP29 application boundary. Never silently fall back to Established.
import {createMarkerlessProfile} from '../profile-authoring.js';
import {invertProjective} from '../projective.js';
const version='cp29-reference-1';
export const candidateMode=()=>new URLSearchParams(globalThis.location?.search??'').get('cp29')==='preview';
export const binding=p=>JSON.stringify([p.id,p.revision,p.page,p.components,p.writingBoxes??null]);
export const storageKey=p=>'cp29:'+binding(p);
export function prepareComponents(profile){
 const p=createMarkerlessProfile(profile);
 if(p.page.width!==612||p.page.height!==792||p.page.orientation!=='portrait')throw Error('CP29 currently supports Letter portrait templates only.');
 return p.components.flatMap(b=>{
  if(b.kind==='mc'){
   if(b.items.length<2)throw Error('CP29 needs multiple MC rows per block. Combine the rows or use Established.');
   return [b];
  }
  return b.items.map(i=>{
   if(i.slots.some(s=>!Array.from('0123456789').every(d=>s.choices.some(c=>c.symbol===d))||s.choices.some(c=>!/^([0-9]|\.)$/.test(c.symbol))))throw Error('CP29 supports Alberta-style four-position NR grids only.');
   const boxes=i.slots.map(s=>p.writingBoxes?.[s.id]);
   if(boxes.some(b=>!b))throw Error('CP29 needs all four writing-box locations for '+i.id+'. Use a clearer blank or correct the template.');
   const writingBoxes=boxes.map(q=>({x:q.x-.35,y:q.y-.35,width:q.width+.7,height:q.height+.7}));
   return {...b,id:b.id+'::'+i.id,bounds:i.bounds,items:[i],writingBoxes};
  });
 });
}
export function createEnrollment(engine,profile,reference){
 const components=prepareComponents(profile);
 const model=engine.enroll({reference:reference.image,corners:reference.corners,referenceMatrix:reference.matrix,components});
 if(model.tiles.length<6||new Set(model.tiles.map(t=>t.band)).size<2)throw Error('CP29 needs more distinct printed content outside the response bubbles.');
 const check=engine.recognize(model,reference.image,{corners:reference.corners,handwriting:false});
 if(check.status!=='research-read')throw Error('CP29 blank validation failed: '+check.reason+'. Check the template and its corners.');
 return {version,binding:binding(profile),model};
}
function failure(image,p,reason){
 return {captureId:image.id,profile:{id:p.id,revision:p.revision},algorithmVersion:'cp29-reference-1',thresholdVersion:'cp28-fixed-0.95',registrationThresholdVersion:'cp28-geometry',status:'retake',registration:{status:'retake',strategy:'cp29',reasons:[reason],canSetCorners:!['batch-not-confirmed','cp29-reference-required','cp29-mapping-error'].includes(reason)},items:[]};
}
export function readCandidate(engine,profile,envelope,image,options={}){
 if(options.batch?.profileId!==profile.id||options.batch?.revision!==profile.revision)return failure(image,profile,'batch-not-confirmed');
 if(envelope?.version!==version||envelope.binding!==binding(profile))return failure(image,profile,'cp29-reference-required');
 try{
  const q=engine.recognize(envelope.model,image,{corners:options.corners??null,handwriting:false});
  if(q.status!=='research-read')return failure(image,profile,q.reason??'cp29-engine-error');
  const byId=new Map(q.items.map(i=>[i.id,i]));
  const original=profile.components.flatMap(b=>b.items);
  if(byId.size!==original.length||q.items.length!==original.length||original.some(i=>!byId.has(i.id)))return failure(image,profile,'cp29-mapping-error');
  const items=original.map(i=>{
   const v=byId.get(i.id),review=v.review;
   if(typeof review!=='boolean'||!Number.isFinite(v.p)||v.p<0||v.p>1)throw Error('Invalid response confidence');
   const rawText=review?null:v.answer;
   const fields={id:i.id,kind:i.kind,bounds:i.bounds,rawText,review,confidence:v.p,reasons:review?['cp29-uncertain']:[]};
   const choices=(group,index)=>group.choices.map((c,j)=>{
    const evidence=v.evidence[index][j];if(evidence.symbol!==c.symbol)throw Error('Choice mismatch');
    return {symbol:c.symbol,score:null,evidence:{source:evidence.source,sourceRadius:evidence.sourceRadius}};
   });
   if(i.kind==='mc'){
    if(rawText!==null&&!i.choices.some(c=>c.symbol===rawText))throw Error('Unknown MC answer');
    return {...fields,status:review?'ambiguous':rawText===null?'blank':'single',symbol:rawText,choices:choices(i,0)};
   }
   if(!review&&(typeof rawText!=='string'||rawText.length!==4))throw Error('Invalid NR result');
   const slots=i.slots.map((s,j)=>{
    const symbol=review||rawText[j]===' '?null:rawText[j];if(symbol!==null&&!s.choices.some(c=>c.symbol===symbol))throw Error('Unknown NR symbol');
    return {id:s.id,symbol,status:review?'ambiguous':symbol===null?'blank':'single',review,reasons:fields.reasons,choices:choices(s,j)};
   });
   return {...fields,status:review?'ambiguous':rawText==='    '?'blank':'single',slots};
  });
  return {...failure(image,profile,'unused'),status:'read',items,registration:{status:'registered',strategy:'cp29',reasons:[],pageToSource:q.pageToSource,sourceToPage:invertProjective(q.pageToSource),corners:q.corners,cornerPath:options.corners?'manual-corners':'page-edges'}};
 }catch{return failure(image,profile,'cp29-engine-error');}
}
