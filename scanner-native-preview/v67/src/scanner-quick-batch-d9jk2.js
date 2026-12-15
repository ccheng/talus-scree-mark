import {blockSites,probeRows,rowSites} from './scanner-pixel-view.js';
import {sampleSites} from './scanner-pixel-export.js';
import {shadowLayout} from './scanner-research-v56.js';
import {rejectedStudentCounts} from './scanner-shadow-v55.js';
import {integrateV49} from './scanner-integration-v49.js';
import {projectV48,attachV48} from './scanner-template-v48.js';
import {attachQualifiedKeySuggestions} from './scanner-key-review.js';
import { validateStudentNrReference, auditStudentNrPage, attachHandwritingShadow, attachV40Integrated, summarizeRectHandFailure, multipleMarkSuggestion, summarizeV43Boundary, summarizeV44Strip, geometryReviewSuggestion, summarizeV45Fusion, summarizeV46Fusion } from './scanner-nr-reference-audit.js';
import { collectScannerNrWitnesses, auditConfirmedNr } from './marks-d9jk2.js';
import { toGrayImage, grayAt } from './omr-image.js';
import { proposedWritingBoxes } from './completed-handwriting.js';
import { requestCandidate, serializeImage } from './cp29/local-d9jk2.js';
import { gradeScan, normalizeAnswer, templateSnapshot } from './grading.js';
import {attachBatchEvidence} from './scanner-bubble-audit.js';
import {startGlyphResearch,runSyntheticGlyphResearch,runPageGlyphResearch,readPageTinyHandwriting,auditKeyHandwriting,freezeKeyMultimodal,auditKeyMultimodal,inspectKeyRivals,freezeUnknownKeySites,auditUnknownKeySites,summarizeUnknownKeyV41,summarizeKeyHandVeto} from './scanner-glyph-ocr-client-v19.js';
import {buildApertureGeometry,collectAperturePage,attachApertureShadow,apertureSyntheticControls} from './scanner-aperture-shadow-v20.js';
import {attachHierarchicalShadow} from './scanner-aperture-hierarchy-v21.js';
import {attachV22Shadow} from './scanner-aperture-v22.js';
import {recoverV22Acquisition} from './scanner-acquisition-v22.js';
import {prepareRecoveryObservation} from './scanner-observability-v24.js';
import {attachV24Variance} from './scanner-variance-v24.js';
import {attachV25Convergence,blindKeyProposals,auditBlindKey} from './scanner-convergence-v25.js';
import {recoverV25Geometry,attachV25Geometry} from './scanner-geometry-v25.js';
import {attachV26Integrated} from './scanner-integration-v26.js';
import {attachV27Integrated} from './scanner-integration-v27.js';
import {recoverV27Geometry,attachV27Geometry} from './scanner-geometry-v27.js';
import {collectKeyCoreSites,blindV27Key,auditV27Key} from './scanner-key-v27.js';
import {collectV28StudentTransfer,collectV28KeyTransfer,blindV28Key,auditV28Key,auditV42Transfer,auditV42TransferTruth} from './scanner-key-v28.js';
import {recoverV28Sites,attachV28Students,v43WidePrediction,attachV43Geometry,v45GridPrediction,v46EdgePrediction,qualifyV46Envelope,collectV47Geometry,predictV47Peer,validateV47Transfer} from './scanner-student-v28.js';
import {blindV26Key,auditV26Key} from './scanner-key-v26.js';
import {compareRepeatRows,profileGeometrySummary} from './scanner-reproducibility-v26.js';
import {collectPythonKeySites,collectPythonRegisteredKeySites,calibratePythonKey,collectPythonStudentSites,attachPythonStudentShadow,auditPythonKeyHeldOut} from './scanner-python-method-v24.js';
import {measureKeyShadow,auditKeyShadow} from './scanner-key-aperture-v22.js';
import { pageTransform } from './markerless-registration.js';
import { importPdfSheet, isPdf, openPdf } from './pdf-input.js';
import { discoverScannerProfile } from './scanner-layout.js';
import { deriveScannerReference } from './scanner-reference.js';
import {reconstructAffineScannerReference,geometryCorners,holdoutIndices,shouldSelectAffine,retryableRegistration,printOnlyFailure,alternativeReferencePlan} from './scanner-affine-reference-v16.js';
import { inspectScannerKeyGeometry } from './scanner-key-inspection.js';
import { measurePartialKey, readIndependentScannerImage, validateConfirmedKey } from './scanner-key-reader-d9jk2.js';
import { scannerPageRows,alignMarkedScannerPages,scannerPageFit } from './scanner-marked-consensus.js';
import { refineScannerReference } from './scanner-guided-reference.js';
import {reviewScannerRows} from './scanner-row-review.js';
import {searchUnresolvedScannerRings} from './scanner-targeted-ring.js';
import {readScannerSemantics} from './scanner-ocr.js';
import {reconstructPhotometricReference} from './scanner-photometric-reference.js';
import {applyAffine} from './scanner-grid-fit.js';
import {invertProjective,project} from './projective.js';
import {fitSuppliedBlank,warpSuppliedBlank,validateSuppliedBlank,blankConsensusWitness} from './scanner-supplied-blank.js';

async function probeDiscoveryFailure(pdf,blank,signal,progress,diagnostics){
  if(!diagnostics)return;
  const run=async (image,label,variant)=>{
    signal.throwIfAborted();
    progress('Collecting private scanner diagnostics: '+label+'…');
    try{
      const result=await requestCandidate('probe-scanner-mc',{image:serializeImage(image),corners:image.pdfCorners,variant},signal);
      diagnostics.probe(label,'ok',result.mc,result.scale,result.basis,result.marked);
    }catch(error){signal.throwIfAborted();diagnostics.probe(label,'unavailable');}
  };
  await run(blank,'reference-native','native');
  await run(blank,'reference-letter-prior','letter-prior');
  let first;
  try{first=await pdf.render(1);}catch(error){signal.throwIfAborted();diagnostics.probe('first-native','unavailable');diagnostics.probe('first-marked-native','unavailable');return;}
  await run(first,'first-native','native');
  await run(first,'first-marked-native','marked-native');
}
async function discoverMarkedPages(pdf,signal,progress,diagnostics,research=false,pixelRecords=null){
  const trial=[];let bytes=0;
  const count=Math.min(5,pdf.count),samples=[];
  let page;
  for(let i=0;i<count;i++){
    signal.throwIfAborted();
    const index=count===1?1:1+Math.round(i*(pdf.count-1)/(count-1));
    progress('Finding response geometry on student sample '+(i+1)+' of '+count+'…');
    try{
      const image=await pdf.render(index);
      if(!page){if(index!==1)break;page=image.pdfPage;diagnostics?.pages(null,image);}
      if(!page||!image.pdfPage||Math.abs(image.pdfPage.width-page.width)>.1||Math.abs(image.pdfPage.height-page.height)>.1)continue;
      const result=await requestCandidate('probe-scanner-mc',{image:serializeImage(image),corners:image.pdfCorners,variant:'marked-native'},signal);
      if(result.bands)diagnostics?.fullPage?.({bands:result.bands});
      samples.push({index,rows:scannerPageRows(result),rings:result.mc.outlines.map(([x,y,radius])=>({x:x/result.scale,y:y/result.scale,radius:radius/result.scale}))});
      if(pixelRecords)pixelRecords.set(index,{mode:'Discovery',sites:rowSites(image,samples.at(-1).rows)});
      if(research&&diagnostics?.v56&&page.height>page.width){
        try{
          const matrix=pageTransform(page,image.pdfCorners);
          bytes+=image.width*image.height;
          if(matrix&&bytes<=16*1024*1024)trial.push({...samples.at(-1),gray:toGrayImage(image),toPixels:matrix});
        }catch{diagnostics.v56({sampleError:1});}
      }
      if(index===1&&diagnostics){
        try{const repeat=await requestCandidate('probe-scanner-mc',{image:serializeImage(image),corners:image.pdfCorners,variant:'marked-native'},signal);diagnostics.v26Repeat(compareRepeatRows(samples[0].rows,scannerPageRows(repeat)));}
        catch(error){signal.throwIfAborted();diagnostics.v26Failure('repeat-discovery');}
      }
    }catch(error){signal.throwIfAborted();if(page?.height>page?.width){diagnostics?.fullPage?.({probeFailures:1});continue;}if(index===1)break;}
  }
  // Preserve page-one coordinates for grading. A later reference may only
  // contribute research counts when page one could not be sampled.
  if(samples.length&&samples[0].index!==1){
    const research=alignMarkedScannerPages(samples.map((s,i)=>({...s,index:i+1})),page);
    diagnostics?.fullPage?.({alternateAligned:research.length});
  }
  if(research&&diagnostics?.v56&&page?.height>page?.width){
    try{
      diagnostics.v56(trial.length===samples.length&&trial.length>=3?
        shadowLayout(trial,page,diagnostics):{skipped:1});
    }catch{diagnostics.v56({trialError:1});}
    trial.length=0;
  }
  const aligned=page?alignMarkedScannerPages(samples,page):[];
  diagnostics?.markedPages({sampled:count,detected:samples.length,aligned:aligned.length,rows:samples.map(s=>s.rows.length),fitRms:aligned.slice(1).map(s=>s.heldOutRms)});
  return aligned;
}
async function extendPhotometricSamples(pdf,aligned,profile,signal,progress){
 if(aligned.length<3)return aligned;
 const a=aligned[0],out=[...aligned],count=Math.min(12,pdf.count),seen=new Set(aligned.map(s=>s.index));
 const indices=[...new Set(Array.from({length:count},(_,i)=>1+Math.round(i*(pdf.count-1)/Math.max(1,count-1))))];
 for(const index of indices){
  if(seen.has(index)||out.length>=12)continue;
  signal.throwIfAborted();progress('Checking an additional reference sample…');
  try{
   const image=await pdf.render(index);
   if(Math.abs(image.pdfPage.width-profile.page.width)>.1||Math.abs(image.pdfPage.height-profile.page.height)>.1)continue;
   const result=await requestCandidate('probe-scanner-mc',{image:serializeImage(image),corners:image.pdfCorners,variant:'marked-native'},signal);
   const rows=scannerPageRows(result),fit=scannerPageFit(a.rows,rows,profile.page),inverse=fit&&invertProjective(fit.matrix);
   if(!inverse)continue;
   const radiusScale=Math.sqrt(Math.abs(fit.matrix[0]*fit.matrix[4]-fit.matrix[1]*fit.matrix[3]));
   out.push({index,...fit,rings:result.mc.outlines.map(([x,y,r])=>({...applyAffine(inverse,{x:x/result.scale,y:y/result.scale}),radius:r/result.scale/radiusScale}))});
  }catch(error){signal.throwIfAborted();}
 }
 return out;
}
import {compareReferenceReadings,compareNumericalGeometry} from './scanner-reference-comparison.js';
import {pagePsaProposals} from './psa-nr-discovery.js';

