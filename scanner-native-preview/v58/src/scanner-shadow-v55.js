import {readBubbleRegions} from './marks-d9jk2.js';
import {printOnlyFailure} from './scanner-affine-reference-v16.js';
import {pageTransform} from './markerless-registration.js';
import {toGrayImage} from './omr-image.js';

// No key, witness bank, grading callback or persistent image reference.
export function rejectedStudentCounts(result,profile,image,corners){
 if(result?.status==='read')return {};
 if(!printOnlyFailure(result))return {ineligible:1};
 try{
  const matrix=pageTransform(profile.page,corners);
  if(!matrix)return {invalidPose:1};
  const gray=toGrayImage(image),counts={printRejected:1};
  for(const block of profile.components){
   const k=block.kind;
   if(k!=='mc'&&k!=='nr')continue;
   for(const item of readBubbleRegions(gray,matrix,block.items)){
    if(k==='nr'&&item.review)countReviewedSlots(item,counts);
    const state=item.status==='unreadable'?'Unavailable':item.review?'Review':
      item.status==='blank'?'Blank':item.status==='single'?'Single':'Review';
    counts[k+state]=(counts[k+state]??0)+1;
   }
  }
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
