import { normalizeAnswer } from './grading.js';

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
export function recoveredKeyField(item,observation){
 const provisional=item.kind==='nr'&&observation?.review&&observation.status!=='multiple'&&typeof observation.provisionalText==='string'&&/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(observation.provisionalText);
 const value=observation?.status==='single'&&!observation.review?observation.rawText:provisional?observation.provisionalText.trim():'';
 const t=observation?.nrKeyProposalTrace;
 const label=provisional?' — verify suggested answer'+(t?.controlMultiple?' (possible multiple marks)':t?.controlConflict?' (readers disagree)':t?.unknown?' (unresolved bubbles)':''):observation?.review||!value?' — check answer':observation?.geometryInferred?' — check fitted geometry':'';
 return {value:value??'',label,provisional:!!provisional};
}
export function confirmRecoveredKey({template,observations,keyImage,studentReference,referenceSource='reconstructed'},signal){
 signal.throwIfAborted();
 return new Promise((resolve,reject)=>{
  const dialog=element('dialog'),heading=element('h2','Confirm the recovered answer key');
  dialog.className='recovered-key-dialog';
  dialog.setAttribute('aria-label','Confirm recovered answer key');
  const intro=element('p','The key and student form have different or uncertain alignment. Compare the assessment versions, question numbers, and choice order. Check every answer against the original key. Suggested answers are not verified; inspect unresolved bubbles and possible multiple marks. Correct uncertain readings before marking.');
  const images=element('details');images.open=true;
  images.append(element('summary','Compare the key and student layout'),showImage(keyImage,'Answer key'),showImage(studentReference,referenceSource==='supplied'?'Student reference (supplied blank, registered)':'Student reference (reconstructed)'));
  const form=element('form'),rows=element('div'),status=element('p');
  status.setAttribute('role','alert');
  const found=new Map(observations.map(i=>[i.id,i])),inputs=new Map();
  for(const item of template.items){
   const observation=found.get(item.id),label=element('label'),input=element('input');
   label.className='recovered-key-row';
   input.type='text';input.autocapitalize='characters';input.autocomplete='off';input.spellcheck=false;input.maxLength=item.kind==='mc'?5:4;
   input.className='recovered-key-answer';
   const field=recoveredKeyField(item,observation);
   input.value=field.value;
   const text=element('span',item.id+field.label);
   if(field.provisional)input.setAttribute('aria-label',item.id+' suggested answer, verify against key');
   label.append(text,input);rows.append(label);inputs.set(item.id,input);
  }
  const agree=element('input');agree.type='checkbox';
  const agreeLabel=element('label');agreeLabel.className='recovered-key-agree';
  agreeLabel.append(agree,element('span','I verified the assessment version, question identities, choice order, and all answers.'));
  const confirm=element('button','Confirm key and mark'),cancel=element('button','Cancel');
  confirm.type='submit';cancel.type='button';
  form.append(rows,agreeLabel,status,confirm,cancel);dialog.append(heading,intro,images,form);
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
   const invalid=template.items.filter(i=>normalizeAnswer(i,answers[i.id]).status!=='valid');
   if(invalid.length){status.textContent='Check: '+invalid.map(i=>i.id).join(', ');inputs.get(invalid[0].id).focus();return;}
   if(!agree.checked){status.textContent='Confirm that you checked the assessment and every answer.';agree.focus();return;}
   finish(true,answers);
  };
  document.body.append(dialog);signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted){abort();return;}
  try{dialog.showModal();}catch(error){finish(false,error);}
 });
}
