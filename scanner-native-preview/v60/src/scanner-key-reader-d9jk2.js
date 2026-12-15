import { observeBubble, readBubbleRegions, thresholds, readScannerNumerical, readScannerNumericalJoint, compareNrJoint, compareNrAblation, readNrEnsemble, arbitrateNrReadings, compareNrEnsemble, readKeyNrRefined, selectRefinedNrKey, readKeyNrPythonControl, recoverKeyNrMask, selectLeadingNrKey } from './marks-d9jk2.js';
import { toGrayImage } from './omr-image.js';

const groups=i=>i.kind==='mc'?[i.choices]:i.slots.map(s=>s.choices);
const valid=p=>p&&[p.x,p.y,p.radius].every(Number.isFinite)&&p.radius>0;
const signature=i=>JSON.stringify([i.kind,groups(i).map(g=>g.map(c=>c.symbol))]);
const unresolved=(reason,details={})=>({status:'unresolved',reason,...details});

// MC uses its own local ink evidence; a clean reference is supplementary. NR retains reference calibration.
// Its positions do not determine the sampling locations on the key.
// An independently recovered key is never automatically authorized.
// Empty MC rings have no printed digit: never subtract a potentially marked student ring.
// A genuinely low-ink reference is a comparison control, not a prerequisite.
export function readScannerMcKey(key,source,{keyGray,keyMatrix,blankGray,blankMatrix,observe=observeBubble,read=readBubbleRegions}){
 const choices=key.choices.map(({blankInk:_,...c})=>c);
 const [raw]=read(keyGray,keyMatrix,[{...key,choices}]);
 const baselines=blankGray&&blankMatrix?source.map(({blankInk:_,...c})=>observe(blankGray,blankMatrix,c)):[];
 const clean=baselines.length===choices.length&&baselines.every(b=>b.quality?.usable&&Number.isFinite(b.score)&&b.score>=0&&b.score<=thresholds.maximumBlankFill);
 let reference=null;
 if(clean){
  [reference]=read(keyGray,keyMatrix,[{...key,choices:choices.map((c,k)=>({...c,blankInk:baselines[k].score}))}]);
 }
 const conflict=!!reference&&!raw.review&&!reference.review&&(raw.status!==reference.status||raw.rawText!==reference.rawText);
 const result=conflict?{...raw,status:'ambiguous',symbol:null,rawText:null,review:true,reasons:['mc-reference-disagreement']}:raw;
 return {...result,geometryInferred:choices.some(c=>c.provenance==='fitted'),mcReferenceTrace:{clean,conflict,referenceReview:reference?.review===true,independentReview:raw.review===true,independentSingle:raw.status==='single'&&!raw.review}};
}

// A verified independent numerical proposal may populate the teacher-confirmed key.
// Disagreement between decisive readings always requires explicit review.
export function selectScannerNrKey(independent,legacy,geometryInferred=false){
 const available=independent?.nrIndependentTrace?.available===true;
 const a=available&&!independent.review,b=!legacy.review;
 const agree=a&&b&&independent.status===legacy.status&&independent.rawText===legacy.rawText;
 const conflict=a&&b&&!agree;
 const trace={available,independentReview:!a,legacyReview:!b,agree,conflict,independentOnly:a&&!b,legacyOnly:!a&&b};
 let selected=available?independent:legacy;
 if(conflict)selected={...independent,status:'ambiguous',rawText:null,review:true,reasons:['nr-engine-disagreement']};
 return {...selected,geometryInferred,nrIndependentTrace:trace};
}

// Keep the D9k one-pass reader and reference-based legacy as separate controls.
export function selectJointNrKey(joint,onePass,legacy,geometryInferred=false){
 const prior=selectScannerNrKey(onePass,legacy,geometryInferred);
 const trace=compareNrJoint(joint,onePass),legacyTrace=compareNrJoint(joint,legacy);
 let selected=prior;
 const decisive=trace.available&&!joint.review;
 if(joint?.status==='multiple'&&joint.nrJointTrace?.converged)selected={...joint,rawText:null,review:true};
 else if(trace.conflict||legacyTrace.conflict||trace.initialConflict)selected={...joint,status:'ambiguous',rawText:null,review:true,reasons:['nr-engine-disagreement']};
 else if(decisive)selected=joint;
 return {...selected,geometryInferred,nrIndependentTrace:prior.nrIndependentTrace,nrJoint:trace,nrJointLegacy:legacyTrace};
}

