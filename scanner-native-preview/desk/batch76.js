import * as mcRules from './mc82.js'
import {tagged,any,match} from './nr-order.js'
import {collect} from './evidence83.js'
import {approvedPage} from '../v73/src/scanner-review-v71.js';
import {recover,read as contrastRead} from '../v73/src/scanner-probes-v71.js';
import {views} from '../v73/src/scanner-sequences-v66.js';
import {classifySites,contextualPage,reconcile} from '../v73/src/scanner-context-v62.js';
import {writingReader} from '../v73/src/scanner-collective-writing.js';
import {openPdf,importPdfSheet} from '../v73/src/pdf-input.js';
import {toGrayImage} from '../v73/src/omr-image.js';
import {numberedLayout,recurring,allSites,register,measure,printWindows,peerEvidence} from '../v73/src/scanner-collective.js';
import {gradeScan} from '../v73/src/grading.js';

export function makeTemplate(layout){
 const items=layout.mc.map((r,i)=>({id:'MC'+(i+1),kind:'mc',choices:[...'ABCDE'.slice(0,r.length)]}));
 for(const [i] of layout.nr.entries())items.push({id:'NR'+(i+1),kind:'nr',
  slots:[0,1,2,3].map(j=>[...(j===1||j===2?'.0123456789':'0123456789')])});
 return {id:'collective',revision:1,name:'Recurring bubble layout',items};
}
function observations(template,reading){
 const values=[...reading.mc,...reading.nr];
 return template.items.map(({id,kind},j)=>{
  const q=values[j],blank=q.value?.trim()==='';
  return {id,kind,multi:mcRules.multi(q),status:q.reason?'ambiguous':blank?'blank':'single',
   rawText:blank?null:q.value??null,review:!!q.reason,reasons:q.reason?[q.reason]:[]};
 });
}
export function provisional(template,answers,reading,identity){
 // The numeric parser rejects leading zeros, but a confirmed unordered digit
 // question is a multiset. Recover only fully resolved slots that match its key.
 const nr=reading.nr.map((q,k)=>{
  const id='NR'+(k+1)
  if(q.reason!=='format'||!any(answers,id)||q.slots?.length!==4||q.slots.some(s=>s.reason||!/^\d$/.test(s.value)))return q
  const word=q.slots.map(s=>s.value).join('')
  return match(answers[id],word,true)?{...q,value:word,reason:undefined}:q
 })
 reading={...reading,nr}
 const items=observations(template,reading);
 const original=items.map(i=>i.rawText);
 const methods=[];
 for(const [j,i] of items.entries()){
  if(i.kind==='mc'){
   const q=reading.mc[j];
   methods[j]=q.method;
   if(q.recovered)i.reasons=[q.method];
   continue;
  }
  const q=reading.nr[j-reading.mc.length],hand=q.hand;
  const key=answers[i.id];
  if(!i.review&&match(key,i.rawText,any(answers,i.id))){if(q.recovered)i.reasons=['adaptive-spatial'];methods[j]=q.recovered?'adaptive-spatial':'bubbles';continue;}
  if(hand?.status==='verified'&&hand.value?.length===4&&match(key,hand.value,any(answers,i.id))){
   i.rawText=hand.value;i.status='single';i.review=false;i.reasons=['independent handwriting'];
   methods[j]='handwriting';
  }else if(!i.review&&q.value?.length===4&&hand?.status==='verified'&&hand.value===q.value){
   methods[j]='verified both'
  }else{
   i.review=true;i.reasons.push('check handwriting');methods[j]='review';
  }
 }
 const grade=gradeScan({template,observation:{items},history:[]},{template,answers});
 for(const [j,i] of grade.items.entries()){
  // Only a complete non-ambiguous bubble reading or verified handwriting can earn credit.
  if(any(answers,i.id)&&items[j].kind==='nr'&&!items[j].review&&match(answers[i.id],i.effective,true)){
   grade.score+=1-i.points
   if(i.pending)grade.pending--
   Object.assign(i,{pending:false,status:'correct',points:1,reason:'any order'})
  }
  if(items[j].kind==='mc'){
   const {mcMode='single'}=mcRules.settings(answers,i.id)
   const multi=items[j].multi
   if(multi){
    original[j]=multi;i.effective=multi;methods[j]='multiple';i.mcClear=true
   }
   if(mcMode!=='single'&&(multi||!items[j].review)){
    const points=mcRules.score(answers[i.id],multi||original[j]||' ',mcMode,template.items[j].choices)
    if(points!==null){
     grade.score+=points-i.points
     if(i.pending)grade.pending--
     Object.assign(i,{points,pending:false,status:points?'correct':'incorrect',reason:mcRules.modes[mcMode]})
    }
   }
  }
  const source=reading.mc[j]??reading.nr[j-reading.mc.length]
  if(i.pending||items[j].kind==='nr')Object.assign(i,source.evidence)
  if(i.pending){
   const nr=items[j].kind==='nr',printed=source.printed||source.method==='printed'
   i.trace={kind:nr?'NR':'MC',reader:nr?'Numerical bubbles':printed?'Printed choices':'Empty choices',
    reason:source.reason||(nr?'Check handwriting independently':i.reason||'Check marks'),
    cutoffs:printed?'0.28 / 0.56':nr?'0.43 / 0.55':'0.13 / 0.52',
    rows:nr?(source.slots||[]).map(s=>({reason:s.reason,veto:s.veto,values:s.fractions||[]})):[{values:source.scores||[]}]}
  }
  if(items[j].kind==='nr'){
   const h=source.hand,s=h?.sequences
   i.unresolved=!!source.reason||source.value?.length!==4
   i.suggestions=[...new Set([h?.value,s?.v73?.top,...(s?.v73?.strips??[]).map(r=>r.word),s?.v72?.top,s?.character?.top].filter(w=>typeof w==='string'&&/^[0-9. ]{4}$/.test(w)))]
   if(h?.status==='verified')i.verifiedHand=h.value
   if(methods[j]==='verified both'&&i.points){
    grade.score-=i.points
    Object.assign(i,{points:0,status:'incorrect',reason:'different slot values'})
   }
  }
  i.raw=original[j];i.method=methods[j];
  i.recovered=methods[j]==='adaptive-spatial'||!!reading.mc[j]?.recovered||methods[j]==='handwriting';
 }
 if(!identity){
  grade.score='';grade.status='identity unverified';grade.pending=items.length;
  for(const i of grade.items){i.pending=true;i.points=0;i.status='pending';i.reason='verify form';}
 }else grade.status='provisional';
 return grade;
}
export async function collectiveBatch(keyFile,stackFile,signal,progress,confirm,diagnostics,records){
 records.collective=true;
 const writer=writingReader(signal);
 const counts={sequence73:0,conflicts73:0,failures73:0,potential73:0,confirmed73:0,hybridRows:0,hybridMs:0,specialistWords:0,hybridWords:0,strictWords:0,hybridDifferences:0,hybridFailures:0,characterRows:0,characterMs:0,characterWords:0,characterAdded:0,characterConflicts:0,characterCredits:0,characterErrors:0,
  stackWords:0,stackAdded:0,stackConflicts:0,stackMs:0,stackErrors:0,stackCandidates:0,stackCredits:0,shadowWords:0,additionalWords:0,physicalBlanks:0,ambiguousSlots:0,dotSlots:0,frameRecovered:0,shadowFailures:0,potentialCredits:0,
  sequenceFrames:0,sequenceBlanks:0,sequenceFailures:0,sequenceConflicts:0,sequenceShared:0,
  ...Object.fromEntries(views.map(([key])=>['read_'+key,0])),linearWords:0,hogLinearAgree:0,hogMs:0,hogFrames:0,hogWords:0,hogCnnAgree:0,hogCnnConflict:0,hogRowAgree:0,hogFailures:0,combinedShared:0,originalShared:0,normalRead:0,normalShared:0,normalFailures:0,handDisagree:0,numberedRows:0,isolatedPencil:0,spatialSlots:0,spatialWords:0,handCandidates:0,wholeHand:0,ocrChecked:0,ocrRejected:0,ocrUnavailable:0,textRejected:0,adaptive:0,calibratedHand:0,writingBoxes:0,writingComplete:0,writingFailures:0,writingCredits:0,dominant:0,weak:0,phase:'key',mcBlank:0,missing:0,multiple:0,uncertain:0,format:0};
 const stop=message=>{throw Error(message);};
 let pdf;
 try{
  progress('Reading printed circles on the key…');
  const keyImage=await readKey(keyFile,signal),kg=toGrayImage(keyImage);
  const input=await contextualPage(kg,signal,counts),kp=input.usable;
  let key=numberedLayout(kp,counts);
  counts.keyCandidates=input.raw.length;counts.keyText=input.text.length;
  counts.keyMc=key?.mc.length??0;counts.keyNr=key?.nr.length??0;
  records.set(0,{hints:input.text});
  counts.phase="sampling";
  pdf=await mapped(stackFile,signal);
  if(pdf.count<3)stop('Recurring layout needs at least three student pages. Try Mark stack.');
  counts.pages=records.pageCount=pdf.count;
  const samples=[],count=Math.min(17,pdf.count);
  let dims,hints=[];
  for(let i=0;i<count;i++){
   signal.throwIfAborted();
   const page=1+Math.round(i*(pdf.count-1)/(count-1));
   progress('Locating circles on sample '+(i+1)+' of '+count+'…');
   const image=await pdf.render(page);
   const size=image.width+'x'+image.height;
   dims??=size;
   if(size===dims){
    const g=toGrayImage(image);
    const a=i===0?await contextualPage(g,signal,counts):classifySites(g,hints);
    if(i===0){hints=a.text.filter(p=>p.ocr);records.hints=hints;}
    counts.textRejected+=a.text.length;
    samples.push(a.usable);
   }
  }
  const pool=recurring(samples);let layout=numberedLayout(pool,counts);
  Object.assign(counts,{samples:samples.length,recurring:pool.length,mcRows:layout?.mc.length??0,nrGrids:layout?.nr.length??0});
  counts.phase="pairing";
  const match=reconcile(key,layout,kp,pool,kg,samples,input.text);
  Object.assign(counts,match.details,{pairing:match.reason,studentMc:counts.mcRows,studentNr:counts.nrGrids});
  if(!match.fit)stop('Layout pairing stopped ('+match.reason+'). Key '+counts.keyMc+' MC / '+counts.keyNr+' NR. Students '+counts.studentMc+' MC / '+counts.studentNr+' NR. Choose Raw candidates or Rejected and unpaired to inspect.');
  const fit=match.fit;
  key=match.key;layout=match.student;
  counts.mcRows=layout.mc.length;
  records.set(0,{sites:allSites(key),mode:'Paired key',complete:true,hints:input.text});
  const keyReading=measure(kg,key,{student:false});
  counts.held=fit.heldOut.total;counts.supported=fit.heldOut.supported;
  counts.phase="registration";
  const template=makeTemplate(layout),pages=[];
  for(let page=1;page<=pdf.count;page++){
   signal.throwIfAborted();
   progress('Measuring original bubbles on page '+page+' of '+pdf.count+'…');
   try{
    const image=await pdf.render(page),g=toGrayImage(image);
    const points=dims===image.width+'x'+image.height?classifySites(g,hints).usable:[];
    const original=register(layout,points);
    const pose=original??recover(layout,points);
    if(!pose){pages.push({page,error:'Layout mismatch or insufficient registration'});continue;}
    const sites=allSites(pose.layout);
    records.set(page,{sites,mode:'Recurring layout',complete:true});
    const reading=measure(g,pose.layout);
    counts.isolatedPencil+=reading.mc.filter(q=>q.method==='isolated-pencil').length;
    counts.spatialSlots+=reading.nr.flatMap(q=>q.slots).filter(s=>s.method).length;
    counts.spatialWords+=reading.nr.filter(q=>q.recovered).length;
    counts.adaptive+=reading.mc.filter(q=>q.method==='page-pencil').length;
    for(const q of reading.mc)if(q.recovered)counts[q.method.endsWith('residual')?'dominant':'weak']++;
    if(reading.nr.length){
     progress('Checking handwriting on page '+page+' of '+pdf.count+'…');
     try{
      const audit=records.get(page).writing=[];
      const hands=await writer.read(g,image.pdfPage,pose.layout,template,counts,audit);
      hands.forEach((h,j)=>{audit[j].status=h.status;});
      hands.forEach((h,j)=>{reading.nr[j].hand=h;if(h.value)counts.writingComplete++;if(h.calibrated)counts.calibratedHand++;});
     }catch(error){
      signal.throwIfAborted();counts.writingFailures++;
      for(const q of reading.nr)q.hand={status:'unavailable'};
     }
    }
    for(const q of [...reading.mc,...reading.nr])if(q.reason)counts[q.reason]++;
    counts.mcBlank+=reading.mc.filter(q=>q.value===' ').length;
    counts.projected=(counts.projected??0)+sites.filter(s=>s.projected).length;
    counts.mcSingle=(counts.mcSingle??0)+reading.mc.filter(r=>r.value?.trim()).length;
    counts.nrSingle=(counts.nrSingle??0)+reading.nr.filter(r=>r.value?.trim()).length;
    try{reading.contrast=contrastRead(g,pose.layout);}catch{reading.contrast=null;}
    collect(g,pose.layout,reading)
    pages.push({page,reading,recoveredPose:!original,windows:printWindows(g,pose.layout)});
   }catch(e){signal.throwIfAborted();pages.push({page,error:'Page measurement failed'});}
  }
  const good=pages.filter(p=>p.reading);
  counts.registered=good.length;
  if(!good.length)stop('No student page matched the recurring layout.');
  const peers=good.slice(0,17);
  for(const p of good)p.evidence=p.recoveredPose?'inspect':peerEvidence(p.windows,peers.filter(q=>q!==p).map(q=>q.windows));
  counts.printVerified=good.filter(p=>p.evidence==="consistent").length;
  counts.phase="confirmation";
  const confirmation=await confirm({template,batchReview:{total:pages.length,failed:pages.length-good.length,
    sheets:good.map(({page,evidence,recoveredPose})=>({page,evidence,recoveredPose})),renderPage:page=>pdf.render(page)},observations:observations(template,keyReading),keyImage,
    studentReference:await pdf.render(good[0].page),referenceSource:'collective'},signal);
  if(confirmation?.batchConfirmed!==true)stop('Confirm the stack before marking.');
  const supplied=confirmation.answers;
  for(const p of good)p.identity=approvedPage(p,confirmation);
  counts.included=good.filter(p=>p.identity).length;
  records.profile={revision:76,dims,hints:hints.map(({x,y,radius,ocr})=>({x,y,radius,ocr:!!ocr})),layout,peers:good.filter(x=>x.identity).slice(0,17).map(x=>x.windows.map(w=>Array.from(w)))};
  const answers=Object.fromEntries(template.items.map(t=>[t.id,t.kind==='nr'?supplied[t.id].trim().padEnd(4):supplied[t.id]]));
  mcRules.attach(tagged(answers,confirmation.anyOrder),confirmation.settings)
  counts.phase="grading";
  const results=pages.map(p=>p.error?p:{page:p.page,holdReason:!p.identity?(confirmation.excluded.has(p.page)?'Excluded during page verification':'Page requires version verification'):undefined,reading:p.reading,grade:provisional(template,answers,p.reading,p.identity)});
  for(const p of results)for(const [j,q] of (p.reading?.nr??[]).entries()){
   const s=q.hand?.sequences;
   if(!s?.shadow)continue;
   const key=answers['NR'+(j+1)];
   const item=p.grade.items[p.reading.mc.length+j];
   s.shadow.effect=p.grade.status==='identity unverified'?'identity withheld':!s.shadow.word?'abstain':
    s.shadow.word!==key?'different from key':!item.pending&&item.points>0?'already matched':'potential credit';
   if(s.v73){
    const v=s.v73;
    v.effect=!p.grade.items.length||p.grade.status==='identity unverified'?'page held':!v.top?'no candidate':v.top!==key?'different from key':item.pending?'potential credit':'already matched';
    if(v.effect==='potential credit')counts.potential73++;
    v.contrast=p.reading.contrast?.details?.[j];
   }
   if(s.character){
    const a=s.character;
    a.effect=p.grade.status==='identity unverified'?'identity withheld':!a.word?'abstain':
     a.word!==key?'different from key':!item.pending&&item.points>0?'already matched':'potential credit';
    if(a.effect==='potential credit')counts.characterCredits++;
   }
   if(s.stack){
    s.stack.effect=p.grade.status==='identity unverified'?'identity withheld':!s.stack.word?'abstain':
     s.stack.word!==key?'different from key':!item.pending&&item.points>0?'already matched':'potential credit';
    if(s.stack.effect==='potential credit')counts.stackCredits++;
   }
   if(s.shadow.effect==='potential credit')counts.potentialCredits++;
  }
  counts.confirmed73=0
  counts.writingCredits=results.flatMap(r=>r.grade?.items??[]).filter(i=>['handwriting','teacher handwriting'].includes(i.method)&&i.points===1).length;
  counts.phase="complete";
  return {results,answers,counts};
 }finally{writer.close();diagnostics.v60(counts);diagnostics.v61?.(counts);diagnostics.v62?.(counts);diagnostics.v63?.(counts);diagnostics.v64?.(counts);diagnostics.v65?.(counts);diagnostics.v66?.(counts);diagnostics.v67?.(counts);diagnostics.v68?.(counts);diagnostics.v69?.(counts);diagnostics.v72?.(counts);diagnostics.v73?.(counts);await pdf?.close();}
}

