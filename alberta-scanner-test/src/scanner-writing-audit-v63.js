import {tinyHandCrop,tinyHandRow} from './scanner-glyph-ocr-client-v19.js';

// Only isolated frame pixels and copies of model inputs reach this renderer.
export async function writingPage(record,page){
 const blocks=record?.writing??[];
 const label='Student '+page+' / Handwriting / '+blocks.length+' NR';
 const width=1530,height=160+Math.max(1,blocks.length)*885;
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
  text('Original grayscale boxes   /   CNN and TinyOCR raw inputs   /   TinyOCR contrast and stitched inputs',36,106);
  if(!blocks.length)text('No registered handwriting inputs on this page.',36,215);
  blocks.forEach(({id,originals,papers,status},i)=>{
   const y=154+885*i;
   ctx.fillStyle='#e6eef5';ctx.fillRect(24,y-31,1482,48);
   text(id+' / '+(status??'OCR incomplete'),38,y,24);
   if(!status||!papers)warning=true;
   ['Original','Raw 8%','Raw 14%','Contrast 8%','Contrast 14%'].forEach((s,k)=>text(s,217+260*k,y+54));
   for(let j=0;j<4;j++){
    const top=y+70+j*154;
    text('Slot '+(j+1),40,top+80);
    draw(originals[j],180,top,186,142);
    if(papers)for(let k=0;k<4;k++)draw(tinyHandCrop(papers[j][k%2],k>=2)?.crop,440+260*k,top,186,142);
   }
   if(papers)for(let k=0;k<2;k++){
    text(k?'Stitched 14%':'Stitched 8%',60+735*k,y+715,23);
    draw(tinyHandRow(papers.map(pair=>pair[k])),60+735*k,y+723,590,122);
   }
  });
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.99));
  if(jpeg?.type!=='image/jpeg')throw Error('JPEG export unavailable');
  return {width,height,jpeg,label,warning};
 }finally{canvas.width=canvas.height=tile.width=tile.height=1;}
}
