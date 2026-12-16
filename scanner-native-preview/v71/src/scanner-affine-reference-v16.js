// v16: independently verified native affine poses for reference repair.
// No answer key values, response content, or registration thresholds are used.
import {toGrayImage,grayAt} from './omr-image.js';
import {pageTransform} from './markerless-registration.js';
import {project,invertProjective} from './projective.js';
import {applyAffine} from './scanner-grid-fit.js';

const validPose=m=>Array.isArray(m)&&m.length===9&&m.every(Number.isFinite)&&m[6]===0&&m[7]===0&&m[8]===1&&Math.abs(m[0]-1)<=.035&&Math.abs(m[4]-1)<=.035&&Math.abs(m[1])<=.035&&Math.abs(m[3])<=.035;
const samePage=(a,b)=>a&&b&&Math.abs(a.width-b.width)<=.1&&Math.abs(a.height-b.height)<=.1;
export function geometryCorners(image,page,fit){
 if(!samePage(image?.pdfPage,page)||!validPose(fit?.matrix)||!Number.isFinite(fit.heldOutRms)||fit.heldOutRms<0||fit.heldOutRms>.85||!Number.isSafeInteger(fit.sites)||fit.sites<9)return null;
 const pose=pageTransform(page,image.pdfCorners);if(!pose)return null;
 const points=[[0,0],[page.width,0],[page.width,page.height],[0,page.height]];
 const moved=points.map(([x,y])=>applyAffine(fit.matrix,{x,y}));
 if(moved.some((p,i)=>Math.hypot(p.x-points[i][0],p.y-points[i][1])>15))return null;
 const corners=moved.map(p=>project(pose,p.x,p.y));
 return corners.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y))?corners:null;
}
export function holdoutIndices(total,aligned,max=3){
 const used=new Set(aligned.map(s=>s.index)),available=Array.from({length:total},(_,i)=>i+1).filter(i=>!used.has(i));
 const n=Math.min(max,available.length);
 return Array.from({length:n},(_,i)=>available[Math.round(i*(available.length-1)/Math.max(1,n-1))]);
}
export function shouldSelectAffine(baseline,candidate){
 return baseline.length>=2&&candidate.length===baseline.length&&candidate.every(x=>x===true)&&baseline.some(x=>x!==true);
}
export function retryableRegistration(result){
 return result?.status!=='read'&&['unobserved-geometry','printed-content','missing-print','displaced-row'].includes(result?.registration?.reasons?.[0]);
}
export function mergeAffineRaster(target,source,warp,high,second,counts,third=null){
 const {width,height}=target;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const k=y*width+x,p=project(warp,x,y);
  if(!p||p.x<0||p.y<0||p.x>source.width-1||p.y>source.height-1)continue;
  const v=grayAt(source,p.x,p.y);if(!Number.isFinite(v))continue;
  const n=Math.round(v);if(third)third[k]=Math.max(third[k],Math.min(second[k],n));second[k]=Math.max(second[k],Math.min(high[k],n));high[k]=Math.max(high[k],n);counts[k]++;
 }
}
function multiply(a,b){return Array.from({length:9},(_,k)=>{const r=Math.floor(k/3),c=k%3;return a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c];});}
export async function reconstructAffineScannerReference(pdf,aligned,signal,progress,{rank='second-brightest'}={}){
 if(aligned.length<4||aligned[0].index!==1)return null;
 const anchor=await pdf.render(1),page=anchor.pdfPage,base=toGrayImage(anchor),targetPose=pageTransform(page,anchor.pdfCorners),inverse=targetPose&&invertProjective(targetPose);
 if(!inverse)return null;
 const high=base.values.slice(),second=new Uint8Array(high.length),counts=new Uint8Array(high.length).fill(1);
 const third=rank==='print-preserving'?new Uint8Array(high.length):null;
 let used=1;
 for(const fit of aligned.slice(1,8)){
  signal.throwIfAborted();
  const image=await pdf.render(fit.index);
  if(!geometryCorners(image,page,fit))continue;
  const pose=pageTransform(page,image.pdfCorners),warp=multiply(multiply(pose,fit.matrix),inverse);
  mergeAffineRaster(base,toGrayImage(image),warp,high,second,counts,third);used++;
  progress?.(used,aligned.length);
 }
 if(used<4)return null;
 const pixels=new Uint8ClampedArray(base.values.length*4);
 for(let i=0;i<base.values.length;i++){const v=counts[i]>=4?(third?third[i]:second[i]):base.values[i];const k=i*4;pixels[k]=pixels[k+1]=pixels[k+2]=v;pixels[k+3]=255;}
 return {image:{...anchor,id:crypto.randomUUID(),pixels},used};
}

// Only a verified print-only failure qualifies; never use a page to construct
// its own fallback reference, or accept a fallback without independent tests.
export function printOnlyFailure(r){
 const e=r?.registration?.diagnostics?.registrationEvidence;
 return r?.status!=='read'&&r?.registration?.reasons?.[0]==='printed-content'&&e&&e.unobserved===0&&e.displaced===0&&e.unavailable===0&&e.tiles>=6&&e.bands>=2&&e.missing===0&&e.contradicted>0;
}
export function alternativeReferencePlan(total,aligned,target){
 const construction=aligned.filter(a=>a.index!==target);
 if(construction.length<4||construction[0]?.index!==1)return null;
 const held=holdoutIndices(total,[...construction,{index:target}],3);
 return held.length>=2?{construction,held}:null;
}
