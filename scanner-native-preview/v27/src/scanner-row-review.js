import {pageTransform} from './markerless-registration.js';
import {project} from './projective.js';

function element(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
function sourceCanvas(image){
 const canvas=element('canvas');canvas.width=image.width;canvas.height=image.height;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Cannot show local review.');
 ctx.putImageData(image.pixels instanceof Uint8ClampedArray?new ImageData(image.pixels,image.width,image.height):image.pixels,0,0);
 return canvas;
}
function cropRow(source,matrix,candidate){
 const pts=candidate.seed.points.map(p=>project(matrix,p.x,p.y));
 if(pts.some(p=>!p))throw Error('Invalid review coordinates.');
 const pitch=(pts.at(-1).x-pts[0].x)/(pts.length-1);
 const x=Math.max(0,Math.floor(Math.min(...pts.map(p=>p.x))-3*pitch)),y=Math.max(0,Math.floor(Math.min(...pts.map(p=>p.y))-.65*pitch));
 const right=Math.min(source.width,Math.ceil(Math.max(...pts.map(p=>p.x))+pitch)),bottom=Math.min(source.height,Math.ceil(Math.max(...pts.map(p=>p.y))+.65*pitch));
 const canvas=element('canvas');canvas.width=right-x;canvas.height=bottom-y;canvas.className='recovered-key-canvas';
 const ctx=canvas.getContext('2d');ctx.drawImage(source,x,y,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
 ctx.strokeStyle='#167cbb';ctx.lineWidth=2;for(const p of pts){ctx.beginPath();ctx.arc(p.x-x,p.y-y,Math.max(3,pitch*.25),0,2*Math.PI);ctx.stroke();}
 canvas.setAttribute('aria-label','Candidate row, with proposed bubble positions outlined in blue');return canvas;
}
export function reviewScannerRows(consensus,image,signal){
 signal.throwIfAborted();
 const source=sourceCanvas(image),matrix=pageTransform(image.pdfPage,image.pdfCorners);
 if(!matrix)throw Error('Cannot display the original student page.');
 return new Promise((resolve,reject)=>{
  const dialog=element('dialog');dialog.className='recovered-key-dialog';
  const title=element('h2','Check the remaining MC rows');
  const intro=element('p',consensus.items.length+' rows are already corroborated. Check only the remaining proposals against the original student form.');
  const overview=element('details');const full=element('canvas');full.width=source.width;full.height=source.height;full.className='recovered-key-canvas';full.getContext('2d').drawImage(source,0,0);
  overview.append(element('summary','View original student page'),full);
  const form=element('form'),fields=[],status=element('p');status.setAttribute('role','alert');
  for(const [i,c] of consensus.pending.entries()){
   const section=element('fieldset');section.append(element('legend','Row proposal '+(i+1)),cropRow(source,matrix,c));
   const labels=[...new Set(c.observations.map(r=>r.number).filter(Number.isSafeInteger))];
   const choice=element('select'),empty=element('option','Choose…');empty.value='';choice.append(empty);
   if(c.choices&&labels.length<=1){const accept=element('option','Real MC question');accept.value='accept';choice.append(accept);}
   const discard=element('option','Not a question — exclude');discard.value='discard';choice.append(discard);
   const input=element('input');input.type='number';input.min='1';input.max='300';input.step='1';input.value=c.suggestedNumber??'';input.disabled=true;
   choice.onchange=()=>{input.disabled=choice.value!=='accept';input.required=!input.disabled;label.hidden=input.disabled;updateCoverage();};
   const label=element('label','Question number ');label.append(input);label.hidden=true;
   if(c.semanticHeading)section.append(element('p','OCR identifies printed heading text at this proposal.'));
   section.append(element('p',c.choices?'Bubble positions corroborated. Confirm question identity or reject a non-question proposal.':'The proposed circles are not corroborated. Reject printed text or a duplicate; a real question still needs physical evidence.'),choice,label);
   form.append(section);fields.push({c,choice,input});
  }
  const agree=element('input');agree.type='checkbox';const agreeLabel=element('label');agreeLabel.className='recovered-key-agree';const coverage=element('span');agreeLabel.append(agree,coverage);
  const expectedCount=()=>consensus.items.length+fields.filter(f=>f.choice.value==='accept').length;
  const updateCoverage=()=>{agree.checked=false;coverage.textContent='I checked the original form and confirm it contains exactly '+expectedCount()+' MC questions.';};updateCoverage();
  const submit=element('button','Confirm remaining rows'),cancel=element('button','Cancel');submit.type='submit';cancel.type='button';
  form.append(agreeLabel,status,submit,cancel);dialog.append(title,intro,overview,form);
  let done=false;const finish=(ok,value)=>{if(done)return;done=true;signal.removeEventListener('abort',abort);if(dialog.open)dialog.close();dialog.remove();ok?resolve(value):reject(value);};
  const abort=()=>finish(false,new DOMException('Canceled','AbortError'));
  cancel.onclick=abort;dialog.addEventListener('cancel',e=>{e.preventDefault();abort();});
  form.onsubmit=e=>{e.preventDefault();if(!agree.checked||fields.some(f=>!f.choice.value||f.choice.value==='accept'&&(!Number.isSafeInteger(Number(f.input.value))||Number(f.input.value)<1||Number(f.input.value)>300))){status.textContent='Resolve every proposal and confirm complete MC coverage.';return;}
   finish(true,{confirmedCoverage:true,expectedCount:expectedCount(),decisions:Object.fromEntries(fields.map(f=>[f.c.index,{action:f.choice.value,number:Number(f.input.value)}]))});};
  document.body.append(dialog);signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}try{dialog.showModal();}catch(error){finish(false,error);}
 });
}
