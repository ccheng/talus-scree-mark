import { readBubbleRegions, thresholdVersion } from './marks.js';
import { registerMarkerless, markerlessThresholdVersion, retryKeyNrRegion } from './markerless-registration.js';
import { toGrayImage } from './omr-image.js';
import { createMarkerlessProfile } from './profile-authoring.js';

export const profileAlgorithmVersion = 'markerless-profile-2';

export function readProfileSheet(image, profile, options = {}) {
  const header = { captureId: image.id, profile: profile ? { id: profile.id, revision: profile.revision } : null,
    algorithmVersion: profileAlgorithmVersion, thresholdVersion, registrationThresholdVersion: markerlessThresholdVersion };
  let validated;
  try {
    if (profile?.strategy !== 'markerless' || profile.schemaVersion !== 1) throw new TypeError('Unsupported profile.');
    validated = createMarkerlessProfile(profile);
  } catch {
    return { ...header, status: 'retake', registration: { status: 'retake', reasons: ['invalid-profile'] }, items: [] };
  }
  const registration = registerMarkerless(image, validated, options);
  const partial=registration.status==='partial'&&((options.allowPartialKey===true&&['key-review-only','key-provisional-review'].includes(registration.authorization))||(options.allowPartialStudent===true&&registration.authorization==='student-review-only'));
  if (registration.status !== 'registered'&&!partial) return { ...header, status: 'retake', registration, items: [] };
  const gray = toGrayImage(image);
  const items = validated.components.filter(b=>!partial||registration.verifiedRegionIds.includes(b.id)).flatMap(({ id, items }) => {
    const refined = registration.refinedBlocks?.find((block) => block.id === id);
    const read=readBubbleRegions(gray, refined?.matrix ?? registration.pageToSource, items);
    const alternatives=(registration.consensusPoses??[]).map(p=>readBubbleRegions(gray,p.refinedBlocks?.find(b=>b.id===id)?.matrix??p.pageToSource,items));
    return read.map((item,i)=>consensusResponse(item,alternatives.map(a=>a[i])));
  });
  return { ...header, status: partial?'partial':'read', registration, items };
}

// Explicit teacher action converts a partial read into a provisional review record.
export function confirmPartialStudentReview(result,profile){
 const reg=result?.registration;
 if(result?.status!=='partial'||reg?.authorization!=='student-review-only'||result.profile?.id!==profile.id||result.profile?.revision!==profile.revision||!Array.isArray(reg.verifiedRegionIds)||!Array.isArray(result.items))throw Error('Partial scan is not authorized for review.');
 const verified=new Set(reg.verifiedRegionIds),observed=new Map(result.items.map(i=>[i.id,i]));
 const allowed=profile.components.filter(b=>verified.has(b.id)).flatMap(b=>b.items.map(i=>i.id));
 if(!allowed.length||observed.size!==result.items.length||observed.size!==allowed.length||allowed.some(id=>!observed.has(id)))throw Error('Partial observations do not match verified regions.');
 const unreadable=i=>({id:i.id,kind:i.kind,bounds:i.bounds,status:'unreadable',rawText:null,symbol:null,review:true,reasons:['insufficient-region-evidence'],choices:[],...(i.kind==='nr'?{slots:i.slots.map(s=>({id:s.id,status:'unreadable',symbol:null,review:true,reasons:['insufficient-region-evidence'],choices:[]}))}:{})});
 const items=profile.components.flatMap(b=>b.items.map(i=>verified.has(b.id)?observed.get(i.id):unreadable(i)));
 if(items.length===observed.size)throw Error('Partial review requires unresolved regions.');
 return {...result,registration:{...reg,authorization:'teacher-confirmed-partial-review'},items,partialReview:true};
}

// Near-coincident but independently verified registration estimates can
// disagree at a mark boundary. Withhold that response, not the entire sheet.
export function consensusResponse(primary,alternatives){
 if(!alternatives.length)return primary;
 const signature=i=>JSON.stringify([i?.status,i?.rawText,i?.symbol,i?.review,i?.slots?.map(s=>[s.status,s.symbol,s.review])]);
 if(alternatives.every(i=>signature(i)===signature(primary)))return primary;
 return {...primary,status:'ambiguous',rawText:null,symbol:null,review:true,reasons:[...new Set([...(primary.reasons??[]),'registration-consensus'])]};
}

export function readRetriedKeyNr(image,profile,options){
 const result=retryKeyNrRegion(image,profile,options);
 if(result?.status!=='review')return {status:'unresolved',geometry:result?.geometry};
 const block=profile.components.find(b=>b.id===options.blockId);
 return {status:'review',geometry:result.geometry,items:readBubbleRegions(toGrayImage(image),result.matrix,block.items)};
}