export function readIndependentKey({profile,geometry,keyGray,keyMatrix,blankGray,blankMatrix,observe=observeBubble,read=readBubbleRegions,nrWitnessBank=[]}){
 if(geometry?.authorization!=='geometry-proposal-only'||!keyMatrix)return unresolved('missing-key-geometry');
 const expected=profile.components.flatMap(b=>b.items);
 const proposed=[];
 for(const kind of ['mc','nr']){
  const result=geometry[kind],required=expected.some(i=>i.kind===kind);
  if(!required){if(result?.blocks?.length)return unresolved('unexpected-key-block');continue;}
  if(result?.status!=='review'||result.authorization!=='geometry-proposal-only')return unresolved(result?.reason??'unverified-key-geometry',{kind});
  proposed.push(...result.blocks.flatMap(b=>b.items));
 }
 const map=new Map(proposed.map(i=>[i.id,i]));
 if(map.size!==proposed.length||map.size!==expected.length||new Set(expected.map(i=>i.id)).size!==expected.length||
    expected.some(i=>!map.has(i.id)))return unresolved('key-question-mismatch');
 const all=proposed.flatMap(i=>groups(i).flat());
 if(all.some(p=>!valid(p)||!['measured','fitted'].includes(p.provenance)))return unresolved('invalid-key-bubble');
 if(all.some((a,i)=>all.slice(i+1).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<=a.radius+b.radius)))return unresolved('overlapping-key-bubbles');
 const nrItems=proposed.filter(i=>i.kind==='nr');
 const numerical=new Map(readScannerNumerical(keyGray,keyMatrix,nrItems).map(i=>[i.id,i]));
 const joint=new Map(readScannerNumericalJoint(keyGray,keyMatrix,nrItems).map(i=>[i.id,i]));
 const ablations=compareNrAblation(keyGray,keyMatrix,nrItems,[...numerical.values()]);
 const ensembles=readNrEnsemble(keyGray,keyMatrix,nrItems,[...numerical.values()],nrWitnessBank);
 const refined=readKeyNrRefined(keyGray,keyMatrix,nrItems,nrWitnessBank);
 const selective=readKeyNrRefined(keyGray,keyMatrix,nrItems,nrWitnessBank,{selective:true});
 const recovered=recoverKeyNrMask(keyGray,keyMatrix,nrItems,selective,nrWitnessBank);
 const python=new Map(readKeyNrPythonControl(keyGray,keyMatrix,nrItems).map(r=>[r.id,r]));
 const items=expected.map(item=>{
  const key=map.get(item.id);
  if(signature(item)!==signature(key))return {id:item.id,kind:item.kind,status:'unreadable',review:true,rawText:null,reasons:['key-symbol-mismatch']};
  const sourceGroups=groups(item),targetGroups=groups(key);
  if(item.kind==='mc'&&key.manualIdentity)return {id:item.id,kind:'mc',status:'unreadable',review:true,rawText:null,manualIdentity:true,reasons:['verify-printed-number']};
  if(item.kind==='mc')return readScannerMcKey(key,sourceGroups[0],{keyGray,keyMatrix,blankGray,blankMatrix,observe,read});
  let unsafe=false;
  const calibrated=targetGroups.map((target,j)=>target.map((c,k)=>{
   const {blankInk:ignored,...source}=sourceGroups[j][k];
   const baseline=blankGray&&blankMatrix?observe(blankGray,blankMatrix,source):null;
   // A dark or unsupported reference is not a trusted blank. Do not
   // subtract potentially filled student ink or invent a missing baseline.
   if(!baseline?.quality?.usable||!Number.isFinite(baseline.score)||baseline.score<0||baseline.score>.55){unsafe=true;return c;}
   return {...c,blankInk:baseline.score};
  }));
  const legacy=unsafe?{id:item.id,kind:item.kind,status:'unreadable',review:true,rawText:null,reasons:['unreliable-blank-baseline']}:read(keyGray,keyMatrix,[{...key,slots:key.slots.map((s,j)=>({...s,choices:calibrated[j]}))}])[0];
  const prior=selectJointNrKey(joint.get(item.id),numerical.get(item.id),legacy,targetGroups.flat().some(c=>c.provenance==='fitted'));
  const e=ensembles.get(item.id);
  const guarded=arbitrateNrReadings([numerical.get(item.id),e?.margin,e?.cross,joint.get(item.id),legacy]);
  const selected=guarded.nrEnsembleTrace.multiple||guarded.nrEnsembleTrace.conflict||(!guarded.review&&guarded.status==='single')?guarded:prior;
  const f=refined.get(item.id),h=selective.get(item.id),p=python.get(item.id);
  const v5=selectRefinedNrKey(selected,f),v6=selectRefinedNrKey(v5,h),leading=recovered.get(item.id);
  const lead=selectLeadingNrKey(leading,[numerical.get(item.id),joint.get(item.id),e?.margin,e?.cross,legacy,f?.mask,h?.mask,p]);
  // Preserve the qualified prior fallback only when the leading reader
  // abstains and its actual bubble states do not contradict the prior.
  const compatiblePrior=!v6.review&&v6.status==='single'&&typeof v6.rawText==='string'&&leading?.slots?.every((slot,j)=>slot.choices.every(c=>c.state!=='filled'||c.symbol===v6.rawText[j])&&slot.choices.every(c=>c.symbol!==v6.rawText[j]||c.state!=='unfilled'));
  const choice=lead?.nrKeyProposalTrace?.primaryMultiple||lead?.provisionalText||lead&&!lead.review?lead:compatiblePrior?v6:lead??v6;
  const nrAudit={grid:targetGroups.map(g=>g.map(c=>c.symbol)),margin:e?.margin,legacy,onePass:numerical.get(item.id),joint:joint.get(item.id),cross:e?.cross,strictMask:f?.mask,selectiveMask:h?.mask,selectiveScalar:h?.one,pythonControl:p,recoveredMask:leading,final:choice};
  return {...choice,nrAudit,nrKeyRecovery:leading?.nrRecoveryTrace,nrKeyRecoveredMask:compareNrJoint(leading,h?.mask),nrKeyProposal:lead?.nrKeyProposalTrace,nrKeySelectiveMeasurement:h?.trace,nrKeySelective:compareNrEnsemble(h?.selected,v5),nrKeySelectiveMask:compareNrJoint(h?.mask,numerical.get(item.id)),nrKeyMeasurement:f?.trace,nrKeyRefined:compareNrEnsemble(f?.selected,selected),nrKeyMask:compareNrJoint(f?.mask,numerical.get(item.id)),geometryInferred:prior.geometryInferred,nrIndependentTrace:prior.nrIndependentTrace,nrJoint:prior.nrJoint,nrJointLegacy:prior.nrJointLegacy,nrCross:e?.crossTrace,nrEnsembleLocal:e?.localTrace,nrEnsembleCross:compareNrEnsemble(guarded,numerical.get(item.id)),nrAblations:ablations.get(item.id)??{}};

 });
 // Symbol contradictions are structural failures, not editable mark readings.
 if(items.some(i=>i.reasons?.includes('key-symbol-mismatch')))return unresolved('key-symbol-mismatch');
 return {status:'review',authorization:'teacher-key-confirmation-required',items};
}
export function readIndependentScannerImage(profile,geometry,keyImage,keyMatrix,blankImage,blankMatrix,nrWitnessBank=[]){
 return readIndependentKey({profile,geometry,keyGray:toGrayImage(keyImage),keyMatrix,blankGray:toGrayImage(blankImage),blankMatrix,nrWitnessBank});
}

