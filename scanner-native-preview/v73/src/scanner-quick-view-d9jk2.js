import {collectiveBatch,collectiveCsv} from './scanner-collective-batch.js';
import { parseStudentNrReference, summarizeStudentQualification } from './scanner-nr-reference-audit.js';
import {pixelControls} from './scanner-pixel-view.js';
import { markTwoPdfs, quickBatchCsv } from './scanner-quick-batch-d9jk2.js';
import { recognitionAuditCsv, compactRecognitionAuditCsv } from './scanner-bubble-audit.js';
import { confirmRecoveredKey } from './scanner-key-review.js';
import { createScannerDiagnostics } from './scanner-diagnostics-d9jk2.js';

function chooseBlankFallback(reason,signal){
 return new Promise((resolve,reject)=>{
  const dialog=document.createElement('dialog');dialog.className='recovered-key-dialog';
  const h=document.createElement('h2');h.textContent='Could not verify the supplied blank';
  const p=document.createElement('p');p.textContent='You can continue using a reference reconstructed from the student stack. Your selected key and student PDFs will be retained.';
  const detail=document.createElement('p');detail.className='hint';detail.textContent='Check: '+reason;
  const yes=document.createElement('button');yes.type='button';yes.className='primary';yes.textContent='Continue without blank';
  const no=document.createElement('button');no.type='button';no.textContent='Cancel marking';
  let settled=false;const finish=v=>{if(settled)return;settled=true;signal.removeEventListener('abort',abort);dialog.close();dialog.remove();resolve(v);};
  const abort=()=>finish(false);
  yes.onclick=()=>finish(true);no.onclick=abort;dialog.addEventListener('cancel',e=>{e.preventDefault();abort();});
  dialog.append(h,p,detail,yes,no);document.body.append(dialog);signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted){abort();return;}try{dialog.showModal();}catch(e){signal.removeEventListener('abort',abort);dialog.remove();reject(e);}
 });
}

