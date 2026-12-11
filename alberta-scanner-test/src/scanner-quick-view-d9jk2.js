import { parseStudentNrReference, summarizeStudentQualification } from './scanner-nr-reference-audit.js';
import { markTwoPdfs, quickBatchCsv } from './scanner-quick-batch-d9jk2.js';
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
  const review = byId('quick-scanner-review');
  const diagnosticDownload=byId('quick-scanner-diagnostics');
  let diagnosticJson;
  const pages = byId('quick-scanner-pages');
  let job;
  let csv;
  byId('quick-scanner').hidden = false;

  function clearResults() {
    download.hidden = review.hidden = diagnosticDownload.hidden = true;
    diagnosticJson=undefined;
    pages.replaceChildren();
    status.textContent = '';
    csv = undefined;
  }
  const removeBlank=byId('quick-scanner-remove-blank');
  const auditDetails=document.createElement('details'),auditSummary=document.createElement('summary'),auditLabel=document.createElement('label'),auditFile=document.createElement('input'),auditConfirm=document.createElement('input'),auditConfirmLabel=document.createElement('label'),auditHelp=document.createElement('p');
  auditSummary.textContent='Optional NR comparison (local only)';
  auditLabel.textContent='Teacher reference or Python bubble audit CSV ';
  auditFile.type='file';auditFile.accept='.csv,text/csv';auditFile.name='nrReference';
  auditLabel.append(auditFile);
  auditConfirm.type='checkbox';auditConfirmLabel.append(auditConfirm,document.createTextNode(' I verified that this CSV uses the exact same student-page order and question identities.'));
  auditHelp.className='hint';auditHelp.textContent='Teacher CSV: Page,Question,Response (1-based pages; trailing blanks or hyphens). Python audit: Page,Type,Question,Detected,Review (0-based pages; flagged readings excluded). No responses are exported in diagnostics. Comparison does not change grades.';
  auditDetails.append(auditSummary,auditLabel,auditConfirmLabel,auditHelp);
  const submit=form.querySelector('button[type=submit]');if(submit)submit.before(auditDetails);else form.append(auditDetails);
  auditFile.addEventListener('change',()=>{auditConfirm.checked=false;});
  form.elements.stack.addEventListener('change',()=>{auditConfirm.checked=false;});
  form.elements.key.addEventListener('change',()=>{auditConfirm.checked=false;});
  form.addEventListener('change',()=>{clearResults();removeBlank.hidden=!form.elements.blank.files.length;});
  removeBlank.onclick=()=>{if(job)return;form.elements.blank.value='';removeBlank.hidden=true;clearResults();};
  cancel.onclick = () => job?.abort();
  window.addEventListener('pagehide', () => job?.abort());
  download.onclick = () => {
    if (!csv) return;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'scree-mark-results.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
    const key = form.elements.key.files[0];
    const stack = form.elements.stack.files[0];
    const blank = form.elements.blank.files[0]??null;
    if (!key || !stack) return;
    const controls = [...form.querySelectorAll('input, button[type=submit]')];
    controls.forEach(control => { control.disabled = true; });removeBlank.disabled=true;
    clearResults();
    cancel.hidden = false;
    job = new AbortController();
    const diagnostics=createScannerDiagnostics(document.querySelector('meta[name="scree-release"]')?.content??'');
    try {
      let nrReference=null;
      if(auditFile.files.length){if(!auditConfirm.checked)throw Error('Confirm that the comparison CSV matches this exact student stack.');if(auditFile.files[0].size>12000000)throw Error('NR comparison CSV is too large.');nrReference=parseStudentNrReference(await auditFile.files[0].text());}
      const batch = await markTwoPdfs(key, stack, job.signal, message => { status.textContent = message; }, confirmRecoveredKey, diagnostics, blank, chooseBlankFallback,nrReference);
      diagnostics.finish(true);
      const qualification=summarizeStudentQualification(JSON.parse(diagnostics.json()).nrStudentReference);
      csv = quickBatchCsv(batch);
      download.hidden = false;
      const graded = batch.results.filter(page => page.grade).length;
      const unreadable = batch.results.length - graded;
      const flagged = batch.results.filter(page => page.grade?.pending).length;
      status.textContent = graded + ' of ' + batch.results.length + ' pages graded · ' +
        flagged + ' need answer review · ' + unreadable + ' unreadable · ' +
        Object.keys(batch.answers).length + ' questions in the key';
      if(qualification)status.textContent+=' · NR comparison: '+qualification.exactResponses+'/'+qualification.matched+' exact; '+qualification.incorrect+' discrepancies; '+qualification.review+' unresolved; '+qualification.falseCredit+' credit and '+qualification.falseDenial+' denial disagreements'+(qualification.complete?'':' (incomplete reference)');
      for (const { page, grade, error } of batch.results) {
        if (!error && !grade?.pending) continue;
        const entry = document.createElement('li');
        entry.textContent = 'Page ' + page + ' · ' + (error || grade.items.filter(item => item.pending)
          .map(item => item.id + (item.reason ? ' (' + item.reason + ')' : '')).join(', '));
        pages.append(entry);
      }
      review.hidden = !pages.childElementCount;
    } catch (error) {
      const canceled=job.signal.aborted||error?.name==='AbortError';
      diagnostics.finish(false,canceled);
      status.textContent = canceled ? 'Marking canceled.' : error.message;
    } finally {
      diagnosticJson=diagnostics.json();diagnosticDownload.hidden=false;
      job = undefined;
      cancel.hidden = true;
      controls.forEach(control => { control.disabled = false; });removeBlank.disabled=false;
    }
  };
}
