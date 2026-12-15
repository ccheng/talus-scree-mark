import {openPdf,importPdfSheet} from './pdf-input.js';
import {toGrayImage} from './omr-image.js';
import {circles,structure,recurring,allSites,pairLayouts,register,measure,printWindows,verifyPrint} from './scanner-collective.js';
import {gradeScan} from './grading.js';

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
  return {id,kind,status:q.reason?'ambiguous':blank?'blank':'single',
   rawText:blank?null:q.value??null,review:!!q.reason,reasons:q.reason?[q.reason]:[]};
 });
}
export function provisional(template,answers,reading,identity){
 const items=observations(template,reading);
 // Do not deny credit on bubble-only disagreements. Handwriting may
 // independently satisfy the key. Keep all four positions in the CSV.
 for(const i of items)if(i.kind==='nr'&&!i.review&&i.rawText!==answers[i.id]){
  i.review=true;i.reasons=['check handwriting'];
 }
 const grade=gradeScan({template,observation:{items},history:[]},{template,answers});
 if(!identity){
  grade.score='';grade.status='identity unverified';grade.pending=items.length;
  for(const i of grade.items){i.pending=true;i.points=0;i.status='pending';i.reason='verify form';}
 }else grade.status='provisional';
 return grade;
}
export async function collectiveBatch(keyFile,stackFile,signal,progress,confirm,diagnostics,records){
 const counts={phase:'key',mcBlank:0,missing:0,multiple:0,uncertain:0,format:0};
 const stop=message=>{throw Error(message);};
 let pdf;
 try{
  progress('Reading printed circles on the key…');
  const keyImage=await importPdfSheet(keyFile,signal),kg=toGrayImage(keyImage);
  const kp=circles(kg),key=structure(kp);
  counts.keyCandidates=kp.length;
  if(!key?.mc.length)stop('Could not establish a unique MC layout on the key. Try Mark stack.');
  records.set(0,{sites:allSites(key),mode:'Key layout',complete:true});
  const keyReading=measure(kg,key);
  counts.phase="sampling";
  pdf=await openPdf(stackFile,signal);
  if(pdf.count<3)stop('Recurring layout needs at least three student pages. Try Mark stack.');
  counts.pages=pdf.count;
  const samples=[],count=Math.min(17,pdf.count);
  let dims;
  for(let i=0;i<count;i++){
   signal.throwIfAborted();
   const page=1+Math.round(i*(pdf.count-1)/(count-1));
   progress('Locating circles on sample '+(i+1)+' of '+count+'…');
   const image=await pdf.render(page);
   const size=image.width+'x'+image.height;
   dims??=size;
   if(size===dims)samples.push(circles(toGrayImage(image)));
  }
  const pool=recurring(samples),layout=structure(pool);
  Object.assign(counts,{samples:samples.length,recurring:pool.length,mcRows:layout?.mc.length??0,nrGrids:layout?.nr.length??0});
  counts.phase="pairing";
  const fit=pairLayouts(key,layout);
  if(!fit)stop('The key and recurring student layout could not be matched uniquely. Check the bubble audit or try Mark stack.');
  counts.held=fit.heldOut.total;counts.supported=fit.heldOut.supported;
  counts.phase="registration";
  const template=makeTemplate(layout),pages=[];
  for(let page=1;page<=pdf.count;page++){
   signal.throwIfAborted();
   progress('Measuring original bubbles on page '+page+' of '+pdf.count+'…');
   try{
    const image=await pdf.render(page),g=toGrayImage(image);
    const pose=dims===image.width+'x'+image.height?register(layout,circles(g)):null;
    if(!pose){pages.push({page,error:'Layout mismatch or insufficient registration'});continue;}
    const sites=allSites(pose.layout);
    records.set(page,{sites,mode:'Recurring layout',complete:true});
    const reading=measure(g,pose.layout);
    for(const q of [...reading.mc,...reading.nr])if(q.reason)counts[q.reason]++;
    counts.mcBlank+=reading.mc.filter(q=>q.value===' ').length;
    counts.projected=(counts.projected??0)+sites.filter(s=>s.projected).length;
    counts.mcSingle=(counts.mcSingle??0)+reading.mc.filter(r=>r.value?.trim()).length;
    counts.nrSingle=(counts.nrSingle??0)+reading.nr.filter(r=>r.value?.trim()).length;
    pages.push({page,reading,windows:printWindows(g,pose.layout)});
   }catch(e){signal.throwIfAborted();pages.push({page,error:'Page measurement failed'});}
  }
  const good=pages.filter(p=>p.reading);
  counts.registered=good.length;
  if(!good.length)stop('No student page matched the recurring layout.');
  const peers=good.slice(0,17);
  for(const p of good)p.identity=verifyPrint(p.windows,peers.filter(q=>q!==p).map(q=>q.windows));
  counts.printVerified=good.filter(p=>p.identity).length;
  counts.phase="confirmation";
  const supplied=await confirm({template,observations:observations(template,keyReading),keyImage,
    studentReference:await pdf.render(good[0].page),referenceSource:'collective'},signal);
  const answers=Object.fromEntries(template.items.map(t=>[t.id,t.kind==='nr'?supplied[t.id].trim().padEnd(4):supplied[t.id]]));
  counts.phase="grading";
  const results=pages.map(p=>p.error?p:{page:p.page,grade:provisional(template,answers,p.reading,p.identity)});
  counts.phase="complete";
  return {results,answers,counts};
 }finally{diagnostics.v60(counts);await pdf?.close();}
}