export async function markTwoPdfs(keyFile, stackFile, signal, progress, confirmRecoveredKey, diagnostics, blankFile=null, chooseBlankFallback=null, nrReference=null,{pixelRecords=null,integratedNr=true,onInkInspection=null,research=!!nrReference}={}) {
  const started=performance.now();let confirmationMs=0,checkpoint=started;
  const elapsed=stage=>{const now=performance.now()-confirmationMs;diagnostics?.v48Timing?.(stage,now-checkpoint);checkpoint=now;};
  let grayKey=null;
  const keyGray=()=>grayKey??=toGrayImage(keyImage);
  if (!isPdf(keyFile) || !isPdf(stackFile)) throw new Error('Choose PDF files for the key and student stack.');
  diagnostics?.suppliedBlank({status:blankFile?'selected':'not-supplied'});
  progress('Opening the answer key and student stack…');
  diagnostics?.stage('opening');
  const keyImage = await importPdfSheet(keyFile, signal);
  diagnostics?.pages(keyImage,null);
  const pdf = await openPdf(stackFile, signal);
  let glyphJob=null,centerJob=null,researchJob=null;
  try {
    elapsed('opening');diagnostics?.stage('marked-discovery');
    let keyRows=[];
    if(keyImage.pdfPage.height>keyImage.pdfPage.width){
      progress('Locating printed rows on the key…');
      try{keyRows=await probeRows(keyImage,signal);
       if(pixelRecords)pixelRecords.set(0,{mode:'Key discovery',sites:rowSites(keyImage,keyRows)});
       diagnostics?.v59?.({keyRows:keyRows.length});}
      catch{signal.throwIfAborted();diagnostics?.v59?.({keyProbeError:1});}
    }
    const markedPages=await discoverMarkedPages(pdf,signal,progress,diagnostics,true,pixelRecords);
    let blank,supplied=null,profile,page,reference,envelope,controlReference=null,controlEnvelope=null,read,readStudent,batch;
    // Keep the open PDFs and original student evidence across a fallback.
    for(;;){
    try{
    supplied=null;controlReference=null;controlEnvelope=null;
    let affineBootstrap=false,affineSelected=false,printAlternative=null,printAlternativeTried=false;
    if(blankFile){
      diagnostics?.stage('supplied-blank');
      progress('Registering the supplied blank student form…');
      const reject=(reason,stats={})=>{diagnostics?.suppliedBlank({status:'rejected',reason,...stats});const error=new Error('The supplied blank could not be verified ('+reason+').');error.blankReason=reason;throw error;};
      let source;
      if(!isPdf(blankFile))reject('blank-pdf-unreadable');
      try{source=await importPdfSheet(blankFile,signal);}catch(error){signal.throwIfAborted();reject('blank-pdf-unreadable');}
      const student=await pdf.render(1);diagnostics?.pages(null,student);
      const probe=async image=>scannerPageRows(await requestCandidate('probe-scanner-mc',{image:serializeImage(image),corners:image.pdfCorners,variant:'marked-native'},signal));
      let rows,anchor;
      try{rows=await probe(source);anchor=markedPages[0]?.rows??await probe(student);}catch(error){signal.throwIfAborted();reject('blank-landmarks-unavailable');}
      const fit=fitSuppliedBlank(anchor,rows,student.pdfPage,source.pdfPage);
      diagnostics?.suppliedBlank({status:fit.status,reason:fit.reason,...fit.stats});
      if(fit.status==='rejected')reject(fit.reason,fit.stats);
      blank=warpSuppliedBlank(source,student,fit.matrix);
      if(!blank)reject('blank-invalid-frame',fit.stats);
      supplied={rows,fit,reject};
    }else{
      diagnostics?.stage('reconstruction');
      try{blank=await deriveScannerReference(pdf,signal,(index,count)=>progress('Aligning student sample '+index+' of '+count+'…'),diagnostics);}
      catch(error){
        signal.throwIfAborted();if(error?.scannerCode!=='translation-reference-unmatched')throw error;
        const rebuilt=await reconstructAffineScannerReference(pdf,markedPages,signal,(i,n)=>progress('Rebuilding reference with native geometry '+i+' of '+n+'…'));
        if(!rebuilt||holdoutIndices(pdf.count,markedPages).length<2)throw error;
        blank=rebuilt.image;affineBootstrap=true;diagnostics?.referenceBootstrap({samples:rebuilt.used});
      }
    }
    page = blank.pdfPage;
    if (!page) throw new Error('The scanner reference is missing its PDF page dimensions.');
    progress('Finding the student response layout…');
    elapsed('sampling');diagnostics?.stage('discovery');
    try{profile=await discoverScannerProfile(blank,page,blank.pdfCorners,signal,diagnostics,pdf.count===1?undefined:markedPages,async(consensus,reviewSignal)=>{
      progress('Check the remaining MC rows…');
      return reviewScannerRows(consensus,await pdf.render(1),reviewSignal);
    },async(aligned,consensus,searchSignal)=>{
      progress('Checking missing bubble outlines on aligned student pages…');
      return searchUnresolvedScannerRings(pdf,aligned,consensus,searchSignal,diagnostics);
    },async(consensus,ocrSignal)=>readScannerSemantics(await pdf.render(1),consensus,ocrSignal,progress,diagnostics),supplied?blankConsensusWitness(supplied.rows,supplied.fit,blank):[],supplied?null:pdf,keyRows);}
    catch(error){
      signal.throwIfAborted();if(error?.name==='AbortError')throw error;diagnostics?.fail(error.scannerCode??'unclassified');
      if(supplied)supplied.reject('blank-layout-unverified',supplied.fit.stats);
      await probeDiscoveryFailure(pdf,blank,signal,progress,diagnostics);
      throw error;
    }
    if(supplied){
      diagnostics?.stage('supplied-blank');
      const check=validateSuppliedBlank(profile,blank,supplied.rows,supplied.fit.matrix);
      const stats={...supplied.fit.stats,...check.stats};
      if(check.status!=='verified')supplied.reject(check.reason,stats);
      supplied.stats=stats;diagnostics?.suppliedBlank({status:'geometry-verified',...stats});
    }
    elapsed('discovery');diagnostics?.stage('guided-reference');
    progress(supplied?'Using the supplied blank reference…':'Refining the reference around verified MC geometry…');
    let controlBlank=blank;
    if(!supplied){
    blank=await refineScannerReference(pdf,blank,profile,markedPages,signal,diagnostics);
    controlBlank=blank;
    const photometricSamples=await extendPhotometricSamples(pdf,markedPages,profile,signal,progress);
    try{blank=await reconstructPhotometricReference(pdf,blank,profile,photometricSamples,signal,progress,diagnostics);}
    catch(error){signal.throwIfAborted();diagnostics?.photometric({status:'unavailable'});blank=controlBlank;}
    }
    elapsed('reference');diagnostics?.stage('enrollment');
    progress('Verifying the student response layout…');
    const makeReference=image=>({image:serializeImage(image),corners:image.pdfCorners,matrix:pageTransform(page,image.pdfCorners)});
    reference=makeReference(blank);
    try{envelope=await requestCandidate('enroll-scanner-profile',{profile,reference,nativePage:page},signal);diagnostics?.referenceEnrollment(supplied?'supplied':blank!==controlBlank?'photometric':'control');}
    catch(error){
      signal.throwIfAborted();if(supplied)supplied.reject('blank-enrollment-failed',supplied.stats);if(blank===controlBlank)throw error;
      blank=controlBlank;reference=makeReference(blank);diagnostics?.referenceEnrollment('fallback-control');
      envelope=await requestCandidate('enroll-scanner-profile',{profile,reference,nativePage:page},signal);
    }
    batch = { profileId: profile.id, revision: profile.revision };
    read = (image, type, options, model=envelope) => requestCandidate(type, {
      profile, envelope:model, image: serializeImage(image), nativePage: page,
      options: { batch, corners: image.pdfCorners, scannerPdf: true, ...options },
    }, signal);
    // A native pose is only a proposal: run the same full CP29 gate again.
    // Per-attempt, identical PDF page and dimensions only. Never cache a
    // registration outcome. Every retry still runs the full profile checks.
    const poseCache=new Map(),failedPose=new WeakMap();
    readStudent=async(image,options,model=envelope,kind='student')=>{
      const first=await read(image,'read-profile',options,model);diagnostics?.registrationTrial(kind==='student'?'student-primary':kind,first);
      if(!retryableRegistration(first)||supplied||!markedPages[0]?.rows)return first;
      try{
        const index=options.scannerPageIndex;
        const cacheKey=Number.isSafeInteger(index)&&index>0?JSON.stringify([index,image.width,image.height,image.pdfCorners]):null;
        let corners=poseCache.get(cacheKey);
        if(corners)diagnostics?.v49Integration?.({poseReused:1});
        else{
          const native=await requestCandidate('probe-scanner-mc',{image:serializeImage(image),corners:image.pdfCorners,variant:'marked-native'},signal);
          const fit=scannerPageFit(markedPages[0].rows,scannerPageRows(native),page);
          corners=geometryCorners(image,page,fit);
          if(cacheKey&&corners&&poseCache.size<24)poseCache.set(cacheKey,corners);
          diagnostics?.v49Integration?.({poseComputed:1});
        }
        if(!corners){diagnostics?.registrationRetry('no-pose');return first;}
        const retry=await read(image,'read-profile',{...options,corners},model);diagnostics?.registrationTrial(kind==='student'?'student-geometry':kind+'-geometry',retry);
        diagnostics?.registrationRetry(retry.status==='read'?'accepted':'rejected');
        if(retry.status!=='read')failedPose.set(retry,corners);
        return retry; // preserve the actual final failed gate, not the initial failure
      }catch(error){signal.throwIfAborted();diagnostics?.registrationRetry('error');return first;}
    };
    // Test the existing model first on pages excluded from the affine candidate.
    // Select a replacement only when ALL held-out pages pass the unchanged CP29
    // geometry, printed-content and symbolic checks, and the control fails.
    if(!supplied&&markedPages.length>=4){
      const held=holdoutIndices(pdf.count,markedPages),baseline=[],candidate=[];
      const stats={held:held.length,baselineRead:0,affineRead:0,affineSamples:0,selected:'control'};
      if(held.length>=2){
        progress('Verifying registration on held-out student pages…');
        for(const index of held){signal.throwIfAborted();try{const image=await pdf.render(index),r=await readStudent(image,{studentMarking:true,nrWitnessOnly:true},envelope,'control');baseline.push(r.status==='read');}catch(error){signal.throwIfAborted();baseline.push(false);}}
        stats.baselineRead=baseline.filter(Boolean).length;
        if(baseline.some(v=>!v)){
          try{
            const built=await reconstructAffineScannerReference(pdf,markedPages,signal,(i,n)=>progress('Rebuilding reference with native geometry '+i+' of '+n+'…'));
            if(built){
              stats.affineSamples=built.used;
              const altBlank=built.image,altReference=makeReference(altBlank);
              const altEnvelope=await requestCandidate('enroll-scanner-profile',{profile,reference:altReference,nativePage:page},signal);
              for(const index of held){signal.throwIfAborted();const image=await pdf.render(index);const r=await readStudent(image,{studentMarking:true,nrWitnessOnly:true},altEnvelope,'affine');candidate.push(r.status==='read');}
              stats.affineRead=candidate.filter(Boolean).length;
              if(shouldSelectAffine(baseline,candidate)){blank=altBlank;reference=altReference;envelope=altEnvelope;stats.selected='affine';affineSelected=true;diagnostics?.referenceEnrollment('affine-validated');}
            }
          }catch(error){signal.throwIfAborted();stats.candidateError=true;}
        }
      }
      diagnostics?.registrationPreflight(stats);
      if(affineBootstrap&&stats.baselineRead!==held.length&&stats.selected!=='affine')throw Error('The native affine reference did not pass held-out registration checks.');
      if(affineBootstrap&&stats.baselineRead===held.length)affineSelected=true;
    }
    // Never displace an accepted v16 page. For a residual print-only failure,
    // build a third-brightest affine challenger excluding that page. All
    // validation and target reads use the unchanged full registration engine.
    const readStrict=readStudent;
    readStudent=async(image,options,model=envelope,kind='student')=>{
      const first=await readStrict(image,options,model,kind);
      if(kind==='student'&&Number.isSafeInteger(options.scannerPageIndex))
        diagnostics?.v57?.(options.nrWitnessOnly?'calibration':'marking',
          first.registration?.print57??first.registration?.diagnostics?.registrationEvidence?.print57);
      if(kind!=='student'||supplied||!Number.isSafeInteger(options.scannerPageIndex))return first;
      const portrait=page.height>page.width;
      if(portrait)diagnostics?.v54?.(first.registration?.local??first.registration?.diagnostics?.registrationEvidence?.local);
      if(portrait&&first.registration?.reasons?.[0]==='printed-content'){
        const e=first.registration?.diagnostics?.registrationEvidence;
        diagnostics?.v53?.({printFailures:1,printOnly:Number(!!printOnlyFailure(first)),
          oneContradiction:Number(e?.contradicted===1),manyContradictions:Number(e?.contradicted>1)});
      }
      if((!affineSelected&&!portrait)||!printOnlyFailure(first))return first;
      const target=options.scannerPageIndex;
      if(!printAlternativeTried){
        const plan=alternativeReferencePlan(pdf.count,markedPages,target);
        // Page one is the reference frame. Excluding it yields no plan.
        // Do not consume the one attempt until an eligible target exists.
        printAlternativeTried=!!plan||!portrait;
        if(portrait)diagnostics?.v53?.({printPlan:Number(!!plan),printSkipped:Number(!plan)});
        if(plan){
          const stats={held:plan.held.length,read:0,construction:plan.construction.length,qualified:false};
          try{
            progress('Checking a print-preserving reference…');
            const built=await reconstructAffineScannerReference(pdf,plan.construction,signal,()=>{},{rank:'print-preserving'});
            if(built){
              const altEnvelope=await requestCandidate('enroll-scanner-profile',{profile,reference:makeReference(built.image),nativePage:page},signal);
              for(const index of plan.held){
                signal.throwIfAborted();const witness=await pdf.render(index);
                const trial=await readStrict(witness,{studentMarking:true,nrWitnessOnly:true},altEnvelope,'print-alternative');
                stats.read+=Number(trial.status==='read');
              }
              if(portrait)diagnostics?.v53?.({printHeld:stats.held,printPassed:stats.read});
              if(stats.read===stats.held){stats.qualified=true;printAlternative={envelope:altEnvelope,construction:new Set(plan.construction.map(a=>a.index))};}
            }
          }catch(error){signal.throwIfAborted();stats.error=true;}
          diagnostics?.printAlternative(stats);
        }
      }
      if(!printAlternative||printAlternative.construction.has(target))return first;
      const retry=await readStrict(image,options,printAlternative.envelope,'print-recovery');
      diagnostics?.printRecovery(retry.status==='read');
      return retry.status==='read'?retry:first;
    };
    // Count the final decision once per page in each distinct pass.
    const registeredRead=readStudent;
    readStudent=async(image,options,...rest)=>{
      const result=await registeredRead(image,options,...rest);
      if(options.studentMarking&&Number.isSafeInteger(options.scannerPageIndex)){
        const record=(items,projected)=>{if(!pixelRecords)return;
          const sites=sampleSites(items,projected);
          if(sites.length)pixelRecords.set(options.scannerPageIndex,{sites,mode:projected?'Rejected / projected':options.nrWitnessOnly?'Calibration sites':'Reader sites',complete:true});
        };
        if(result.status==='read')record(result.items,false);
        else if(pixelRecords?.get(options.scannerPageIndex)?.complete)pixelRecords.delete(options.scannerPageIndex);
        diagnostics?.v55?.(options.nrWitnessOnly?'calibration':'marking',result.status==='read'?
          {registered:1}:rejectedStudentCounts(result,profile,image,failedPose.get(result)??image.pdfCorners,record));
      }
      return result;
    };
    if(supplied){
      progress('Checking the supplied blank against the student stack…');
      const check=await read(await pdf.render(1),'read-profile',{studentMarking:true});
      if(check.status!=='read')supplied.reject('blank-student-registration-failed',supplied.stats);
      diagnostics?.suppliedBlank({status:'verified',...supplied.stats});
      // Reconstruct an independent secondary reference using the same verified
      // student geometry. Never blend it into the genuine blank or replace it.
      // Failure of the supplementary path must not block genuine-blank marking.
      try{
       progress('Building a supplementary student reference…');
       let control=await deriveScannerReference(pdf,signal,()=>{},diagnostics);
       control=await refineScannerReference(pdf,control,profile,markedPages,signal,diagnostics);
       const samples=await extendPhotometricSamples(pdf,markedPages,profile,signal,progress);
       control=await reconstructPhotometricReference(pdf,control,profile,samples,signal,progress,diagnostics);
       const candidateReference=makeReference(control);
       if(profile.components.some(b=>b.kind==='nr')){
        try{
         const native=await requestCandidate('discover',{image:serializeImage(control),corners:control.pdfCorners,page,nativePage:page,options:{matrix:candidateReference.matrix}},signal);
         if(native.nr?.status==='ok')diagnostics?.blankNrComparison(compareNumericalGeometry(profile,pagePsaProposals(native.nr,page)));
        }catch(error){signal.throwIfAborted();}
       }
       controlEnvelope=await requestCandidate('enroll-scanner-profile',{profile,reference:candidateReference,nativePage:page},signal);
       controlReference=control;
       diagnostics?.referenceEnrollment('supplied-with-control');
      }catch(error){signal.throwIfAborted();controlEnvelope=null;controlReference=null;}
    }
    break;
    }catch(error){
      signal.throwIfAborted();if(error?.name==='AbortError'||!blankFile)throw error;
      if(!error.blankReason)diagnostics?.suppliedBlank({status:'rejected',reason:'blank-processing-failed'});
      const proceed=typeof chooseBlankFallback==='function'&&await chooseBlankFallback(error.blankReason??'blank-processing-failed',signal);
      signal.throwIfAborted();diagnostics?.blankFallback(proceed?'continue':'cancel');
      if(!proceed)throw new DOMException('Canceled','AbortError');
      blankFile=null;diagnostics?.resetBlankAttempt();progress('Continuing with a reconstructed reference…');
    }
    }
    diagnostics?.v26Mode(false);diagnostics?.v27Mode(integratedNr);
    try{diagnostics?.v26Profile(profileGeometrySummary(profile));}catch(error){signal.throwIfAborted();diagnostics?.v26Failure('profile-summary');}
    // Ephemeral per-batch cross-page print bank. Sample at most eight evenly
    // spaced pages, use verified registration, never persist or export records.
    const nrWitnessBank=[],v28StudentWitnesses=[];
    if(profile.components.some(b=>b.kind==='nr')){
      const sampled=Math.min(8,pdf.count),indices=Array.from(new Set(Array.from({length:sampled},(_,i)=>1+Math.round(i*(pdf.count-1)/Math.max(1,sampled-1)))));
      let registered=0;
      for(const index of indices){
        signal.throwIfAborted();progress('Calibrating printed numerical bubbles…');
        try{
          const image=await pdf.render(index),o=await readStudent(image,{studentMarking:true,nrWitnessOnly:true,scannerPageIndex:index});
          if(o.status!=='read')continue;
          registered++;nrWitnessBank.push(...collectScannerNrWitnesses(toGrayImage(image),profile.components.flatMap(b=>b.items),o.items,index));
          if(research)try{v28StudentWitnesses.push(...collectV28StudentTransfer(image,o,index));}catch(error){signal.throwIfAborted();diagnostics?.v28Failure('student-witness');}
        }catch(error){signal.throwIfAborted();}
      }
      diagnostics?.nrWitnesses({sampled:indices.length,registered,records:nrWitnessBank.length,glyphs:new Set(nrWitnessBank.map(v=>v.symbol)).size});
      if(research){
        // Separate pre-key pass: the lightweight witness pass deliberately
        // skips scanner NR interpretation. Never calibrate on the target page.
        const transferStats={firstPassSites:v28StudentWitnesses.length,attempted:0,registered:0,failed:0,items:0,decisive:0,review:0,negativeChoices:0,observableChoices:0,missingGeometry:0,sampledSites:0};
        const secondPass=[];
        for(const index of indices){
          signal.throwIfAborted();transferStats.attempted++;progress('Checking transferable print witnesses…');
          try{
            const image=await pdf.render(index),o=await readStudent(image,{studentMarking:true,nrWitnessBank,nrExcludePage:index,scannerPageIndex:index,handwritingShadow:false},envelope,'transfer-witness');
            if(o.status!=='read'||o.registration?.status!=='registered'){transferStats.failed++;continue;}
            transferStats.registered++;
            secondPass.push(...collectV28StudentTransfer(image,o,index,transferStats));
          }catch(error){signal.throwIfAborted();transferStats.failed++;}
        }
        const unique=new Map(v28StudentWitnesses.map(s=>[JSON.stringify([s.page,s.key]),s]));
        for(const s of secondPass)unique.set(JSON.stringify([s.page,s.key]),s);
        v28StudentWitnesses.splice(0,v28StudentWitnesses.length,...unique.values());
        diagnostics?.v41TransferAcquisition({...transferStats,retainedSites:v28StudentWitnesses.length,retainedPages:new Set(v28StudentWitnesses.map(s=>s.page)).size});
      }
    }
    progress('Locating and reading the answer key…');
    elapsed('registration');diagnostics?.stage('key-registration');
    const keyRead = await read(keyImage, 'read-scanner-key', { allowPartialKey: true });
    if(pixelRecords&&keyRead.items?.length)pixelRecords.set(0,{mode:'Reader sites',sites:sampleSites(keyRead.items),complete:keyRead.status==='read'});
    const template = templateSnapshot(profile);
    const readings = new Map((keyRead.items??[]).map(item => [item.id, item]));
    let answers = {},pythonCalibrations=null;
    const unclear = [];
    for (const item of template.items) {
      const observation = readings.get(item.id);
      if (observation?.status === 'single' && !observation.review && normalizeAnswer(item, observation.rawText).status === 'valid') {
        answers[item.id] = observation.rawText;
      } else unclear.push(item.id);
    }
    diagnostics?.keyRegistration(keyRead,unclear.length,template.items.length);
    if (keyRead.status !== 'read' || unclear.length) {
      diagnostics?.stage('key-recovery');
      progress('Checking the answer key in its own printed layout…');
      const geometry = await inspectScannerKeyGeometry(keyImage, profile, signal,diagnostics,progress,keyFile);
      if(pixelRecords){
       const blocks=[...(geometry.mc?.blocks??[]),...(geometry.nr?.blocks??geometry.researchNr?.blocks??[])];
       if(blocks.length)pixelRecords.set(0,{mode:'Key geometry',sites:blockSites(keyImage,blocks),complete:false});
      }
      diagnostics?.keyGeometry(geometry);
      signal.throwIfAborted();
      const candidate = readIndependentScannerImage(profile, geometry, keyImage,
        pageTransform(keyImage.pdfPage, keyImage.pdfCorners), blank, reference.matrix,nrWitnessBank);
      diagnostics?.keyReading(candidate);
      if(candidate.status!=='review'&&keyImage.pdfPage.height>keyImage.pdfPage.width&&profile.page.height>profile.page.width){
        diagnostics?.v54?.(measurePartialKey(profile,geometry,(partial,layout)=>
          readIndependentScannerImage(partial,layout,keyImage,pageTransform(keyImage.pdfPage,keyImage.pdfCorners),
            blank,reference.matrix,nrWitnessBank)));
        signal.throwIfAborted();
      }
      let keyShadow=[],pythonKeySites=[],blindV25=[],blindV26=[],blindV27=[],blindV28=[],transferV42=null;
      if(candidate.status==='review'){
        try{keyShadow=measureKeyShadow(keyImage,geometry,pageTransform(keyImage.pdfPage,keyImage.pdfCorners),candidate.items);}
        catch(error){signal.throwIfAborted();diagnostics?.v22Failure();}
      }
      if(candidate.status==='review'){
        try{pythonKeySites=collectPythonKeySites(keyImage,geometry,pageTransform(keyImage.pdfPage,keyImage.pdfCorners));}
        catch(error){signal.throwIfAborted();diagnostics?.v24Failure('key-measurement');}
      }
      if(candidate.status==='review'){
        try{blindV25=blindKeyProposals(pythonKeySites,candidate.items);}
        catch(error){signal.throwIfAborted();diagnostics?.v25Failure('blind-key');}
      }
      if(candidate.status==='review'){
        try{blindV26=blindV26Key(pythonKeySites,candidate.items);}
        catch(error){signal.throwIfAborted();diagnostics?.v26Failure('blind-key');}
      }
      if(candidate.status==='review'){
        try{const core=collectKeyCoreSites(keyImage,geometry,pageTransform(keyImage.pdfPage,keyImage.pdfCorners),keyGray());const research=blindV27Key(core,pythonKeySites,candidate.items);blindV27=research.proposals;diagnostics?.v27KeyMeasurement(research.summary);}
        catch(error){signal.throwIfAborted();diagnostics?.v27Failure('blind-key');}
      }
      if(research&&candidate.status==='review'){
        try{const sites=collectV28KeyTransfer(keyImage,geometry,pageTransform(keyImage.pdfPage,keyImage.pdfCorners),keyGray());const experiment=blindV28Key(sites,v28StudentWitnesses,candidate.items);blindV28=experiment.proposals;diagnostics?.v28Transfer(experiment.summary);transferV42=auditV42Transfer(sites,v28StudentWitnesses,candidate.items);diagnostics?.v42Transfer(transferV42);}
        catch(error){signal.throwIfAborted();diagnostics?.v28Failure('blind-key');}
      }
      if(controlReference){const secondary=readIndependentScannerImage(profile,geometry,keyImage,pageTransform(keyImage.pdfPage,keyImage.pdfCorners),controlReference,pageTransform(page,controlReference.pdfCorners),nrWitnessBank);diagnostics?.referenceComparison('key',compareReferenceReadings(candidate,secondary));}
      if (candidate.status !== 'review') {
        const original = keyRead.registration?.reasons?.join(', ') || unclear.join(', ') || 'key unreadable';
        throw new Error('Independent key layout could not be verified (' + candidate.reason + '). Original key check: ' + original + '. Check the form in Prepare an assessment.');
      }
      if(typeof confirmRecoveredKey !== 'function')throw new Error('The independently recovered key requires teacher confirmation.');
      // Separate key geometry, never student coordinates. Freeze OCR before teacher confirmation.
      elapsed('key');let keyHandwriting=null,keyGlyphJob=null;
      try{
        if(geometry.nr?.blocks?.length){
          progress('Checking handwritten numerical responses on the answer key…');
          const page=keyImage.pdfPage,matrix=pageTransform(page,keyImage.pdfCorners),gray=keyGray(),components=geometry.nr.blocks;
          const boxes=proposedWritingBoxes(gray,{page,components},{status:'registered',pageToSource:matrix},{allowInk:true,extendedFrame:true,robustFrame:true,stableInterior:true});
          const items=components.flatMap(b=>b.items).map(i=>({id:i.id,kind:'nr',handwritingObservation:{tinyPapers:i.slots.map(s=>[.08,.14].map(inset=>{
            const b=boxes?.[s.id];if(!b)return null;
            const samples=Array.from({length:1444},(_,k)=>{
              const p=project(matrix,b.x+b.width*(inset+(1-2*inset)*(k%38+.5)/38),b.y+b.height*(inset+(1-2*inset)*(Math.floor(k/38)+.5)/38));
              return p?grayAt(gray,p.x,p.y):NaN;
            });
            return samples.every(Number.isFinite)?Uint8Array.from(samples,Math.round):null;
          }))}}));
          const crops=items.flatMap(i=>i.handwritingObservation.tinyPapers.flat());
          try{
            const result=await requestCandidate('read-key-handwriting',{nativePage:profile.page,crops},signal);
            if(!Array.isArray(result.poses)||result.poses.length!==crops.length)throw Error('Invalid worker handwriting response');
            let next=0;for(const item of items){const h=item.handwritingObservation;h.poses=h.tinyPapers.map(pair=>pair.map(()=>result.poses[next++]));}
            diagnostics?.keyCnnTrace(result.trace);
          }catch(error){signal.throwIfAborted();diagnostics?.keyCnnTrace({workerLoaded:0,modelLoaded:0,workerFailure:1,attempted:0,missingCrop:crops.filter(p=>!p).length,unavailable:crops.filter(Boolean).length});}
          keyGlyphJob=startGlyphResearch(signal);
          const h=await readPageTinyHandwriting(keyGlyphJob,{items},(n,total)=>progress('Checking handwritten key · '+n+'/'+total+'…'));
          signal.throwIfAborted();
          keyHandwriting=attachHandwritingShadow(h.observation,template).observation.items;
          if(h.failed)diagnostics?.keyHandwritingFailure();
        }
      }catch(error){signal.throwIfAborted();diagnostics?.keyHandwritingFailure();}
      finally{keyGlyphJob?.close();}
      const arbitration=new Map();
      elapsed('keyOCR');try{diagnostics?.keyRivals(inspectKeyRivals(candidate.items,geometry,keyGray(),pageTransform(keyImage.pdfPage,keyImage.pdfCorners),project,grayAt,arbitration));}catch(error){arbitration.clear();signal.throwIfAborted();diagnostics?.keyRivalFailure();}
      let multimodalKey=null,arbitratedKey=null,consensusKey=null;
      try{multimodalKey=freezeKeyMultimodal(candidate.items,keyHandwriting,template,geometry);arbitratedKey=freezeKeyMultimodal(candidate.items,keyHandwriting,template,geometry,arbitration);consensusKey=freezeKeyMultimodal(candidate.items,keyHandwriting,template,geometry,arbitration,'consensus');}catch(error){signal.throwIfAborted();diagnostics?.keyMultimodalFailure();}
      let unknownKeySites=[];
      try{unknownKeySites=freezeUnknownKeySites(candidate.items,geometry,keyGray(),pageTransform(keyImage.pdfPage,keyImage.pdfCorners),project,grayAt);}catch(error){signal.throwIfAborted();diagnostics?.keyMultimodalFailure();}
      let unknownKeyV41=[],unknownKeyV46=[],unknownKeyV47=[],localizedKey=null;
      try{
        const patternTrace={};unknownKeyV41=freezeUnknownKeySites(candidate.items,geometry,keyGray(),pageTransform(keyImage.pdfPage,keyImage.pdfCorners),project,grayAt,'v41',patternTrace);diagnostics?.v42KeyPattern(patternTrace);
        diagnostics?.v41KeyHandVeto(summarizeKeyHandVeto(candidate.items,keyHandwriting));
        if(research){const weakTrace={};unknownKeyV46=freezeUnknownKeySites(candidate.items,geometry,keyGray(),pageTransform(keyImage.pdfPage,keyImage.pdfCorners),project,grayAt,'v46',weakTrace);diagnostics?.v46KeyPattern(weakTrace);const splitTrace={};unknownKeyV47=freezeUnknownKeySites(candidate.items,geometry,keyGray(),pageTransform(keyImage.pdfPage,keyImage.pdfCorners),project,grayAt,'v47',splitTrace);diagnostics?.v47KeyPattern(splitTrace);}
        localizedKey=freezeKeyMultimodal(candidate.items,keyHandwriting,template,geometry,arbitration,'localized-shadow');
      }catch(error){signal.throwIfAborted();diagnostics?.keyMultimodalFailure();}
      elapsed('keyCalibration');diagnostics?.stage('key-confirmation');
      progress('Review the recovered answer key before marking.');
      const reviewItems=attachQualifiedKeySuggestions(candidate.items,localizedKey,template);
      const confirmationStart=performance.now();const confirmed=await confirmRecoveredKey({template,observations:reviewItems,keyImage,studentReference:blank,referenceSource:supplied?'supplied':'reconstructed'},signal);
      signal.throwIfAborted();
      confirmationMs+=performance.now()-confirmationStart;
      answers=validateConfirmedKey(template,confirmed,normalizeAnswer);
      const qualified=reviewItems.filter(i=>i.keyEvidenceQualified);
      diagnostics?.v42KeySuggestions({qualified:qualified.length,confirmedExact:qualified.filter(i=>answers[i.id]?.trim()===i.keyEvidenceQualified.rawText.trim()).length,edited:qualified.filter(i=>answers[i.id]?.trim()!==i.keyEvidenceQualified.rawText.trim()).length});
      if(multimodalKey)try{diagnostics?.keyMultimodal(auditKeyMultimodal(multimodalKey,answers,template));}catch(error){signal.throwIfAborted();diagnostics?.keyMultimodalFailure();}
      if(arbitratedKey)try{diagnostics?.keyArbitrated(auditKeyMultimodal(arbitratedKey,answers,template));}catch(error){signal.throwIfAborted();diagnostics?.keyMultimodalFailure();}
      if(consensusKey)try{diagnostics?.keyConsensusCnn(auditKeyMultimodal(consensusKey,answers,template));}catch(error){signal.throwIfAborted();diagnostics?.keyMultimodalFailure();}
      if(keyHandwriting){const h=auditKeyHandwriting(keyHandwriting,answers,template,normalizeAnswer);diagnostics?.keyHandwriting(h);diagnostics?.keyHandwritingSlots(h.slots);}
      diagnostics?.v40KeyUnknown(auditUnknownKeySites(unknownKeySites,answers));
      diagnostics?.v41KeyUnknown(summarizeUnknownKeyV41(unknownKeyV41,answers));
      if(research){diagnostics?.v46KeyUnknown(auditUnknownKeySites(unknownKeyV46,answers));diagnostics?.v47KeyUnknown(auditUnknownKeySites(unknownKeyV47,answers));}
      if(localizedKey)diagnostics?.v41LocalizedKey(auditKeyMultimodal(localizedKey,answers,template));
      // Evaluate the already-frozen proposals only after teacher confirmation.
      // The exporter accepts fixed aggregate counters, not labels or images.
      diagnostics?.nrKeyTruth(auditConfirmedNr(candidate.items,answers));
      diagnostics?.v22Key(auditKeyShadow(keyShadow,answers));
      diagnostics?.v25Key(auditBlindKey(blindV25,answers));
      diagnostics?.v26Key(auditV26Key(blindV26,answers));diagnostics?.v27Key(auditV27Key(blindV27,answers));if(research)diagnostics?.v28Key(auditV28Key(blindV28,answers));if(transferV42)diagnostics?.v42TransferTruth(auditV42TransferTruth(transferV42,answers));
      try{
        pythonCalibrations=Object.fromEntries(['fixed','local'].map(mode=>[mode,calibratePythonKey(pythonKeySites,answers,mode)]));
        diagnostics?.v24PythonCalibration(pythonCalibrations);diagnostics?.v26KeyCalibration('independent',pythonCalibrations);
        diagnostics?.v24KeyOracle(auditPythonKeyHeldOut(pythonKeySites,candidate.items,answers));
      }catch(error){signal.throwIfAborted();diagnostics?.v24Failure('key-calibration');}
    }
    if(keyRead.status==='read'&&!unclear.length){
      try{
        const direct=collectPythonRegisteredKeySites(keyImage,keyRead);
        pythonCalibrations=Object.fromEntries(['fixed','local'].map(mode=>[mode,calibratePythonKey(direct,answers,mode)]));
        diagnostics?.v26KeyCalibration('registered',pythonCalibrations);
      }catch(error){signal.throwIfAborted();diagnostics?.v26Failure('key-calibration');}
    }
    if(controlEnvelope&&keyRead.status==='read'&&!unclear.length){try{const secondary=await read(keyImage,'read-scanner-key',{allowPartialKey:true},controlEnvelope);diagnostics?.referenceComparison('key',compareReferenceReadings(keyRead,secondary));}catch(error){signal.throwIfAborted();}}
    grayKey=null;elapsed('keyAudit');diagnostics?.stage('marking');
    const key = { template, answers };
    let comparisonWarning=null;
    const disableComparison=error=>{diagnostics?.comparisonFailure(error.referenceCode??'csv-invalid');comparisonWarning=error.referenceCode?error.message:'Comparison could not be completed.';nrReference=null;};
    if(nrReference){try{diagnostics?.studentReferenceStart(validateStudentNrReference(nrReference,template,pdf.count));}catch(error){disableComparison(error);}}
    const auditPage=(page,items)=>{if(nrReference){try{diagnostics?.studentReferencePage(auditStudentNrPage(nrReference,page,template,items,answers));}catch(error){disableComparison(error);}}};
    // Shadow research only, after key confirmation and registration setup.
    // Research failures must never prevent grading a valid page.
    diagnostics?.v45Research(research);diagnostics?.v46Research({extended:research,historicalGeometry:research,weakKey:research});
    if(template.items.some(i=>i.kind==='nr')){
      if(research)try{
        researchJob=startGlyphResearch(signal);
        progress('Checking Tiny OCR on synthetic alphanumeric bubbles…');
        const controls=await runSyntheticGlyphResearch(researchJob,(n,total)=>progress('Checking synthetic glyphs '+n+' of '+total+'…'));
        diagnostics?.glyphOcrControls(controls);
      }catch(error){signal.throwIfAborted();researchJob?.close();researchJob=null;diagnostics?.glyphOcrFailure('controls');}
      try{glyphJob=startGlyphResearch(signal);}catch(error){signal.throwIfAborted();diagnostics?.tinyHandwritingFailure();}
      // Keep whole-strip OCR separate from both established OCR and optional research.
      try{centerJob=startGlyphResearch(signal);}catch(error){signal.throwIfAborted();diagnostics?.v44StripFailure();}
    }
    let apertureGeometry=null;
    try{
      progress('Measuring blank-looking MC and NR outlines for expanded-aperture research…');
      apertureGeometry=buildApertureGeometry(blank,profile,reference.matrix,{verifiedBlank:!!supplied});
      diagnostics?.apertureGeometry(apertureGeometry.summary);
      if(research)diagnostics?.apertureControls(apertureSyntheticControls());
    }catch(error){signal.throwIfAborted();apertureGeometry=null;diagnostics?.apertureFailure('geometry');}
    const aperturePages=[],results = [];let integrationFailedPages=0;
    elapsed('preparation');const markingStarted=performance.now(),v47Bank=[],donorCount=Math.min(8,pdf.count),donorPages=new Set(Array.from({length:donorCount},(_,i)=>1+Math.round(i*(pdf.count-1)/Math.max(1,donorCount-1))));
    let rasterPeak=0,transferMs=0,transferRenderCount=0;
    const rasterBytes=image=>Math.max(0,(image?.width??0)*(image?.height??0)*4);
    for (let page = 1; page <= pdf.count; page++) {
      signal.throwIfAborted();
      progress('Marking student page ' + page + ' of ' + pdf.count + '…');
      try {
        const pageStarted=performance.now(),image=await pdf.render(page);rasterPeak=Math.max(rasterPeak,rasterBytes(image));
        let observation = await readStudent(image,{studentMarking:true,nrWitnessBank,nrExcludePage:page,scannerPageIndex:page,handwritingShadow:true,inspectInk:typeof onInkInspection==='function'});
        if(observation.status==='read'){
          if(typeof onInkInspection==='function')try{for(const i of observation.items)for(const [j,pair] of (i.handwritingObservation?.inkInspection??[]).entries())for(const [k,crop] of pair.entries())if(crop)onInkInspection({page,id:i.id,slot:j+1,pose:k+1,crop});}catch(error){signal.throwIfAborted();}
          const ocrStarted=performance.now();const h=await readPageTinyHandwriting(glyphJob,observation,(n,total)=>progress('Reading handwritten NR on page '+page+' · '+n+'/'+total+'…'),centerJob,{extendedResearch:research,experimentalJob:researchJob});
          diagnostics?.v47Timing('handwriting',performance.now()-ocrStarted);signal.throwIfAborted();observation=h.observation;
          diagnostics?.v45StripPath(observation.registration?.cornerPath,observation.items);
          if(h.failed){diagnostics?.tinyHandwritingFailure();glyphJob?.close();glyphJob=null;}
          if(h.centeredFailed){researchJob?.close();researchJob=null;diagnostics?.v42CenteredFailure();}
          if(h.boundaryFailed){researchJob?.close();researchJob=null;diagnostics?.v43BoundaryFailure();}
          if(h.stripFailed){centerJob?.close();centerJob=null;diagnostics?.v44StripFailure();}
        }
        if(controlEnvelope&&page<=3){try{const secondary=await read(image,'read-profile',{studentMarking:true},controlEnvelope);diagnostics?.referenceComparison('students',compareReferenceReadings(observation,secondary));}catch(error){signal.throwIfAborted();}}
        if (observation.status !== 'read') {
          diagnostics?.studentReading(observation);auditPage(page,[]);
          results.push({ page, error: observation.registration.reasons.join(', ') || 'Page could not be aligned' });
          continue;
        }
        const grade=gradeScan({ template, observation, history: [] }, key);
        let audited=observation;
        if(researchJob){
          try{
            const research=await runPageGlyphResearch(researchJob,image,profile,observation,(n,total)=>progress('Checking glyphs on student page '+page+' · '+n+'/'+total+'…'));
            audited=research.observation;diagnostics?.glyphOcrPage(research.summary);
          }catch(error){signal.throwIfAborted();researchJob.close();researchJob=null;diagnostics?.glyphOcrFailure('student');}
        }
        let measures=[],recoveredMeasures=[];
        if(apertureGeometry){
          try{measures=collectAperturePage(image,audited,apertureGeometry,page,(kind,reason)=>diagnostics?.v22Acquisition(kind,reason));}
          catch(error){signal.throwIfAborted();diagnostics?.apertureFailure('measurement');}
        }
        recoveredMeasures=measures;
        if(apertureGeometry&&audited.items.some(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable)){
          try{const research=recoverV22Acquisition(image,audited,apertureGeometry,measures,page);recoveredMeasures=research.measurements;diagnostics?.v22GeometryRecovery(research.summary);}
          catch(error){signal.throwIfAborted();diagnostics?.v22Failure();}
        }
        let v24RecoveredMeasures=measures,pythonSites=[],v25Recovery=null,v27Recovery=null,v28Recovery=null,v43Recovery=null,v45Recovery=null,v46Recovery=null;
        if(apertureGeometry&&audited.items.some(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable)){
          try{const recovery=recoverV22Acquisition(image,prepareRecoveryObservation(audited),apertureGeometry,measures,page);
            v24RecoveredMeasures=recovery.measurements;diagnostics?.v24GeometryRecovery(recovery.summary);}
          catch(error){signal.throwIfAborted();diagnostics?.v24Failure('geometry');}
        }
        if(apertureGeometry){
          try{pythonSites=collectPythonStudentSites(image,audited,measures,page,v24RecoveredMeasures);}
          catch(error){signal.throwIfAborted();diagnostics?.v24Failure('student-measurement');}
        }
        if(apertureGeometry&&audited.items.some(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable)){
          try{v25Recovery=recoverV25Geometry(image,audited,apertureGeometry,measures,page);diagnostics?.v25Geometry(v25Recovery.summary);}
          catch(error){signal.throwIfAborted();diagnostics?.v25Failure('geometry');}
        }
        if(apertureGeometry&&audited.items.some(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable)){
          try{v27Recovery=recoverV27Geometry(image,audited,apertureGeometry,measures,page);diagnostics?.v27Geometry(v27Recovery.summary);}
          catch(error){signal.throwIfAborted();diagnostics?.v27Failure('geometry');}
        }
        if(apertureGeometry&&v27Recovery){
          try{v28Recovery=recoverV28Sites(image,audited,apertureGeometry,measures,v27Recovery,page);diagnostics?.v28Sites(v28Recovery.summary);}
          catch(error){signal.throwIfAborted();diagnostics?.v28Failure('last-site');}
        }
        if(research&&apertureGeometry&&v27Recovery&&v28Recovery?.summary.gridRejected)try{v43Recovery=recoverV28Sites(image,audited,apertureGeometry,measures,v27Recovery,page,{predict:v43WidePrediction});diagnostics?.v43Geometry(v43Recovery.summary);diagnostics?.v44Geometry(v43Recovery.predictionTrace);}catch(error){signal.throwIfAborted();diagnostics?.v43GeometryFailure();}
        if(research&&apertureGeometry&&v27Recovery&&v28Recovery?.summary.gridRejected)try{v45Recovery=recoverV28Sites(image,audited,apertureGeometry,measures,v27Recovery,page,{predict:v45GridPrediction});diagnostics?.v45Geometry(v45Recovery.summary,v45Recovery.predictionTrace);}catch(error){signal.throwIfAborted();diagnostics?.v45GeometryFailure();}
        if(apertureGeometry&&v27Recovery&&v28Recovery?.summary.gridRejected)try{v46Recovery=recoverV28Sites(image,audited,apertureGeometry,measures,v27Recovery,page,{predict:v46EdgePrediction,gridSteps:5});diagnostics?.v46Geometry(v46Recovery.summary,v46Recovery.predictionTrace);}catch(error){signal.throwIfAborted();diagnostics?.v46GeometryFailure();}
        let projected=null;
        if(apertureGeometry&&(research||integratedNr&&audited.items.some(i=>i.kind==='nr'&&i.recognitionTrace?.unobservable)))try{
          const start=performance.now();
          projected=projectV48(image,audited,apertureGeometry,page);
          const t=projected.trace;
          diagnostics?.v48Projection?.(t);
          if(t.targets)diagnostics?.v48Projection?.({targetPages:1,qualifiedTargetPages:t.qualifiedPages,targetHoldouts:t.held,targetHoldoutFailures:t.failed});
          diagnostics?.v48Timing?.('projection',performance.now()-start);
        }catch(error){signal.throwIfAborted();diagnostics?.v48Projection?.({exceptions:1});}
        let peerGeometry=null;
        if(research&&apertureGeometry&&pdf.count>=4&&(donorPages.has(page)||v28Recovery?.summary.gridRejected))try{const st=performance.now();peerGeometry=collectV47Geometry(image,audited,apertureGeometry,page);transferMs+=performance.now()-st;diagnostics?.v47GeometryBank(peerGeometry.summary);if(donorPages.has(page)&&peerGeometry.valid)v47Bank.push(peerGeometry);}catch(error){signal.throwIfAborted();diagnostics?.v47TransferFailure();}
        const result={page,grade:attachBatchEvidence(grade,audited.items)};
        diagnostics?.studentReading(observation);
        results.push(result);
        aperturePages.push({page,audited,measures,recoveredMeasures,v24RecoveredMeasures,pythonSites,v25Recovery,v27Recovery,v28Recovery,v43Recovery,v45Recovery,v46Recovery,projected,peerGeometry,result});
        diagnostics?.v47Timing('studentPass',performance.now()-pageStarted);
      } catch (error) {
        signal.throwIfAborted();
        diagnostics?.studentReading({status:'error'});auditPage(page,[]);
        results.push({ page, error: error.message });
      }
    }
    // Compare only after all pages have been processed. The target page
    // is excluded from its own calibration. Never retain page rasters.
    const eligible=aperturePages.filter(p=>p.measures.some(s=>s.measure));
    const count=Math.min(24,eligible.length);
    const bank=Array.from(new Set(Array.from({length:count},(_,i)=>Math.round(i*(eligible.length-1)/Math.max(1,count-1))))).flatMap(i=>eligible[i].measures);
    const pythonBank=Array.from(new Set(Array.from({length:count},(_,i)=>Math.round(i*(eligible.length-1)/Math.max(1,count-1))))).flatMap(i=>eligible[i].pythonSites);
    diagnostics?.apertureBank({pages:eligible.length,witnessPages:count,records:bank.length,measured:bank.filter(s=>s.measure).length});
    const firstPassMs=performance.now()-markingStarted,comparisonStarted=performance.now();
    for(const p of aperturePages){
      signal.throwIfAborted();let audited=p.audited;
      if(apertureGeometry&&p.peerGeometry?.valid&&p.v28Recovery?.summary.gridRejected)try{
        const st=performance.now(),controls=validateV47Transfer(p.peerGeometry,v47Bank);diagnostics?.v47Controls(controls);
        if(controls.qualified){
          progress('Checking registered peer geometry on page '+p.page+'…');const image=await pdf.render(p.page);rasterPeak=Math.max(rasterPeak,rasterBytes(image));transferRenderCount++;
          if(image.width!==p.peerGeometry.width||image.height!==p.peerGeometry.height)throw Error('Peer transfer raster dimensions changed');
          p.v47Recovery=recoverV28Sites(image,audited,apertureGeometry,p.measures,p.v27Recovery,p.page,{predict:(s,ss,fits,trace)=>{if(!controls.qualifiedGroups.has(JSON.stringify([s.itemId,s.slot]))){trace.targetGroupRejected=(trace.targetGroupRejected??0)+1;return null;}return predictV47Peer(s,p.peerGeometry,v47Bank,trace);},gridSteps:5,requireLocalFits:false});diagnostics?.v47Geometry(p.v47Recovery.summary,p.v47Recovery.predictionTrace);
        }transferMs+=performance.now()-st;
      }catch(error){signal.throwIfAborted();diagnostics?.v47TransferFailure();}
      if(apertureGeometry&&p.measures.length){
        try{
          progress('Comparing expanded apertures on student page '+p.page+'…');
          const research=attachApertureShadow(audited,p.measures,bank,apertureGeometry);
          // Only append evidence; never regrade or rewrite reasons/marks.
          const byId=new Map(research.observation.items.map(i=>[i.id,i.bubbleAudit]));
          const enriched={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          diagnostics?.aperturePage(research.summary);
          p.result.grade=enriched;audited=research.observation;
        }catch(error){signal.throwIfAborted();diagnostics?.apertureFailure('comparison');}
      }
      if(apertureGeometry&&p.measures.length){
        try{
          progress('Estimating hierarchical baselines on student page '+p.page+'…');
          const research=attachHierarchicalShadow(audited,p.measures,bank,apertureGeometry);
          const byId=new Map(research.observation.items.map(i=>[i.id,i.bubbleAudit]));
          const enriched={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          diagnostics?.hierarchicalPage(research.summary);
          p.result.grade=enriched;audited=research.observation;
        }catch(error){signal.throwIfAborted();diagnostics?.hierarchicalFailure();}
      }
      if(apertureGeometry&&p.measures.length){
        try{
          progress('Comparing v22 NR aperture candidates on student page '+p.page+'…');
          const research=attachV22Shadow(audited,p.measures,bank,apertureGeometry,p.recoveredMeasures);
          const byId=new Map(research.observation.items.map(i=>[i.id,i.bubbleAudit]));
          p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          audited=research.observation;diagnostics?.v22Page(research.summary);
        }catch(error){signal.throwIfAborted();diagnostics?.v22Failure();}
      }
      if(apertureGeometry){
        try{
          const research=attachV24Variance(audited,p.measures,bank,apertureGeometry,p.v24RecoveredMeasures);
          const byId=new Map(research.observation.items.map(i=>[i.id,i.bubbleAudit]));
          p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          audited=research.observation;diagnostics?.v24Page(research.summary);
        }catch(error){signal.throwIfAborted();diagnostics?.v24Failure('variance');}
        try{
          const research=attachPythonStudentShadow(audited,p.pythonSites,pythonBank,pythonCalibrations,p.page);
          const byId=new Map(research.observation.items.map(i=>[i.id,i.bubbleAudit]));
          p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          audited=research.observation;diagnostics?.v24Page(research.summary);
        }catch(error){signal.throwIfAborted();diagnostics?.v24Failure('python');}
      }
      if(apertureGeometry){
        try{
          const research=attachV25Geometry(audited,p.measures,bank,apertureGeometry,p.v25Recovery);
          const byId=new Map(research.observation.items.map(i=>[i.id,i.bubbleAudit]));
          p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          audited=research.observation;diagnostics?.v25Page(research.summary);
        }catch(error){signal.throwIfAborted();diagnostics?.v25Failure('geometry-comparison');}
        try{
          const research=attachV25Convergence(audited);
          const byId=new Map(research.observation.items.map(i=>[i.id,i.bubbleAudit]));
          p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          audited=research.observation;diagnostics?.v25Page(research.summary);
        }catch(error){signal.throwIfAborted();diagnostics?.v25Failure('convergence');}
      }
      if(apertureGeometry){
        try{
          const research=attachV27Geometry(audited,p.measures,bank,apertureGeometry,p.v27Recovery);
          const byId=new Map(research.observation.items.map(i=>[i.id,i.bubbleAudit]));
          p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          audited=research.observation;diagnostics?.v27GeometryReaders(research.summary);
        }catch(error){signal.throwIfAborted();diagnostics?.v27Failure('geometry-comparison');}
      }
      try{
        const control=attachV26Integrated(audited,template,{enabled:false});
        diagnostics?.v26Integration(control.summary);
        const v=attachV27Integrated(control.observation,template,{enabled:integratedNr});
        // Regrade atomically only after all frozen comparison readers finish.
        // Reference CSV is never supplied to this integration or grading step.
        if(integratedNr){
          const nextGrade=gradeScan({template,observation:v.observation,history:[]},key);
          p.result.grade=attachBatchEvidence(nextGrade,v.observation.items);
        }else{
          const byId=new Map(v.observation.items.map(i=>[i.id,i]));
          p.result.grade={...p.result.grade,items:p.result.grade.items.map(g=>({...g,bubbleAudit:byId.get(g.id)?.bubbleAudit??g.bubbleAudit,v26Integration:byId.get(g.id)?.v26Integration??null,v27Integration:byId.get(g.id)?.v27Integration??null}))};
        }
        audited=v.observation;diagnostics?.v27Integration(v.summary);
      }catch(error){signal.throwIfAborted();integrationFailedPages++;diagnostics?.v27Failure('integration');}
      if(apertureGeometry){
        try{
          const v=attachV28Students(audited,template,p.measures,bank,apertureGeometry,p.v28Recovery);
          const byId=new Map(v.observation.items.map(i=>[i.id,i.bubbleAudit]));
          p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
          audited=v.observation;diagnostics?.v28Students(v.summary);
        }catch(error){signal.throwIfAborted();diagnostics?.v28Failure('student-comparison');}
      }
      if(research&&apertureGeometry)try{
        audited=attachV43Geometry(audited,template,p.measures,bank,apertureGeometry,p.v43Recovery);
        const byId=new Map(audited.items.map(i=>[i.id,i.bubbleAudit]));
        p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
      }catch(error){signal.throwIfAborted();diagnostics?.v43GeometryFailure();}
      if(research&&apertureGeometry)try{
        audited=attachV43Geometry(audited,template,p.measures,bank,apertureGeometry,p.v45Recovery,45);
        const byId=new Map(audited.items.map(i=>[i.id,i.bubbleAudit]));
        p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
      }catch(error){signal.throwIfAborted();diagnostics?.v45GeometryFailure();}
      if(apertureGeometry)try{
        const envelopes=p.v46Recovery?.envelopes??[],qualified=envelopes.map(e=>qualifyV46Envelope(e.samples,bank,apertureGeometry)).filter(Boolean);diagnostics?.v46Envelope({sampled:envelopes.length,qualified:qualified.length,unfilled:qualified.filter(e=>e.state==='unfilled').length,filled:qualified.filter(e=>e.state==='filled').length});
        audited=attachV43Geometry(audited,template,p.measures,bank,apertureGeometry,p.v46Recovery,46);
        const byId=new Map(audited.items.map(i=>[i.id,i.bubbleAudit]));p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
      }catch(error){signal.throwIfAborted();diagnostics?.v46GeometryFailure();}
      if(apertureGeometry)try{
        const envelopes=p.v47Recovery?.envelopes??[],qualified=envelopes.map(e=>qualifyV46Envelope(e.samples,bank,apertureGeometry)).filter(Boolean);diagnostics?.v47Envelope({sampled:envelopes.length,qualified:qualified.length,unfilled:qualified.filter(e=>e.state==='unfilled').length,filled:qualified.filter(e=>e.state==='filled').length});
        audited=attachV43Geometry(audited,template,p.measures,bank,apertureGeometry,p.v47Recovery,47);
        const byId=new Map(audited.items.map(i=>[i.id,i.bubbleAudit]));p.result.grade={...p.result.grade,items:p.result.grade.items.map(i=>({...i,bubbleAudit:byId.get(i.id)??i.bubbleAudit}))};
      }catch(error){signal.throwIfAborted();diagnostics?.v47TransferFailure();}
      try {
        const h=attachHandwritingShadow(audited,template);
        audited=h.observation;diagnostics?.handwritingShadow(h.summary);
        for(const i of audited.items)if(i.kind==='nr')diagnostics?.v41HandFailure(summarizeRectHandFailure(i.handwritingShadow));
        const v40=attachV40Integrated(audited,template,{enabled:integratedNr});
        if(v40.summary.applied){const nextGrade=gradeScan({template,observation:v40.observation,history:[]},key);p.result.grade=attachBatchEvidence(nextGrade,v40.observation.items);}
        audited=v40.observation;diagnostics?.v40Integration(v40.summary);
        for(const i of audited.items)if(i.kind==='nr'){diagnostics?.v43Boundary(summarizeV43Boundary(i));diagnostics?.v44Strip(summarizeV44Strip(i));diagnostics?.v45Fusion(summarizeV45Fusion(i));diagnostics?.v46Fusion(summarizeV46Fusion(i));diagnostics?.v47Corroboration(i.handwritingShadow?.variants?.handV47TransferCorroborated?.status==='single');}
        const byId=new Map(audited.items.map(i=>[i.id,i]));
        p.result.grade={...p.result.grade,items:p.result.grade.items.map(g=>({...g,handwritingShadow:byId.get(g.id)?.handwritingShadow??null,nrReaderSummary:byId.get(g.id)?.nrStudentAudit??null,handwritingSuggestion:byId.has(g.id)?multipleMarkSuggestion(byId.get(g.id)):null,geometrySuggestion:byId.has(g.id)?geometryReviewSuggestion(byId.get(g.id)):null}))};
      } catch(error) {signal.throwIfAborted();diagnostics?.handwritingShadowFailure();}
      // Regrade only after the independent geometry decision has been made.
      // Keep the original grade intact if any part of this stage throws.
      try{
        const shadow=p.projected?attachV48(audited,p.projected,bank,apertureGeometry):null;
        if(shadow)diagnostics?.v48Projection?.(shadow.trace);
        const v=integrateV49(shadow?{...audited,items:shadow.items}:audited,template,shadow?.proofs,p.page,integratedNr);
        const updated=v.observation,byId=new Map(updated.items.map(i=>[i.id,i]));
        const grade=v.summary.applied?attachBatchEvidence(gradeScan({template,observation:updated,history:[]},key),updated.items):p.result.grade;
        const items=grade.items.map(g=>{
          const i=byId.get(g.id);
          if(i?.kind!=='nr')return g;
          return {...g,handwritingShadow:i.handwritingShadow??null,nrReaderSummary:i.nrStudentAudit,
            handwritingSuggestion:multipleMarkSuggestion(i),geometrySuggestion:i.v49Integration?null:geometryReviewSuggestion(i)};
        });
        p.result.grade={...grade,items};audited=updated;
        diagnostics?.v49Integration?.(v.summary);
      }catch(error){signal.throwIfAborted();diagnostics?.v49Integration?.({exceptions:1});}
      auditPage(p.page,audited.items);
    }
    diagnostics?.v49Benchmark?.(research,performance.now()-started-confirmationMs,pdf.count);
    diagnostics?.v47Timing('firstPass',firstPassMs);diagnostics?.v47Timing('comparison',performance.now()-comparisonStarted);diagnostics?.v47Timing('transfer',transferMs);diagnostics?.v47Timing('activeTotal',performance.now()-started-confirmationMs);
    diagnostics?.v47Resources({research,donorPages:v47Bank.length,records:v47Bank.reduce((n,p)=>n+p.records.length,0),retainedGeometryRecords:aperturePages.reduce((n,p)=>n+(p.peerGeometry?.records.length??0),0),rerenders:transferRenderCount,peakSingleRasterBytes:rasterPeak,jsHeapUsedBytes:performance.memory?.usedJSHeapSize});
    return { results, answers, comparisonWarning, integratedNr, integrationFailedPages };
  } finally {
    glyphJob?.close();centerJob?.close();researchJob?.close();
    await pdf.close();
  }
}

export function quickBatchCsv({ results, answers }) {
  const ids = Object.keys(answers);
  const fields = ['Page', 'Score', 'Out of', 'Status', 'Review questions', 'Reason', ...ids];
  const rows = results.map(({ page, grade, error }) => {
    if (!grade) return [page, '', '', 'Unreadable', '', error, ...ids.map(() => '')];
    return [page, grade.score, grade.denominator, grade.status,
      grade.items.filter(item => item.pending).map(item => item.id).join(' '),
      grade.items.filter(item => item.pending || item.recovered).map(item => item.id + ' ' + item.reason).join(' | '),
      ...grade.items.map(item => item.effective ?? '')];
  });
  const cell = value => {
    const text = String(value);
    return '"' + (/^\s*[=+\-@]|^[\t\r\n]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
  };
  return [fields, ...rows].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
