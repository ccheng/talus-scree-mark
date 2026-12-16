import {views} from './scanner-sequences-v66.js';
import {tinyHandCrop} from './scanner-glyph-ocr-client-v19.js';

// Only isolated frame pixels and copies of model inputs reach this renderer.
export async function writingPage(record,page){
 const blocks=record?.writing??[];
 const label='Student '+page+' / Handwriting / '+blocks.length+' NR';
 const width=1530,height=160+Math.max(1,blocks.length)*2010;
 const canvas=document.createElement('canvas'),tile=document.createElement('canvas');
 let warning=!blocks.length;
 try{
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
  ctx.imageSmoothingEnabled=false;
  function text(s,x,y,size=27){
   ctx.fillStyle='#172f45';ctx.font=size+'px sans-serif';ctx.fillText(s,x,y);
  }
  function draw(c,x,y,w,h){
   if(!c){warning=true;text('Unavailable',x,y+h/2,23);return;}
   tile.width=c.width;tile.height=c.height;
   const t=tile.getContext('2d'),im=t.createImageData(c.width,c.height);
   c.pixels.forEach((v,k)=>{im.data.fill(v,4*k,4*k+3);im.data[4*k+3]=255;});
   t.putImageData(im,0,0);
   const scale=Math.min(w/c.width,h/c.height),a=scale*c.width,b=scale*c.height;
   ctx.drawImage(tile,x+(w-a)/2,y+(h-b)/2,a,b);
  }
  text(label,36,52,36);
  text('Diagnostic only. _ indicates blank. ? indicates unresolved. Scores vary by reader.',36,106);
  if(!blocks.length)text('No registered handwriting inputs on this page.',36,215);
  blocks.forEach(({id,originals,papers,status,normal,comparison,inputs,sequences},i)=>{
   const y=154+2010*i;
   ctx.fillStyle='#e6eef5';ctx.fillRect(24,y-31,1482,48);
   const show=w=>w?w.replaceAll(' ','_'):'none';
   const words=comparison?.candidates?.map(c=>show(c.word))??[];
   text(id+' / '+(status??'OCR incomplete')+'     Original agreement '+show(comparison?.original.word)+
    '     Normalized CNN '+(words[0]??'n/a')+'   TinyOCR '+(words[1]??'n/a')+'   V66 comparison '+(sequences?.decision?.word?show(sequences.decision.word):sequences?.decision?.reason??'unavailable')+'   FFN '+show(comparison?.hog?.word)+'   SVM '+show(comparison?.linear?.word),38,y,17);
   if(!comparison||!status||!papers)warning=true;
   ['Original','Raw 8%','Raw 14%','Contrast 8%','Contrast 14%','Normalized'].forEach((s,k)=>text(s,165+224*k,y+54,24));
   for(let j=0;j<4;j++){
    const top=y+70+j*196;
    const s=comparison?.slots[j];
    const label=(name,ch,score)=>name+' '+(ch??'?')+(Number.isFinite(score)?' '+(100*score).toFixed(1)+'%':'');
    text(label('CNN',s?.cnn?.[0],s?.cnn?.[1]),230,top+172,22);
    text(label('TinyOCR',s?.tiny?.label,s?.tiny?.confidence),535,top+172,22);
    text(label('HOG FFN',s?.hog?.label,s?.hog?.confidence),875,top+172,22);
    text(label('HOG SVM',s?.linear?.label,s?.linear?.confidence),1200,top+172,22);
    text('Slot '+(j+1),40,top+80);
    text(sequences?.evidence?.[j]?.state??'?',28,top+112,19);
    text(sequences?.evidence?.[j]?.reason?.split(' ')[0]??'',26,top+140,17);
    draw(originals[j],130,top,186,142);
    draw(normal?.[j]?{pixels:normal[j].paper,width:38,height:38}:null,1250,top,186,142);
    if(papers)for(let k=0;k<4;k++)draw(tinyHandCrop(papers[j][k%2],k>=2)?.crop,354+224*k,top,186,142);
   }
   const trial=sequences?.shadow;
   text('V67 diagnostic   '+show(trial?.word)+'    '+(trial?.reason??'unavailable')+'    /    '+(sequences?.frame??'')+'    /    '+(trial?.effect??''),44,y+1570,23);
   const stack=sequences?.stack;
   if(stack)text('V68 ensemble   '+show(stack.top)+'    '+(Number.isFinite(stack.probability)?(100*stack.probability).toFixed(2)+'% synthetic estimate    ':'')+
    stack.reason+'    /    '+(stack.effect??''),44,y+1610,23);
   const proposal=sequences?.character;
   if(proposal){
    text('V69 characters   '+show(proposal.top)+'    '+(Number.isFinite(proposal.probability)&&proposal.reason!=='invalid or blank'?(100*proposal.probability).toFixed(2)+'% synthetic estimate    ':'')+
     proposal.reason+'    /    '+(proposal.effect??''),44,y+1650,23);
    proposal.slots?.forEach((slot,k)=>text('Slot '+(k+1)+'   '+show(slot.label)+'   '+(100*slot.score).toFixed(1)+'%',44+365*k,y+1692,22));
   }
   const v=sequences?.v72;
   if(v?.digits){
    const label=h=>show(h.top)+' / '+(h.word?'proposal':'withheld');
    text('V70   '+label(v)+'     V72 hybrid   '+label(v.padded)+'     Strict blank   '+label(v.strict)+'     Diagnostic only',44,y+1735,22);
    v.digits.forEach((p,k)=>text('Digit CNN   '+p.indexOf(Math.max(...p))+'   '+(100*Math.max(...p)).toFixed(1)+'%',44+365*k,y+1776,22));
    text('Digit CNN always picks 0–9, even for blanks. Only the ensembles interpret blanks and decimals.',44,y+1811,19);
   }else text('V72 unavailable',44,y+1735,22);
   const v73=sequences?.v73;
   if(v73){
    text('V73   Native '+show(v73.native)+'    Inherited '+show(v73.inherited)+'    Combined '+show(v73.combined)+'    Ranked '+show(v73.top),44,y+1854,23);
    text('Whole strips   '+(v73.strips?.map(s=>show(s.word)+' ('+s.views.length+')').join('   ')||'none'),44,y+1894,20);
    text((v73.reason??'')+'   /   '+(v73.effect??'')+'   /   teacher confirmation required for new credit',44,y+1935,20);
   }
   views.forEach(([key,name],k)=>{
    const x=44+490*(k%3),top=y+890+230*Math.floor(k/3);
    const r=sequences?.reads?.[key];
    text(name,x,top,23);
    draw(inputs?.[key],x,top+8,450,132);
    const score=r?.sequence&&Number.isFinite(r.confidence)?'  '+(100*r.confidence).toFixed(1)+'%':'';
    const candidate=sequences?.shadow?.candidates?.find(c=>c.view===key);
    const reason=candidate?.issues[0]??(candidate?'supports CNN':'');
    text('TinyOCR  '+(r?.sequence??(r?'no numeric read':'unavailable'))+score+(reason?' / '+reason:''),x,top+174,18);
   });
  });
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.99));
  if(jpeg?.type!=='image/jpeg')throw Error('JPEG export unavailable');
  return {width,height,jpeg,label,warning};
 }finally{canvas.width=canvas.height=tile.width=tile.height=1;}
}
