import {keySlots,keyAnswer,mountSlots} from './nr-editor84.js'
import * as mcRules from './mc82.js'
import {digits,tagged} from './nr-order.js'
import {inspector} from '../v73/src/scanner-review-v71.js';
import { normalizeAnswer } from '../v73/src/grading.js';

function element(tag,text){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 return node;
}
function showImage(image,label){
 const box=element('figure'),caption=element('figcaption',label),canvas=element('canvas');
 canvas.width=image.width;canvas.height=image.height;
 canvas.className='recovered-key-canvas';
 canvas.setAttribute('aria-label',label);
 const context=canvas.getContext('2d');
 if(!context)throw Error('Cannot display the local key preview.');
 const pixels=image.pixels instanceof Uint8ClampedArray?new ImageData(image.pixels,image.width,image.height):image.pixels;
 context.putImageData(pixels,0,0);
 box.className='recovered-key-figure';
 box.append(caption,canvas);
 return box;
}
// Evidence-qualified suggestions remain subject to the same final confirmation.
export function attachQualifiedKeySuggestions(items,frozen,template){
 const map=new Map((frozen??[]).map(r=>[r.id,r])),ts=new Map(template.items.map(t=>[t.id,t]));
 return items.map(i=>{
  const r=map.get(i.id),t=ts.get(i.id);
  if(i.kind!=='nr'||i.review!==true||i.status==='multiple'||i.provisionalWrong||i.nrKeyProposal?.primaryMultiple!==false||!t||!r||!['corroborated','rival-arbitrated'].includes(r.reason)||typeof r.rawText!=='string'||r.rawText.length!==4||r.rawText!==i.provisionalText||normalizeAnswer(t,r.rawText).status!=='valid')return i;
  return {...i,keyEvidenceQualified:{rawText:r.rawText,reason:r.reason,unknown:r.unknown}};
 });
}
export function recoveredKeyField(item,observation){
 if(observation?.manualIdentity)return {value:'',label:' — verify question number and enter answer from the key',provisional:false};
 const q=observation?.keyEvidenceQualified;
 if(item.kind==='nr'&&observation?.review===true&&observation.status!=='multiple'&&q&&['corroborated','rival-arbitrated'].includes(q.reason)&&typeof q.rawText==='string'&&q.rawText===observation.provisionalText&&normalizeAnswer(item,q.rawText).status==='valid')return {value:q.rawText.trim(),label:' — corroborated by bubbles and handwriting; confirm'+(q.unknown>0?' ('+q.unknown+' unresolved bubble sites)':''),provisional:true,qualified:true};
 const provisional=item.kind==='nr'&&observation?.review&&observation.status!=='multiple'&&typeof observation.provisionalText==='string'&&/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(observation.provisionalText);
 const value=observation?.status==='single'&&!observation.review?observation.rawText:provisional?observation.provisionalText.trim():'';
 const t=observation?.nrKeyProposal??observation?.nrKeyProposalTrace;
 const label=provisional?' — verify suggested answer'+(t?.controlMultiple?' (possible multiple marks)':t?.controlConflict?' (readers disagree)':t?.unknown?' (unresolved bubbles)':''):observation?.review||!value?' — check answer':observation?.geometryInferred?' — check fitted geometry':'';
 return {value:value??'',label,provisional:!!provisional};
}
export function confirmRecoveredKey({assignedVersion,template,observations,keyImage,studentReference,batchReview,referenceSource='reconstructed'},signal){
 signal.throwIfAborted();
 return new Promise((resolve,reject)=>{
  const dialog=element('dialog'),heading=element('h2','Confirm the recovered answer key');
  dialog.className='recovered-key-dialog';
  dialog.setAttribute('aria-label','Confirm recovered answer key');
  const intro=element('p','The key and student form have different or uncertain alignment. Compare the assessment versions, question numbers, and choice order. Check every answer against the original key. Corroborated answers have supporting bubble and handwriting evidence but still require confirmation. Other suggested answers are not qualified; inspect unresolved bubbles and possible multiple marks. Correct uncertain readings before marking.');
  if(referenceSource==='collective'){
   intro.textContent='Check the complete key against the first aligned student sheet. MC columns run left to right and rows top to bottom within each column. Numerical grids run left to right. Cancel if any row is missing, out of order or belongs to another version. The key uses bubbles. Students can earn credit from a complete, verified handwritten answer. Review unresolved NR items manually.';
  }
  const images=element('details');images.open=true;
  images.append(element('summary','Compare the key and student layout'),showImage(keyImage,'Answer key'),showImage(studentReference,referenceSource==='collective'?'Aligned student sheet':referenceSource==='supplied'?'Student reference (supplied blank, registered)':'Student reference (reconstructed)'));
  const form=element('form'),rows=element('div'),status=element('p');
  status.setAttribute('role','alert');
  const found=new Map(observations.map(i=>[i.id,i])),inputs=new Map();
  const orders=new Set(),settings={}
  if(template.items.some(t=>t.kind==='mc'))rows.append(element('small','For multiple answers enter letters together, e.g. AC. All requires both. Any accepts A, C or AC. Extra choices earn zero.'))
  for(const item of template.items){
   const observation=found.get(item.id),label=element('label'),input=element('input');
   label.className='recovered-key-row';
   input.type='text';input.autocapitalize='characters';input.autocomplete='off';input.spellcheck=false;input.maxLength=item.kind==='mc'?5:4;
   input.className='recovered-key-answer';
   const field=recoveredKeyField(item,observation);
   input.value=field.value;
   const text=element('span',item.id+field.label);
   if(field.provisional)input.setAttribute('aria-label',item.id+(field.qualified?' corroborated answer, confirm against key':' suggested answer, verify against key'));
   label.append(text,input);rows.append(label);inputs.set(item.id,input);
   if(item.kind==='mc'){
    const select=mcRules.selector(item.id)
    input.setAttribute('aria-label',item.id+' key')
    if(observation?.multi)input.value=observation.multi
    settings[item.id]={mcMode:'single',options:item.choices.join('')}
    select.onchange=()=>{settings[item.id].mcMode=select.value;agree.checked=false}
    input.oninput=()=>agree.checked=false
    label.style.flexWrap='wrap'
    label.append(select)
   }
   if(item.kind==='nr'){
    const nrRow=element('div'),editor=element('div'),feedback=element('small')
    nrRow.className='recovered-key-row nrKeyRow84';feedback.setAttribute('role','status')
    nrRow.append(text,editor,feedback);label.replaceWith(nrRow)
    const control=mountSlots(editor,{label:item.id+' key',initial:keySlots(field.value),key:true,
      onEdit:()=>{agree.checked=false;feedback.textContent=''},
      onInvalid:message=>feedback.textContent=message})
    inputs.set(item.id,{get value(){return keyAnswer(control.value)},focus(){control.focus()}})
    if(field.value){
     const use=element('button','Use suggested key '+field.value.trim());use.type='button'
     use.onclick=()=>control.set(keySlots(field.value))
     nrRow.append(use)
    }
    const option=element('label'),toggle=element('input')
    toggle.type='checkbox';toggle.setAttribute('aria-label',item.id+' any order')
    toggle.onchange=()=>{if(toggle.checked)orders.add(item.id);else orders.delete(item.id);agree.checked=false}
    option.append(toggle,element('span',' Any order · same digits, including repeats'))
    rows.append(option)
   }
  }
  const agree=element('input');agree.type='checkbox';
  const agreeLabel=element('label');agreeLabel.className='recovered-key-agree';
  agreeLabel.append(agree,element('span','I verified the assessment version, question identities, choice order, and all answers.'));
  if(referenceSource==='collective')agreeLabel.lastChild.textContent='I verified all answers, question order and the same assessment version throughout this stack.';
  let review;
  if(batchReview){
   const mc=template.items.filter(i=>i.kind==='mc').length;
   heading.textContent=assignedVersion?'Confirm assessment · Version '+assignedVersion:'Confirm assessment';
   intro.textContent=batchReview.total+' pages · '+mc+' MC · '+(template.items.length-mc)+' NR. '+batchReview.failed+' unaligned pages will have no score. Verify the key and question order. Check the printed version label or your stack records. The scanner cannot identify a key from the bubble layout. Separate stacks that need different keys.';
   review=inspector({...batchReview,signal,showImage,element,agree});
   agreeLabel.lastChild.textContent='I checked the answers and confirm that every included sheet uses this key, question order and choice order.';
   form.oninput=e=>{if(e.target!==agree&&e.target.type==='text')agree.checked=false;};
  }
  const confirm=element('button','Confirm key and mark'),cancel=element('button','Cancel');
  confirm.type='submit';cancel.type='button';
  form.append(rows);if(review)form.append(review.box);form.append(agreeLabel,status,confirm,cancel);dialog.append(heading,intro,images,form);
  let settled=false;
  function finish(ok,value){
   if(settled)return;settled=true;signal.removeEventListener('abort',abort);
   if(dialog.open)dialog.close();dialog.remove();
   ok?resolve(value):reject(value);
  }
  const abort=()=>finish(false,new DOMException('Canceled','AbortError'));
  cancel.onclick=abort;
  dialog.addEventListener('cancel',e=>{e.preventDefault();abort();});
  form.onsubmit=e=>{
   e.preventDefault();
   const answers=Object.fromEntries(template.items.map(i=>[i.id,inputs.get(i.id).value.trim().toUpperCase()]));
   const invalid=template.items.filter(i=>i.kind==='mc'?!mcRules.validKey(answers[i.id],settings[i.id].mcMode,i.choices):orders.has(i.id)?!digits(answers[i.id]):normalizeAnswer(i,answers[i.id]).status!=='valid');
   if(invalid.length){status.textContent=(invalid.some(i=>i.kind==='mc')?'Use one available letter for Single or two or more distinct letters for All or Any. ':'')+(invalid.some(i=>orders.has(i.id))?'Any order requires digits only. ':'')+'Check: '+invalid.map(i=>i.id).join(', ');inputs.get(invalid[0].id).focus();return;}
   if(!agree.checked){status.textContent='Confirm that you checked the assessment and every answer.';agree.focus();return;}
   mcRules.attach(tagged(answers,orders),settings);finish(true,review?{answers,settings,anyOrder:[...orders],batchConfirmed:true,inspected:new Set(review.inspected),excluded:new Set(review.excluded)}:answers);
  };
  document.body.append(dialog);signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted){abort();return;}
  try{dialog.showModal();}catch(error){finish(false,error);}
 });
}
