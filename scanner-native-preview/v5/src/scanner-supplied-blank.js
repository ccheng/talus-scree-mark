import {toGrayImage,grayAt} from './omr-image.js';
import {pageTransform} from './markerless-registration.js';
import {project,invertProjective} from './projective.js';
import {applyAffine,fitGridAffine} from './scanner-grid-fit.js';
import {observeBubble} from './marks.js';
const identity=[1,0,0,0,1,0,0,0,1];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const valid=p=>p&&[p.x,p.y,p.radius].every(Number.isFinite)&&p.radius>0;
const unique=rows=>{const m=new Map();for(const r of rows.filter(r=>!r.conflict&&Number.isSafeInteger(r.number)&&r.number>0&&r.observed>=r.points.length-1)){m.set(r.number,m.has(r.number)?null:r);}return m;};
export function fitSuppliedBlank(studentRows,blankRows,studentPage,blankPage){
 const pairs=[],a=unique(studentRows),b=unique(blankRows);
 const stats={anchorRows:0,anchorSites:0,heldSites:0,heldSupported:0,heldRms:null};
 for(const [n,r] of a){
  const q=b.get(n);if(!r||!q||r.points.length!==q.points.length)continue;
  stats.anchorRows++;
  r.points.forEach((p,i)=>{if(valid(p)&&valid(q.points[i]))pairs.push({row:String(n),from:p,to:q.points[i]});});
 }
 stats.anchorSites=pairs.length;
 const fail=reason=>({status:'rejected',reason,stats});
 // Low-anchor layouts (e.g. NR-only) may use a same-frame candidate.
 // The enrolled blank must still independently read a student page.
 if(stats.anchorRows<4){
  if(Math.abs(studentPage.width-blankPage.width)<=.1&&Math.abs(studentPage.height-blankPage.height)<=.1)
   return {status:'same-frame-candidate',matrix:identity,stats};
  return fail('insufficient-blank-landmarks');
 }
 const fit=fitGridAffine(pairs.slice(0,256),{tolerance:1.2});
 if(fit.status!=='fit')return fail('blank-affine-failed');
 stats.heldSites=fit.heldOut.total;stats.heldSupported=fit.heldOut.supported;stats.heldRms=fit.heldOut.rms;
 if(fit.heldOut.supported!==fit.heldOut.total||fit.heldOut.rms>.7)return fail('blank-held-out-failed');
 const m=fit.matrix,sx=Math.hypot(m[0],m[3]),sy=Math.hypot(m[1],m[4]);
 if(sx<.8||sx>1.2||sy<.8||sy>1.2||Math.abs(m[1])>.08*sy||Math.abs(m[3])>.08*sx)return fail('blank-pose-out-of-range');
 return {status:'affine',matrix:m,stats};
}
export function warpSuppliedBlank(blank,student,fit){
 const source=pageTransform(blank.pdfPage,blank.pdfCorners),target=pageTransform(student.pdfPage,student.pdfCorners),inverse=target&&invertProjective(target);
 if(!source||!inverse)return null;
 const gray=toGrayImage(blank),pixels=new Uint8ClampedArray(student.width*student.height*4);
 for(let y=0;y<student.height;y++)for(let x=0;x<student.width;x++){
  const p=project(inverse,x,y),q=p&&applyAffine(fit,p),r=q&&project(source,q.x,q.y),v=r&&grayAt(gray,r.x,r.y);
  const k=(y*student.width+x)*4,n=Number.isFinite(v)?Math.round(v):255;
  pixels[k]=pixels[k+1]=pixels[k+2]=n;pixels[k+3]=255;
 }
 return {...student,id:blank.id,pixels};
}
export function validateSuppliedBlank(profile,image,blankRows,fit){
 const matrix=pageTransform(profile.page,image.pdfCorners),gray=toGrayImage(image),stats={sites:0,usable:0,mcSites:0,mcDark:0,nrSites:0,nrDark:0,numberedRows:0,matchedRows:0,contradictions:0};
 if(!matrix)return {status:'rejected',reason:'blank-invalid-frame',stats};
 const mc=profile.components.filter(b=>b.kind==='mc').flatMap(b=>b.items),rows=blankRows.filter(r=>!r.conflict&&r.observed>=r.points.length-1&&Number.isSafeInteger(r.number));
 for(const i of mc){
  const predicted=i.choices.map(p=>applyAffine(fit,p));
  const near=rows.filter(r=>r.points.length===predicted.length&&r.points.every((p,j)=>dist(p,predicted[j])<=1.6));
  if(near.some(r=>r.number!==Number(i.id.slice(2))))stats.contradictions++;
  if(near.some(r=>r.number===Number(i.id.slice(2))))stats.matchedRows++;
 }
 stats.numberedRows=mc.length;
 for(const b of profile.components)for(const i of b.items)for(const p of (i.kind==='mc'?i.choices:i.slots.flatMap(s=>s.choices))){
  const {blankInk,...c}=p,q=observeBubble(gray,matrix,c);
  stats.sites++;stats.usable+=Number(q.quality?.usable===true&&Number.isFinite(q.score));
  if(i.kind==='mc'){stats.mcSites++;stats.mcDark+=Number(q.score!==null&&q.score>.45);}
  else{stats.nrSites++;stats.nrDark+=Number(q.score!==null&&q.score>.85);}
 }
 if(stats.contradictions||mc.length&&stats.matchedRows<Math.ceil(.8*mc.length))return {status:'rejected',reason:'blank-numbering-mismatch',stats};
 if(stats.usable!==stats.sites)return {status:'rejected',reason:'blank-unverified-outlines',stats};
 if(stats.mcDark||stats.nrDark)return {status:'rejected',reason:'blank-contains-marks',stats};
 return {status:'verified',stats};
}

// A genuine blank is one independent witness, never an extra student page.
// Only fully measured, numbered, header-supported rows can vote.
export function blankConsensusWitness(rows,fit,image){
 if(fit.status!=='affine')return [];
 const inverse=invertProjective(fit.matrix),scale=Math.sqrt(fit.matrix[0]*fit.matrix[4]-fit.matrix[1]*fit.matrix[3]);
 if(!inverse||!Number.isFinite(scale)||scale<=0)return [];
 const gray=toGrayImage(image),matrix=pageTransform(image.pdfPage,image.pdfCorners);
 if(!matrix)return [];
 return rows.filter(r=>!r.conflict&&r.header&&Number.isSafeInteger(r.number)&&r.number>0&&r.points.every(valid)).map(r=>({...r,points:r.points.map(p=>({...applyAffine(inverse,p),radius:p.radius/scale}))})).filter(r=>r.points.every(p=>{const q=observeBubble(gray,matrix,p);return q.quality?.usable&&Number.isFinite(q.score)&&q.score<=.17;}));
}