export function setupQuickScanner() {
  const byId = id => document.getElementById(id);
  const form = byId('quick-scanner-form');
  const status = byId('quick-scanner-status');
  const cancel = byId('quick-scanner-cancel');
  const download = byId('quick-scanner-csv');
  const bubbleDownload=byId('quick-scanner-bubble-audit');
  let bubbleCsv,forensicBatch;
  bubbleDownload.textContent='Download compact recognition audit (CSV)';
  const forensicDetails=document.createElement('details'),forensicSummary=document.createElement('summary'),forensicHelp=document.createElement('p'),forensicDownload=document.createElement('button'),forensicKeep=document.createElement('input'),forensicLabel=document.createElement('label'),forensicText=document.createElement('span');
  forensicSummary.textContent='Advanced: full forensic audit';
  forensicHelp.className='hint';forensicHelp.textContent='Optional: every bubble measurement from every reader. This can use substantial memory and produce a very large confidential CSV.';
  forensicKeep.type='checkbox';forensicKeep.checked=false;forensicKeep.style.width='auto';forensicKeep.style.flex='0 0 auto';
  forensicLabel.style.display='flex';forensicLabel.style.gap='.6rem';forensicText.textContent='Retain full forensic evidence for this run';forensicLabel.append(forensicKeep,forensicText);
  forensicDownload.type='button';forensicDownload.hidden=true;forensicDownload.textContent='Download full forensic audit (CSV)';
  forensicDetails.append(forensicSummary,forensicLabel,forensicHelp,forensicDownload);
  form.append(forensicDetails);
  const inkDetails=document.createElement('details'),inkSummary=document.createElement('summary'),inkKeep=document.createElement('input'),inkLabel=document.createElement('label'),inkHelp=document.createElement('p'),inkList=document.createElement('div'),inkClear=document.createElement('button');
  inkSummary.textContent='Mark stack only — rejected blank inspection';inkKeep.type='checkbox';inkKeep.style.width='auto';inkLabel.append(inkKeep,document.createTextNode(' Inspect rejected blank candidates on this device'));inkHelp.textContent='Confidential crops remain in memory only, are not included in downloads, and are cleared on a new run or page exit. Up to 48 crop pairs.';inkHelp.className='hint';inkClear.type='button';inkClear.textContent='Clear inspection images';inkClear.onclick=()=>inkList.replaceChildren();inkDetails.append(inkSummary,inkLabel,inkHelp,inkClear,inkList);form.append(inkDetails);
  function inspectCrop({page,id,slot,pose,crop}){
    if(inkList.childElementCount>=48)return;
    const entry=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent='Page '+page+' · '+id+' · Box '+slot+' · Pose '+pose+' · '+crop.components.length+' components';entry.append(summary);
    function show(label,data){
      const heading=document.createElement('p');heading.textContent=label;entry.append(heading);
      const row=document.createElement('div');row.style.display='flex';row.style.flexWrap='wrap';row.style.gap='.5rem';
      for(const [name,values] of [['Student',data.sample],['Reference',data.reference],['Components',data.sample]]){
        const cell=document.createElement('div'),label=document.createElement('div'),canvas=document.createElement('canvas');label.textContent=name;canvas.width=canvas.height=38;canvas.style.width='96px';canvas.style.height='96px';canvas.style.imageRendering='pixelated';
        const ctx=canvas.getContext('2d'),im=ctx.createImageData(38,38);
        for(let j=0;j<1444;j++){const c=values[j],n=j*4,marked=name==='Components'&&data.labels[j]>0;im.data[n]=marked?220:c;im.data[n+1]=marked?60:c;im.data[n+2]=marked?40:c;im.data[n+3]=255;}
        ctx.putImageData(im,0,0);cell.append(label,canvas);row.append(cell);
      }
      entry.append(row);const info=document.createElement('p');info.textContent=data.components.slice().sort((a,b)=>b.mass-a.mass).slice(0,12).map(c=>'#'+c.id+' area '+c.area+' px, peak '+c.peak.toFixed(3)+', mass '+c.mass.toFixed(3)+', ref '+c.refMass.toFixed(3)).join(' · ')||'No components';entry.append(info);
    }
    show('Original 0.90 aperture',crop);
    if(crop.fitted)show('Boundary-fitted interior',crop.fitted);else{const reason=document.createElement('p');reason.textContent='Boundary fit unavailable: '+(crop.fitReason??'missing');entry.append(reason);}
    if(crop.halo)show('Halo-corrected full interior',crop.halo);
    inkList.append(entry);
  }
  const review = byId('quick-scanner-review');
  const diagnosticDownload=byId('quick-scanner-diagnostics');
  let diagnosticJson;
  const pages = byId('quick-scanner-pages');
  let job;
  let csv;
  const pixels=pixelControls(form);
  byId('quick-scanner').hidden = false;

  function clearResults() {
    pixels.reset();
    download.hidden = review.hidden = diagnosticDownload.hidden = bubbleDownload.hidden = true;
    bubbleCsv=undefined;forensicBatch=undefined;forensicDownload.hidden=true;
    diagnosticJson=undefined;
    pages.replaceChildren();inkList.replaceChildren();
    status.textContent = '';
    csv = undefined;
  }
  const removeBlank=byId('quick-scanner-remove-blank');
  const auditDetails=document.createElement('details'),auditSummary=document.createElement('summary'),auditLabel=document.createElement('label'),auditFile=document.createElement('input'),auditConfirm=document.createElement('input'),auditConfirmLabel=document.createElement('label'),auditHelp=document.createElement('p');
  auditSummary.textContent='Optional NR comparison (local only)';
  auditLabel.textContent='Comparison CSV';auditLabel.style.display='block';auditFile.style.display='block';auditFile.style.maxWidth='100%';auditConfirmLabel.style.display='flex';auditConfirmLabel.style.alignItems='flex-start';auditConfirmLabel.style.gap='.6rem';auditConfirmLabel.style.marginTop='.65rem';auditConfirm.style.flex='0 0 auto';auditConfirm.style.width='auto';auditConfirm.style.marginTop='.25rem';
  auditFile.type='file';auditFile.accept='.csv,text/csv';auditFile.name='nrReference';
  auditLabel.append(auditFile);
  auditConfirm.type='checkbox';const confirmationText=document.createElement('span');confirmationText.textContent='I verified the same student-page, question and NR slot order.';auditConfirmLabel.append(auditConfirm,confirmationText);
  auditHelp.className='hint';auditHelp.textContent='Accepts Python bubble audit (NRbox), score summary, handwriting audit, or teacher response CSV. Pages normally start at 1; legacy files containing page 0 are recognized. NRbox slots are numbered from 1. Comparison stays on device and does not change grades. Supplying a comparison CSV enables additional research diagnostics; normal marking keeps essential recognition enabled.';
  auditDetails.append(auditSummary,auditLabel,auditConfirmLabel,auditHelp);
  const submit=form.querySelector('button[type=submit]');
if(submit)submit.before(auditDetails);else form.append(auditDetails);
  auditFile.addEventListener('change',()=>{auditConfirm.checked=false;});
  form.elements.stack.addEventListener('change',()=>{auditConfirm.checked=false;});
  form.elements.key.addEventListener('change',()=>{auditConfirm.checked=false;});
  form.addEventListener('change',event=>{if(event.target.type!=='file')return;clearResults();removeBlank.hidden=!form.elements.blank.files.length;});
  removeBlank.onclick=()=>{if(job)return;form.elements.blank.value='';removeBlank.hidden=true;clearResults();};
  cancel.onclick = () => job?.abort();
  window.addEventListener('pagehide', () => {job?.abort();inkList.replaceChildren();});
  download.onclick = () => {
    if (!csv) return;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'scree-mark-results.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  bubbleDownload.onclick=()=>{
    if(!bubbleCsv)return;
    const url=URL.createObjectURL(new Blob([bubbleCsv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='scree-recognition-compact.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  forensicDownload.onclick=()=>{
    if(!forensicBatch)return;
    try {
      const full=recognitionAuditCsv(forensicBatch),url=URL.createObjectURL(new Blob([full],{type:'text/csv;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download='scree-recognition-audit.csv';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch{status.textContent+=' · Full forensic CSV could not be generated.';}
  };
  diagnosticDownload.onclick=()=>{
    if(!diagnosticJson)return;
    const url=URL.createObjectURL(new Blob([diagnosticJson],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='scree-scanner-diagnostics.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (job) return;
    const collective=event.submitter?.id==='collective-mark';
    const key = form.elements.key.files[0];
    const stack = form.elements.stack.files[0];
    const blank = form.elements.blank.files[0]??null;
    if (!key || !stack) return;
    const controls = [...form.querySelectorAll('input, button[type=submit]')];
    clearResults();
    controls.forEach(control=>{control.disabled=true;});removeBlank.disabled=true;
    const pixelRecords=pixels.begin();
    cancel.hidden = false;
    job = new AbortController();
    const diagnostics=createScannerDiagnostics(document.querySelector('meta[name="scree-release"]')?.content??'');
    let startup='other';
    try {
      if(collective){
        const batch=await collectiveBatch(key,stack,job.signal,message=>{status.textContent=message;},confirmRecoveredKey,diagnostics,pixelRecords);
        const c=batch.counts;
        diagnostics.finish(true);
        csv=quickBatchCsv(batch);download.hidden=false;
        bubbleCsv=collectiveCsv(batch);bubbleDownload.hidden=false;
        for(const {page,grade,error} of batch.results){
          if(!error&&!grade?.pending&&!grade?.items.some(i=>i.recovered))continue;
          const entry=document.createElement('li');
          const detail=error||(grade.status==='identity unverified'?'Page held. Responses only, no score.':
            grade.items.filter(i=>i.pending||i.recovered).map(i=>i.id+(i.pending?' (review · '+i.reason+')':' (recovered '+i.effective.trim()+' · '+i.reason+')')).join(', '));
          entry.textContent='Page '+page+' · '+detail;
          pages.append(entry);
        }
        review.hidden=!pages.childElementCount;
        status.textContent='Recurring layout · '+c.mcRows+' MC and '+c.nrGrids+' NR · '+c.registered+' of '+batch.results.length+
          ' pages aligned · '+c.confirmed73+' teacher decisions · '+c.sequence73+' V73 comparisons · '+c.included+' with provisional scores · '+(batch.results.length-c.included)+' held or unaligned · '+(c.weak+c.dominant)+' MC recovered · '+c.spatialWords+' NR recovered · '+c.writingComplete+' verified handwriting readings · '+c.normalRead+' normalized comparisons · '+c.hogWords+' complete HOG readings · '+c.sequenceShared+' legacy strip matches · '+c.shadowWords+' TinyOCR and CNN matches · '+c.frameRecovered+' recovered frames · '+c.potentialCredits+' V67 potential credits · '+c.stackWords+' V68 proposals · '+c.stackCredits+' V68 potential credits · '+c.characterWords+' V69 proposals · '+c.characterCredits+' V69 potential credits · '+c.hybridRows+' V72 comparisons · '+c.hybridWords+' hybrid proposals · '+c.hybridFailures+' unavailable (diagnostic only) · '+c.writingCredits+' handwriting credits.'+
          (c.writingFailures?' Handwriting unavailable on '+c.writingFailures+' pages.':'')+' Review flagged items and recovered marks before use.';
        return;
      }
      let nrReference=null,comparisonWarning=null;
      try{if(auditFile.files.length){startup='csv-confirmation';if(!auditConfirm.checked)throw Error('Confirm that the comparison CSV matches this exact student stack.');startup='csv-size';if(auditFile.files[0].size>12000000)throw Error('NR comparison CSV is too large.');startup='csv-read';const source=await auditFile.files[0].text();startup='csv-invalid';nrReference=parseStudentNrReference(source);}}catch(error){job.signal.throwIfAborted();diagnostics.comparisonFailure(error.referenceCode??startup);comparisonWarning=error.message;}
      startup='pdf-opening';
      const batch = await markTwoPdfs(key, stack, job.signal, message => { status.textContent = message; }, confirmRecoveredKey, diagnostics, blank, chooseBlankFallback,nrReference,{pixelRecords,integratedNr:true,onInkInspection:inkKeep.checked?inspectCrop:null,research:!!nrReference||forensicKeep.checked||inkKeep.checked});
      diagnostics.finish(true);
      const comparison=JSON.parse(diagnostics.json()).nrStudentReference;
      const warning=comparisonWarning??batch.comparisonWarning;
      const qualification=warning||comparison?.kind==='python-score'?null:summarizeStudentQualification(comparison,batch.integratedNr?'v49Integrated':'operational');
      const projectedCount=batch.results.reduce((n,p)=>n+(p.grade?.items.filter(i=>i.v49Integration?.recovered).length??0),0);
      csv = quickBatchCsv(batch);
      download.hidden = false;
      if(batch.results.some(p=>p.grade)){
        if(forensicKeep.checked){forensicBatch=batch;forensicDownload.hidden=false;forensicDetails.open=true;}
        try{bubbleCsv=compactRecognitionAuditCsv(batch);bubbleDownload.hidden=false;}catch{bubbleCsv=undefined;bubbleDownload.hidden=true;}
      }
      const graded = batch.results.filter(page => page.grade).length;
      const unreadable = batch.results.length - graded;
      const flagged = batch.results.filter(page => page.grade?.pending).length;
      status.textContent = (graded===0?'Batch failed — no student pages could be registered. ':unreadable?'Partial batch — ':'') + graded + ' of ' + batch.results.length + ' pages graded · ' +
        flagged + ' need answer review · ' + unreadable + ' unreadable · ' +
        Object.keys(batch.answers).length + ' questions in the key';
      if(!warning&&comparison?.kind==='python-score'){const a=comparison.engines[batch.integratedNr?'v49Integrated':'operational']??{};status.textContent+=' · NR score comparison: '+(a.agree??0)+'/'+(a.compared??0)+' page totals agree; '+(a.higher??0)+' higher, '+(a.lower??0)+' lower, '+(a.review??0)+' unresolved.';}
      if(batch.integrationFailedPages)status.textContent+=' · '+batch.integrationFailedPages+' pages retained legacy grades after an integration error; check diagnostics.';
      if(warning)status.textContent+=' · Comparison skipped or incomplete: '+warning;
      if(projectedCount)status.textContent+=' · Template recoveries: '+projectedCount+'. See the Reason column.';
      if(qualification)status.textContent+=' · NR comparison: '+qualification.exactResponses+'/'+qualification.matched+' exact; '+qualification.incorrect+' discrepancies; '+qualification.review+' unresolved; '+qualification.falseCredit+' credit and '+qualification.falseDenial+' denial disagreements'+(qualification.complete?'':' (incomplete reference)');
      for (const { page, grade, error } of batch.results) {
        if (!error && !grade?.pending) continue;
        const entry = document.createElement('li');
        entry.textContent = 'Page ' + page + ' · ' + (error || grade.items.filter(item => item.pending)
          .map(item => item.id + (item.reason ? ' (' + item.reason + ')' : '') + (item.handwritingSuggestion ? ' — handwritten suggestion: '+item.handwritingSuggestion+'; confirm multiple marks' : '')+(item.geometrySuggestion?' — handwritten candidates: '+item.geometrySuggestion+'; verify bubbles and writing':'')).join(', '));
        pages.append(entry);
      }
      review.hidden = !pages.childElementCount;
    } catch (error) {
      const canceled=job.signal.aborted||error?.name==='AbortError';
      if(!canceled){const report=JSON.parse(diagnostics.json());if(!collective&&(error.referenceCode||report.stage==='opening'))diagnostics.startupFailure(error.referenceCode??startup);}
      diagnostics.finish(false,canceled);
      status.textContent = canceled ? 'Marking canceled.' : error.message;
    } finally {
      pixels.finish();diagnosticJson=diagnostics.json();diagnosticDownload.hidden=false;
      job = undefined;
      cancel.hidden = true;
      controls.forEach(control => { control.disabled = false; });removeBlank.disabled=false;
    }
  };
}
