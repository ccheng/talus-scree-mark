import {toGrayImage,grayAt} from './omr-image.js';
import {pageTransform} from './markerless-registration.js';
import {project,invertProjective} from './projective.js';
import {applyAffine} from './scanner-grid-fit.js';
import {observeBubble,thresholds} from './marks.js';

export function referenceRowQuality(gray,matrix,item){
 let usable=0,blank=0;
 for(const choice of item.choices){
  const q=observeBubble(gray,matrix,choice);
  if(q.quality?.usable){usable++;if(Number.isFinite(q.score)&&q.score<=thresholds.maximumBlankFill)blank++;}
 }
 return {usable,blank};
}
export function improvesReference(before,after){
 return after.usable>=before.usable&&after.blank>=before.blank&&(after.usable>before.usable||after.blank>before.blank);
}
function patchBounds(item,matrix,width,height){
 const b=item.bounds,pad=1;
 const corners=[project(matrix,b.x-pad,b.y-pad),project(matrix,b.x+b.width+pad,b.y-pad),project(matrix,b.x-pad,b.y+b.height+pad),project(matrix,b.x+b.width+pad,b.y+b.height+pad)];
 if(corners.some(p=>!p))return null;
 const x=Math.max(0,Math.floor(Math.min(...corners.map(p=>p.x)))),y=Math.max(0,Math.floor(Math.min(...corners.map(p=>p.y))));
 const right=Math.min(width-1,Math.ceil(Math.max(...corners.map(p=>p.x)))),bottom=Math.min(height-1,Math.ceil(Math.max(...corners.map(p=>p.y))));
 return {x,y,right,bottom};
}
export async function refineScannerReference(pdf,blank,profile,aligned,signal,diagnostics){
 const rows=profile.components.filter(b=>b.kind==='mc').flatMap(b=>b.items);
 const stats={samples:0,rows:rows.length,replaced:0,beforeUsable:0,afterUsable:0,beforeBlank:0,afterBlank:0};
 const matrix=pageTransform(profile.page,blank.pdfCorners),inverse=matrix&&invertProjective(matrix);
 if(!rows.length||aligned.length<3||!inverse){diagnostics?.guided(stats);return blank;}
 const base=toGrayImage(blank),{width,height}=base;
 // Work only inside the MC item bounds. NR and surrounding identity print
 // remain byte-for-byte identical to the existing reconstructed reference.
 const patches=rows.map(item=>({item,rect:patchBounds(item,matrix,width,height)})).filter(p=>p.rect);
 const nr=profile.components.filter(b=>b.kind==='nr').map(b=>b.bounds);
 const insideNr=p=>nr.some(b=>p.x>=b.x-1&&p.x<=b.x+b.width+1&&p.y>=b.y-1&&p.y<=b.y+b.height+1);
 for(const p of patches){
  const {x,y,right,bottom}=p.rect;p.w=right-x+1;p.h=bottom-y+1;
  p.high=new Uint8Array(p.w*p.h);p.second=new Uint8Array(p.w*p.h);p.count=new Uint8Array(p.w*p.h);
 }
 for(const sample of aligned){
  signal.throwIfAborted();
  const image=await pdf.render(sample.index);
  if(!image.pdfPage||Math.abs(image.pdfPage.width-profile.page.width)>.1||Math.abs(image.pdfPage.height-profile.page.height)>.1)continue;
  const source=toGrayImage(image),pose=pageTransform(profile.page,image.pdfCorners);
  if(!pose)continue;
  stats.samples++;
  for(const p of patches){
   for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const pt=project(inverse,p.rect.x+i,p.rect.y+j);
    if(!pt||insideNr(pt))continue;
    const q=applyAffine(sample.matrix,pt),v=project(pose,q.x,q.y);
    const value=v&&grayAt(source,v.x,v.y);
    if(!Number.isFinite(value))continue;
    const k=j*p.w+i,n=Math.round(value);
    p.second[k]=Math.max(p.second[k],Math.min(p.high[k],n));p.high[k]=Math.max(p.high[k],n);p.count[k]++;
   }
  }
 }
 if(stats.samples<3){diagnostics?.guided(stats);return blank;}
 const output=base.values.slice(),trial={width,height,values:base.values.slice()};
 for(const p of patches){
  signal.throwIfAborted();
  const before=referenceRowQuality(base,matrix,p.item);
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
   const k=j*p.w+i,pos=(p.rect.y+j)*width+p.rect.x+i;
   trial.values[pos]=p.count[k]<3?base.values[pos]:p.count[k]>=5?p.second[k]:p.high[k];
  }
  const after=referenceRowQuality(trial,matrix,p.item),use=improvesReference(before,after);
  stats.beforeUsable+=before.usable;stats.beforeBlank+=before.blank;stats.afterUsable+=(use?after:before).usable;stats.afterBlank+=(use?after:before).blank;
  if(use){stats.replaced++;for(let j=0;j<p.h;j++){const start=(p.rect.y+j)*width+p.rect.x;output.set(trial.values.subarray(start,start+p.w),start);}}
  // Isolate row trials even if their padded windows touch.
  for(let j=0;j<p.h;j++){const start=(p.rect.y+j)*width+p.rect.x;trial.values.set(base.values.subarray(start,start+p.w),start);}
 }
 diagnostics?.guided(stats);
 if(!stats.replaced)return blank;
 const pixels=blank.pixels instanceof Uint8ClampedArray?blank.pixels.slice():new Uint8ClampedArray(blank.pixels.data);
 for(let i=0;i<output.length;i++)if(output[i]!==base.values[i]){pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=output[i];pixels[i*4+3]=255;}
 return {...blank,pixels};
}
