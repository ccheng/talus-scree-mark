import {normalizeFrame} from '../alberta-scanner-test/src/scanner-handwriting-v64.js';
import {features} from '../alberta-scanner-test/src/scanner-hog-v65.js';
import {inferHog,inferLinear} from '../alberta-scanner-test/src/scanner-ffn-v65.js';
import {images,labels} from './v66-mnist.mjs';
for(const condition of ['center','narrow','thin','shift','broken frame']){
 const totals=[0,0].map(()=>({correct:0,other:0,remaining:0}));
 for(let i=0;i<1000;i++){
  const width=36,height=50,pixels=new Uint8Array(width*height).fill(255);
  const w=condition==='narrow'?17:28,left=condition==='shift'?-1:Math.floor((width-w)/2);
  for(let y=0;y<28;y++)for(let x=0;x<w;x++){
   if(x+left<0)continue;
   const j=i*784+28*y+Math.floor(28*x/w);
   const value=condition==='thin'&&x&&y?Math.min(images[j],images[j-1],images[j-28]):images[j];
   pixels[(11+y)*width+x+left]=255-value;
  }
  for(let y=0;y<height;y++)if(condition!=='broken frame'||y%10<6)pixels[y*width]=0;
  pixels.fill(0,0,width);
  const box={width,height,pixels},input=features(box,normalizeFrame(box));
  [inferHog,inferLinear].forEach((infer,k)=>{
   const {label}=infer(input);
   totals[k][label===String(labels[i])?'correct':label==='other'?'other':'remaining']++;
  });
 }
 console.log(condition,totals);
}
