import {digits,any,match} from './nr-order.js'
import {normalizeAnswer} from '../../v73/src/grading.js';
import rank from '../../v73/src/scanner-rank-v73.js';
export function rank73(v){
 const [w,b]=rank;
 const list=v.candidates.map(({word,x})=>({word,score:w.reduce((s,a,i)=>s+a*x[i],b)})).sort((a,b)=>b.score-a.score);
 const top=list[0]?.word??null;
 const conflict=v.strips.some(s=>s.word!==v.combined);
 return {...v,candidates:list,top,reason:!top?'no complete candidate':conflict?'strip and character readings differ':'diagnostic only'};
}
export function applyReview(page,index,value,item,key,unordered=false){
 const g=page.grade,q=page.reading?.nr[index],i=g?.items.find(t=>t.id===item.id);
 if(g?.status!=='provisional'||!q||item.kind!=='nr'||item.id!=='NR'+(index+1)||!i?.pending||typeof value!=='string'||value.length!==4||
    (unordered?(!digits(value)&&value!=='    ')||!digits(key):normalizeAnswer(item,value).status==='invalid'||normalizeAnswer(item,key).status!=='valid')||key.length!==4)return false;
 const correct=match(key,value,unordered);
 const resolved=!q.reason&&q.value?.length===4&&(unordered?digits(q.value)||q.value==='    ':normalizeAnswer(item,q.value).status!=='invalid');
 if(!correct&&!resolved)return false;
 if(resolved&&match(key,q.value,unordered))return false;
 Object.assign(i,{method:'teacher handwriting',effective:value,status:correct?'correct':'incorrect',points:Number(correct),pending:false,reason:'teacher verified handwriting'});
 g.score+=i.points;g.pending--;
 return true;
}
function el(tag,text){
 const a=document.createElement(tag);if(text)a.textContent=text;return a;
}
function original(crops){
 const canvas=el('canvas');canvas.width=600;canvas.height=185;canvas.className='recovered-key-canvas';
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='white';ctx.fillRect(0,0,600,185);
 crops.forEach(({width,height,pixels},j)=>{
  const tile=el('canvas');tile.width=width;tile.height=height;
  const tc=tile.getContext('2d'),data=tc.createImageData(width,height);
  pixels.forEach((v,i)=>{data.data.fill(v,4*i,4*i+3);data.data[4*i+3]=255;});
  tc.putImageData(data,0,0);
  const scale=Math.min(142/width,180/height);
  ctx.drawImage(tile,150*j+(150-width*scale)/2,2,width*scale,height*scale);
 });
 return canvas;
}
export async function review73(results,records,template,answers,signal){
 const pending=[];
 for(const p of results){
  if(p.grade?.status!=='provisional')continue;
  for(const [j,q] of p.reading.nr.entries()){
   const id='NR'+(j+1),item=template.items.find(t=>t.id===id);
   if(!p.grade.items.find(i=>i.id===id)?.pending)continue;
   const block=records.get(p.page)?.writing?.[j];
   if(block?.id!==id||block.originals?.length!==4||!block.originals.every(c=>c?.pixels?.length===c?.width*c?.height))continue;
   pending.push({p,j,q,item,block});
  }
 }
 if(!pending.length)return 0;
 signal.throwIfAborted();
 const dialog=el('dialog');dialog.className='recovered-key-dialog';dialog.setAttribute('aria-label','Check handwriting');
 document.body.append(dialog);
 let changed=0;
 try{
  dialog.showModal();
  for(const {p,j,q,item,block} of pending){
   const remaining=pending.length-pending.findIndex(a=>a.p===p&&a.j===j);
   const input=el('input'),blank=el('button','Confirm blank'),save=el('button','Confirm transcription'),skip=el('button','Leave for review'),done=el('button','Skip remaining'),error=el('p');
   const s=q.hand?.sequences;
   input.type='text';input.inputMode='decimal';input.maxLength=4;input.autocomplete='off';input.placeholder='As written';input.setAttribute('aria-label','Handwriting transcription');
   error.setAttribute('role','alert');
   const suggestions=[...new Set([...(s?.v73?.strips??[]).map(a=>a.word),s?.v73?.top,s?.v72?.top,s?.character?.top].filter(w=>w&&normalizeAnswer(item,w).status==='valid'))];
   const choices=el('div');
   for(const word of suggestions){
    const btn=el('button',word.replaceAll(' ','_'));btn.onclick=()=>{input.value=word.trimEnd();};choices.append(btn);
   }
   dialog.replaceChildren(el('h2','Page '+p.page+' · '+item.id),el('p',remaining+' left · '+(s?.frame==='recovered'?'Recovered frame':'Check handwriting')),
    original(block.originals),el('p','Check all four positions. Choose a suggestion or enter the complete answer. Trailing blanks appear as _. Skip if the crop is unclear.'),
    choices,input,error,save,blank,skip,done);
   dialog.scrollTop=0;
   const next=await new Promise(resolve=>{
    function finish(v){signal.removeEventListener('abort',abort);resolve(v);}
    function abort(){finish(false);}
    signal.addEventListener('abort',abort,{once:true});
    dialog.oncancel=e=>{e.preventDefault();finish(false);};
    skip.onclick=()=>finish(true);done.onclick=abort;
    function submit(v){
     if(!v||(any(answers,item.id)?!digits(v)&&v!=='    ':normalizeAnswer(item,v).status==='invalid')){error.textContent='Enter a valid answer or use Confirm blank.';return;}
     if(applyReview(p,j,v.padEnd(4),item,answers[item.id],any(answers,item.id))){changed++;finish(true);}
     else error.textContent='The bubbles still need review. Check the original page or leave this item for review.';
    }
    blank.onclick=()=>submit('    ');save.onclick=()=>submit(input.value.trimEnd());
   });
   signal.throwIfAborted();
   if(!next)break;
  }
 }finally{dialog.close();dialog.remove();}
 return changed;
}
