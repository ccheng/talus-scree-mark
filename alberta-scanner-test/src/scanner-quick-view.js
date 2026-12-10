import { markTwoPdfs, quickBatchCsv } from './scanner-quick-batch.js';
import { confirmRecoveredKey } from './scanner-key-review.js';
import { createScannerDiagnostics } from './scanner-diagnostics.js';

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
      const batch = await markTwoPdfs(key, stack, job.signal, message => { status.textContent = message; }, confirmRecoveredKey, diagnostics, blank);
      diagnostics.finish(true);
      csv = quickBatchCsv(batch);
      download.hidden = false;
      const graded = batch.results.filter(page => page.grade).length;
      const unreadable = batch.results.length - graded;
      const flagged = batch.results.filter(page => page.grade?.pending).length;
      status.textContent = graded + ' of ' + batch.results.length + ' pages graded · ' +
        flagged + ' need answer review · ' + unreadable + ' unreadable · ' +
        Object.keys(batch.answers).length + ' questions in the key';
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
