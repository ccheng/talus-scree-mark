// Research-only provider diagnostics; no acceptance policy.
function tracePoseProviders(f,api,models,truth,summarize){
 const observations=[],wrapped={...api,shadowMatch:(...a)=>{const q=api.shadowMatch(...a);observations.push(q?.continuous?{peak:q.continuous.peak,margin:q.continuous.peakMargin,x:q.continuous.x,y:q.continuous.y,boundary:q.continuous.boundary,ambiguous:q.continuous.ambiguous,legacyAccepted:!!q.legacy}:null);return q;}};
 const s=api.translationEvidence(wrapped,()=>f,0,f.family,f.condition,null),valid=observations.filter(Boolean),med=a=>{const z=[...a].sort((x,y)=>x-y);return z.length?z[Math.floor(z.length/2)]:null};
 const qualities={enrolled:s.siteCount,observed:valid.length,legacyAccepted:valid.filter(q=>q.legacyAccepted).length,medianPeak:med(valid.map(q=>q.peak)),medianMargin:med(valid.map(q=>q.margin)),boundary:valid.filter(q=>q.boundary).length,ambiguous:valid.filter(q=>q.ambiguous).length};
 const j=summarize(s,models.joint,truth),r=summarize(s,models.ring,truth);
 return {qualities,joint:j,ring:r,meanDisagreement:Math.hypot(j.mean[0]-r.mean[0],j.mean[1]-r.mean[1]),observations};
}
export {tracePoseProviders};
