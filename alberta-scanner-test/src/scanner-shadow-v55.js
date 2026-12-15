import {readBubbleRegions} from './marks-d9jk2.js';
import {printOnlyFailure} from './scanner-affine-reference-v16.js';
import {pageTransform} from './markerless-registration.js';
import {toGrayImage} from './omr-image.js';

// No key, witness bank, grading callback or persistent image reference.
export function rejectedStudentCounts(result,profile,image,corners,record=null){
 if(result?.status==='read')return {};
 if(!printOnlyFailure(result))return {ineligible:1};
 try{
  const matrix=pageTransform(profile.page,corners);
  if(!matrix)return {invalidPose:1};
  const observed=[],gray=toGrayImage(image),counts={printRejected:1};
  for(const block of profile.components){
   const k=block.kind;
   if(k!=='mc'&&k!=='nr')continue;
   for(const item of readBubbleRegions(gray,matrix,block.items)){
    observed.push(item);
    if(k==='nr'&&item.review){
     countReviewedSlots(item,counts);
     for(const s of item.slots){
      const annulus=s.choices.map(c=>outerInk(gray,c.evidence)).filter(Number.isFinite).sort((a,b)=>b-a);
      const state=annulus.length!==s.choices.length?'annulusMissing':annulus[1]>.55?'annulusMultiple':
       annulus[0]>.55?'annulusSingle':'annulusLight';
      counts[state]=(counts[state]??0)+1;
      counts.uncalibrated=(counts.uncalibrated??0)+s.choices.filter(c=>c.blankInk===undefined).length;
     }
    }
    const state=item.status==='unreadable'?'Unavailable':item.review?'Review':
      item.status==='blank'?'Blank':item.status==='single'?'Single':'Review';
    counts[k+state]=(counts[k+state]??0)+1;
   }
  }
  record?.(observed,true);
  return counts;
 }catch{return {measurementError:1};}
}

export function countReviewedSlots(item,counts){
 for(const s of item.slots){
  const reason=s.status==='multiple'?'multiple':s.status==='unreadable'?'unreadable':
   s.status==='ambiguous'?(s.reasons?.includes('competing-mark')?'rival':'weak'):
   s.status==='blank'?'blank':'single';
  counts[reason]=(counts[reason]??0)+1;
 }
 if(item.reasons?.includes('nr-format'))counts.format=(counts.format??0)+1;
}

// Diagnostic-only contrast in a band outside the printed digit core.
export function outerInk(gray,e){
 const r=e?.sourceRadius,p=e?.source;
 if(!p||!(r>=3))return NaN;
 let dark=0;
 for(let k=0;k<32;k++){
  const a=k*Math.PI/16;
  const at=f=>{
   const x=Math.round(p.x+r*f*Math.cos(a)),y=Math.round(p.y+r*f*Math.sin(a));
   return x>=0&&y>=0&&x<gray.width&&y<gray.height?gray.values[y*gray.width+x]:NaN;
  };
  const base=at(1.38),inner=at(.64);
  if(!Number.isFinite(base+inner))return NaN;
  if(base-inner>=55)dark++;
 }
 return dark/32;
}
