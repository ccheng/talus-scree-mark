import {compareQuestionIds} from './discovery-numbering.js';
// Key import uses the same fail-closed reader as completed sheets.
const reasonText={
 'cp29-reference-required':'CP29 needs the enrolled blank for this exact revision. Revise the template using the blank.',
 'cp29-engine-error':'CP29 could not safely read this photograph.',
 'cp29-mapping-error':'The response mapping does not match the confirmed template.',
 'displaced-row':'A printed row does not align with the blank.',
 'unobserved-geometry':'Required response outlines could not be verified.',
 'printed-content':'Printed content differs from the confirmed blank.',
 'outside-response-print':'Printing above or below the response area differs from the blank.',
 'missing-print':'Required printed content is missing or unclear.',
 'structural-symbolic-contradiction':'Printed NR structure or digit labels contradict the blank.',
 'insufficient-enrollment':'Insufficient distinct blank evidence.',
 'invalid-profile':'The saved assessment template is invalid. Reopen its setup.',
 'batch-not-confirmed':'The selected assessment does not match this read request.',
 'page-corners':'The four page corners could not be located reliably.',
 'mirrored-registration':'The photograph appears mirrored or the corners are in the wrong order.',
 'ambiguous-orientation':'The page orientation could not be established.',
 'response-geometry':'Some expected bubble outlines or spacing did not match.',
 'printed-symbol-conflict':'Printed digit identity disagrees with the template or needs review.',
 'printed-landmark-conflict':'Printed layout landmarks disagree with the template.',
 'clipped-content':'Required response regions extend outside the photograph.',
 'multiple-sheets':'More than one possible answer sheet was detected.'
};
export function describeKeyRegistration(observation,profile){
 const r=observation?.registration??{},d=r.diagnostics??{};
 const labels=id=>profile.components.find(b=>b.id===id)?.items.map(i=>i.id).join(', ')??id;
 const failures=(r.geometry?.blocks??d.responseGeometry?.blocks??[]).filter(b=>!b.verified).sort((a,b)=>compareQuestionIds(labels(a.id),labels(b.id)));
 const details=failures.map(b=>{
  const issues=[b.missingRows&&b.missingRows+' missing row(s)',b.missingSlots&&b.missingSlots+' missing NR column(s)',b.missingColumns&&b.missingColumns+' missing MC choice column(s)',b.extraRows&&b.extraRows+' unexpected row(s)',b.spacingMismatch&&'spacing mismatch',b.relocatedChoices&&b.relocatedChoices+' displaced bubble(s)'].filter(Boolean);
  return labels(b.id)+': '+b.supported+'/'+b.checked+' outlines supported'+(issues.length?' — '+issues.join(', '):'')+'.';
 });
 for(const {questions,rows} of d.cp29Outlines??[]){
  if(!questions.length)continue;
  const label=questions.join(', ');
  const measurements=rows.filter(row=>row.expected>0).map(row=>
   'row '+row.row+' ('+(row.verified??0)+' of '+row.expected+' outlines verified'+(row.displaced?', shifted':'')+')');
  details.push(label+': '+(measurements.length?measurements.join('; '):'response alignment could not be verified')+'.');
 }
 for(const b of d.semanticIdentity?.blocks??[])if(['incompatible','uncertain'].includes(b.status))details.push(labels(b.id)+': '+b.status+' printed digit evidence.');
 for(const b of d.localNrRecovery?.proposals??[])details.push(labels(b.id)+': a local offset was found but is not authorized for grading.');
 if(d.progressiveKey&&!d.progressiveKey.ids?.length)details.push('Other responses withheld: '+d.progressiveKey.reason+'.');
 if(d.progressiveKey?.conflictingRival)details.push('Other responses withheld: competing content alignment remains unresolved.');
 if(d.cornerHypotheses)details.unshift('Corner hypotheses: manual '+d.cornerHypotheses.manual.supported+' outlines, automatic '+d.cornerHypotheses.automatic.supported+'; using '+d.cornerHypotheses.selected+'.');
 if(d.bestAttempt)details.unshift('Best content alignment: '+d.bestAttempt.geometry.supported+'/'+d.bestAttempt.geometry.checked+' supported outlines. The highlighted positions are a proposal, not accepted answers.');
 return {bestAttempt:d.bestAttempt,message:(r.reasons??[]).map(x=>reasonText[x]??'Registration failed ('+x+').').join(' ')||'The image could not be registered.',details,canSetCorners:r.canSetCorners===true,corners:d.pagePose?.corners??r.corners??[]};
}
export function validKeyCorners(points,width,height){
 if(!Array.isArray(points)||points.length!==4||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>=width||p.y>=height))return false;
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
 return points.every((p,i)=>cross(p,points[(i+1)%4],points[(i+2)%4])>0);
}