// Only explicit teacher-confirmed complete answers can leave the recovery path.
export function validateConfirmedKey(template,answers,normalize){
 if(!answers||typeof answers!=='object'||Array.isArray(answers))throw Error('The recovered key was not confirmed.');
 const ids=new Set(template.items.map(i=>i.id));
 if(ids.size!==template.items.length||Object.keys(answers).length!==ids.size||Object.keys(answers).some(id=>!ids.has(id))||
    template.items.some(i=>!Object.hasOwn(answers,i.id)||normalize(i,answers[i.id]).status!=='valid'))throw Error('Confirm a valid answer for every question before marking.');
 return Object.fromEntries(template.items.map(i=>[i.id,answers[i.id]]));
}

// Research only. Never expose partial answers to confirmation or grading.
export function measurePartialKey(profile,geometry,read){
 const counts={};
 if(geometry?.authorization!=='geometry-proposal-only')return counts;
 for(const kind of ['mc','nr']){
  const components=profile.components.filter(b=>b.kind===kind);
  const part=geometry[kind]?.status==='review'?geometry[kind]:kind==='nr'?geometry.researchNr:null;
  if(!components.length||part?.status!=='review'||part.authorization!=='geometry-proposal-only')continue;
  try{
   const result=read({...profile,components},{authorization:geometry.authorization,[kind]:part});
   if(result.status!=='review'){counts[kind+'Failed']=1;continue;}
   const n=result.items.length;
   const single=result.items.filter(i=>i.status==='single'&&!i.review).length;
   counts[kind+'Items']=n;
   counts[kind+'Single']=single;
   counts[kind+'Review']=n-single;
  }catch{counts[kind+'Failed']=1;}
 }
 return counts;
}