// Local, sensitive export. The shareable JSON contains aggregate counters only.
export function collectiveCsv({results}){
 const rows=[['Page','Question','Recognized response','Effective response','Method','Review','Points','Reason','Handwriting response','Handwriting status','CNN','TinyOCR','MC fractions','MC ink','NR slots','Writing slots','Page calibration','Whole handwriting poses','Stitched rows','Handwriting comparison (diagnostic)','Sequence comparison (diagnostic)','V71 contrast (diagnostic only)']];
 for(const {page,reading,grade,error} of results){
  if(!grade){rows.push([page,'','','','','yes','',error,...Array(14).fill('')]);continue;}
  for(const [j,i] of grade.items.entries()){
   const q=[...reading.mc,...reading.nr][j],h=q.hand;
   rows.push([page,i.id,i.raw,i.effective,i.method,i.pending?'yes':'no',i.pending?'':i.points,i.reason,
    h?.value,h?.status,h?.cnn,h?.tiny,JSON.stringify(q.scores),JSON.stringify(q.ink),JSON.stringify(q.slots),JSON.stringify(h?.slots),JSON.stringify(q.calibration),JSON.stringify(h?.candidates),JSON.stringify(h?.rows),JSON.stringify(h?.comparison),JSON.stringify(h?.sequences),reading.contrast?[...reading.contrast.mc,...reading.contrast.nr][j]:null]);
  }
 }
 const cell=v=>{const s=String(v??'');return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';};
 return rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}

// Only the page source differs from the frozen V73 collective scanner.
async function mapped(file,signal){
 const pdf=await openPdf(file,signal),pages=file.sheetNumbers
 if(!pages)return pdf
 if(new Set(pages).size!==pages.length||pages.some(n=>!Number.isInteger(n)||n<1||n>pdf.count)){
  await pdf.close();throw Error('Invalid page assignment.')
 }
 return {...pdf,count:pages.length,render:n=>pdf.render(pages[n-1])}
}
async function readKey(file,signal){
 if(!file.sheetNumbers)return importPdfSheet(file,signal)
 const pdf=await mapped(file,signal)
 try{return await pdf.render(1)}finally{await pdf.close()}
}

export async function additionalPage(image,profile,answers){
 if(profile?.revision!==76||profile.dims!==image.width+'x'+image.height)throw Error('Page dimensions differ from the saved profile.')
 const g=toGrayImage(image),points=classifySites(g,profile.hints).usable
 const pose=register(profile.layout,points)
 if(!pose)throw Error('This sheet could not be registered to the saved layout.')
 const evidence=peerEvidence(printWindows(g,pose.layout),profile.peers)
 if(evidence==='inspect')throw Error('Printed regions differ from the saved version. Check the paper.')
 const reading=measure(g,pose.layout),template=makeTemplate(profile.layout)
 const writer=writingReader(new AbortController().signal),audit=[]
 try{
  const hands=await writer.read(g,image.pdfPage,pose.layout,template,{},audit)
  hands.forEach((h,j)=>reading.nr[j].hand=h)
 }catch{for(const q of reading.nr)q.hand={status:'unavailable'}}
 finally{writer.close()}
 collect(g,pose.layout,reading)
 return {layout:pose.layout,items:provisional(template,answers,reading,true).items,audit,evidence}
}
