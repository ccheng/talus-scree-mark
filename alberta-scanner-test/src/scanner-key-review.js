import { normalizeAnswer } from './grading.js';

function element(tag,text){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 return node;
}
function showImage(image,label){
 const box=element('figure'),caption=element('figcaption',label),canvas=element('canvas');
 canvas.width=image.width;canvas.height=image.height;
 canvas.style.cssText='width:100%;height:auto;border:1px solid currentColor;border-radius:6px';
 canvas.setAttribute('aria-label',label);
 const context=canvas.getContext('2d');
 if(!context)throw Error('Cannot display the local key preview.');
 const pixels=image.pixels instanceof Uint8ClampedArray?new ImageData(image.pixels,image.width,image.height):image.pixels;
 context.putImageData(pixels,0,0);
 box.style.margin='8px 0';
 box.append(caption,canvas);
 return box;
}
export function confirmRecoveredKey({template,observations,keyImage,studentReference},signal){
 signal.throwIfAborted();
 return new Promise((resolve,reject)=>{
  const dialog=element('dialog'),heading=element('h2','Confirm the recovered answer key');
  dialog.style.cssText='max-width:min(720px,92vw);max-height:88dvh;overflow:auto;padding:16px;border-radius:12px';
  dialog.setAttribute('aria-label','Confirm recovered answer key');
  const intro=element('p','The key and student form have different or uncertain alignment. Compare the assessment versions, question numbers, and choice order. Check every answer against the original key. Correct uncertain readings before marking.');
  const images=element('details');images.open=true;
  images.append(element('summary','Compare the key and reconstructed student layout'),showImage(keyImage,'Answer key'),showImage(studentReference,'Student reference (reconstructed)'));
  const form=element('form'),rows=element('div'),status=element('p');
  status.setAttribute('role','alert');
  const found=new Map(observations.map(i=>[i.id,i])),inputs=new Map();
  for(const item of template.items){
   const observation=found.get(item.id),label=element('label'),input=element('input');
   label.style.cssText='display:flex;align-items:center;gap:8px;margin:6px 0';
   input.type='text';input.autocapitalize='characters';input.autocomplete='off';input.spellcheck=false;input.maxLength=item.kind==='mc'?5:4;
   input.style.cssText='width:7em;flex:none';
   const value=observation?.status==='single'&&!observation.review?observation.rawText:'';
   input.value=value??'';
   const text=element('span',item.id+(observation?.review||!value?' — check answer':observation?.geometryInferred?' — check fitted geometry':''));
   label.append(text,input);rows.append(label);inputs.set(item.id,input);
  }
  const agree=element('input');agree.type='checkbox';
  const agreeLabel=element('label');agreeLabel.style.cssText='display:flex;gap:8px;margin:12px 0';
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
