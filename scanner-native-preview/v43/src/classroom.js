import {candidateMode} from './cp29/adapter.js';
const byId = id => document.getElementById(id);

export const classroomEnabled = new URLSearchParams(location.search).get('classroom') !== '0';

export function createClassroom({ state, closeCamera, focusResult }) {
  const app = document.querySelector('.app');
  const heading = byId('classroom-heading');
  const nav = byId('classroom-nav');
  const home = byId('classroom-start');
  const capture = byId('capture-panel');
  const editor = byId('profile-editor');
  const grading = byId('grading');
  const assessment = byId('assessment-controls');
  const next = byId('scan-next');
  const keyPanel = byId('grading-key-panel');
  const sections = [
    [capture, 'prepare mark'], [grading, 'key mark results'], [assessment, 'mark prepare results'],
    [editor, 'prepare'], [byId('setup-profile'), 'prepare'], [byId('scan-completed'), 'mark'],
    [byId('classroom-result-select'), 'results'], [byId('classroom-storage'), 'results'],
    [byId('grading-edit-key'), 'key results'], [byId('grading-pending-panel'), 'mark results'],
    [byId('grading-result'), 'mark results'], [byId('profile-advanced'), 'results mark'],
    [next, 'mark'],
  ];
  for (const [element, screens] of sections) element.dataset.classroomSection = screens;
  const details = document.createElement('details');
  details.className = 'classroom-advanced-grade';
  const detailsTitle = document.createElement('summary');
  detailsTitle.textContent = 'All responses and manual grading controls';
  details.append(detailsTitle);
  const selector = byId('grading-item').closest('label');
  const answer = byId('grading-answer').closest('label');
  const controls = byId('grading-correct').parentElement;
  const full = byId('full-grade-table');
  full.before(details);
  details.append(full, selector, answer, controls);
  capture.before(assessment);
  grading.after(next);
  next.textContent = 'Save & scan next';
  next.classList.add('classroom-next');
  byId('profiles-heading').textContent = 'Choose an assessment';
  byId('profile-selector').options[0].textContent = 'Select an assessment';
  byId('profile-selector').labels[0].textContent = 'Saved assessments';
  byId('scan-completed').textContent = 'Start marking';
  byId('setup-profile').textContent = 'Import blank answer sheet';
  byId('profile-editor-heading').textContent = 'Check the answer-sheet layout';
  byId('profile-name').labels[0].firstChild.textContent = 'Assessment name ';
  byId('enroll-profile').textContent = 'Confirm layout & continue';
  byId('discover-psa-page').textContent = 'Find responses again';
  byId('grading-edit-key').textContent = 'Edit answer key';
  keyPanel.querySelector('button[type="submit"]').textContent = 'Confirm & save assessment';
  byId('classroom-key-import').hidden = false;
  byId('region-coordinate-details').open = false;
  byId('legacy-grid-details').open = false;
  const geometry = document.createElement('details');
  const geometryTitle = document.createElement('summary');
  geometryTitle.textContent = 'Fix or add a response block';
  const region = byId('profile-region-options');
  region.before(geometry);
  const block = byId('profile-block-options');
  const advanced = document.createElement('details');
  advanced.id = 'advanced-layout-options';
  const advancedTitle = document.createElement('summary');
  advancedTitle.textContent = 'Advanced layout tools';
  advanced.append(advancedTitle, region, ...block.querySelectorAll(':scope > details'));
  geometry.append(geometryTitle, block, advanced);
  block.querySelector('legend').textContent = 'Response question setup';
  if(candidateMode()){
    const counts=byId('mc-expected-count').closest('div');
    counts.id='guided-question-counts';
    const countsTitle=document.createElement('h4');countsTitle.textContent='1. How many questions will you mark?';
    const countsNote=document.createElement('p');
    countsNote.textContent='Enter the number of questions you intend to mark, not the number already found. Leave worked examples and other ungraded responses out of these totals. Enter 0 for a question type you will not mark.';
    counts.prepend(countsTitle,countsNote);
    byId('mc-expected-count').min='0';
    byId('mc-expected-count').labels[0].firstChild.textContent='Multiple-choice questions (required) ';
    byId('nr-expected-count').labels[0].firstChild.textContent='Numerical-response questions (required) ';
    const start=document.createElement('button');start.id='guided-find-responses';start.type='button';start.className='primary';
    start.textContent='Find the answers on this sheet';counts.append(start);
    const countStatus=document.createElement('p');countStatus.id='guided-count-status';countStatus.setAttribute('role','status');counts.append(countStatus);
    const queue=document.createElement('section');
    queue.id='guided-layout-review';
    const title=document.createElement('h4');title.textContent='2. Check your answer sheet';
    const next=document.createElement('p');next.id='guided-layout-next';next.setAttribute('role','status');
    geometry.before(queue);
    const review=document.createElement('section');review.id='guided-nr-review';review.hidden=true;
    queue.append(title,byId('layout-identity-summary'),next,review,byId('profile-discovery-conflicts'),
      byId('missing-nr-actions'),byId('layout-number-review'),byId('profile-blocks'),
      byId('suggest-question-number'),byId('acknowledge-custom-numbering'),byId('numbering-conflicts'),byId('review-discovery'));
    const exclusions=byId('profile-exclusions'),exclusionSection=document.createElement('section');
    exclusionSection.id='guided-assessment-exclusions';exclusionSection.hidden=!exclusions.children.length;
    const exclusionsTitle=document.createElement('h4');exclusionsTitle.textContent='Excluded from this assessment';
    const exclusionsNote=document.createElement('p');exclusionsNote.textContent='These regions are skipped on rediscovery. Remove an exclusion if you want to find and mark that response again.';
    exclusionSection.append(exclusionsTitle,exclusionsNote,exclusions);
    queue.append(exclusionSection);
    exclusions.addEventListener('click',event=>{
      if(event.target.closest('button')?.textContent==='Edit'){geometry.open=true;advanced.open=true;}
    });
    const oldHeading=[...byId('profile-grid-controls').querySelectorAll('h4')].find(h=>h.textContent==='Review response blocks');
    if(oldHeading)oldHeading.hidden=true;
    const optional=document.createElement('details'),label=document.createElement('summary');
    label.textContent='Advanced discovery and numbering tools';
    optional.append(label,byId('discover-psa-page'),byId('clear-discovery'),byId('review-all-numbers'));
    queue.after(optional);
    byId('discover-psa-page').textContent='Find all responses again';
    byId('clear-discovery').textContent='Clear unconfirmed suggestions';
    byId('enroll-profile').textContent='Confirm layout & continue to answer key';
  }
  byId('block-kind').labels[0].firstChild.textContent = 'Question type ';
  byId('grid-rows').labels[0].firstChild.textContent = 'Number of questions ';
  byId('grid-columns').labels[0].firstChild.textContent = 'Choices per question ';
  const nrControls = byId('nr-fit-controls');
  nrControls.querySelector('.controls').before(byId('nr-fit-status'));
  byId('accept-nr-fit').textContent = 'Accept estimated bubble positions';
  byId('nr-discovery-engine').closest('label').dataset.classroomHidden = '';
  byId('anchor-nr-grid').textContent = 'Place grid: left 0, right 0, left 9, left decimal';
  byId('fit-nr-grid').textContent = 'Find bubbles in this box';
  function showGeometry(event) {
    if (['Edit block', 'Insert row above', 'Insert row below', 'Show region', 'Finish NR grid'].includes(event.target.textContent)) {
      geometry.open = true;
      advanced.open = false;
      for (const tools of advanced.querySelectorAll('details')) tools.open = false;
    }
  }
  byId('profile-blocks').addEventListener('click', showGeometry);
  byId('profile-discovery-conflicts').addEventListener('click', showGeometry);
  for (const id of ['discover-layout', 'rediscover-layout', 'scan-diagnostics']) {
    byId(id).dataset.classroomHidden = '';
  }
  const diagnostic=byId('export-template-diagnostics');
  diagnostic.textContent='Download layout diagnostics (no photo)';
  byId('template-save-status').before(diagnostic);
  capture.querySelector('.reference-panel').dataset.classroomHidden = '';
  app.classList.add('classroom');
  nav.hidden = false;
  let screen = 'home';
  let resume = true;

  function update() {
    const { profile, batch, image, canAdvance, hasKey, editing, captureFailed, selectedResult,rescanPending } = state();
    if (resume && screen === 'home' && batch) {
      resume = false;
      go('mark', false);
    }
    const marking = screen === 'mark';
    const preparing = screen === 'prepare';
    const recognizing = byId('recognition-status').dataset.status;
    // Never show another sheet's grade while the current capture is reading
    // or waiting for its journal write. A resumed unresolved saved result is
    // accessible even when no working photo exists after a reload.
    const currentRead=Boolean(image&&['read','partial'].includes(recognizing)&&selectedResult?.id===image.id);
    const resumedReview=Boolean(!image&&!rescanPending&&batch&&selectedResult?.batchId===batch.id&&(selectedResult.pending||selectedResult.draft));
    const review=marking&&Boolean(image&&['processing','read','partial'].includes(recognizing)||resumedReview);
    assessment.toggleAttribute('data-classroom-hidden', preparing && editing || marking && Boolean(batch));
    byId('marked-capture-controls').toggleAttribute('data-classroom-hidden', preparing || Boolean(image && review) ||
      marking && (!profile || !batch));
    byId('image-preview').toggleAttribute('data-classroom-hidden', preparing || review);
    byId('scan-registration').toggleAttribute('data-classroom-hidden', marking && recognizing !== 'retake');
    byId('grading-result').toggleAttribute('data-classroom-hidden',marking&&!currentRead&&!resumedReview);
    byId('grading-pending-panel').toggleAttribute('data-classroom-hidden', review);
    byId('classroom-retry-read').hidden = !(marking && image && recognizing === 'error');
    next.disabled = !canAdvance;
    next.textContent = candidateMode() && currentRead && selectedResult.pending
      ? 'Review later & scan next' : 'Save & scan next';
    next.toggleAttribute('data-classroom-hidden', !marking || !batch || !image || captureFailed ||
      !currentRead);
    byId('scan-completed').disabled = !profile || !hasKey;
    byId('classroom-mark-key').hidden = !(marking && profile && !hasKey && !batch);
    byId('classroom-session').hidden = !(marking && batch && profile);
    byId('classroom-session-name').textContent = profile ? `${profile.name} · Revision ${profile.revision}` : '';
    byId('classroom-legacy-session').hidden = !(marking && batch && !batch.keyId);
    if (screen === 'key') byId('grading-edit-key').toggleAttribute('data-classroom-hidden', !keyPanel.hidden);
    else byId('grading-edit-key').removeAttribute('data-classroom-hidden');
  }

  function go(nextScreen, focus = true) {
    const previous = screen;
    screen = nextScreen;
    if (previous !== screen) closeCamera();
    if(screen==='mark'&&previous!==screen)focusResult(state().image?.id);
    app.dataset.classroomScreen = screen;
    home.hidden = screen !== 'home';
    heading.hidden = screen === 'home';
    heading.textContent = ({ prepare: 'Prepare an assessment', mark: 'Mark an assessment',
      results: 'Results and backup', key: 'Check the answer key' })[screen] ?? '';
    for (const button of nav.querySelectorAll('button')) {
      if (button.id === `classroom-${screen}`) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    update();
    if (focus) {
      window.scrollTo(0, 0);
      (screen === 'home' ? byId('classroom-home') : heading).focus({ preventScroll: true });
    }
  }

  for (const target of ['home', 'prepare', 'mark', 'results']) {
    byId('classroom-' + target).onclick = () => {
      if(state().keySaving||state().resultBusy||state().pdfBusy)return;
      if (state().editing && target !== 'prepare') {
        byId('editor-status').textContent = 'Save or cancel the open layout before changing tasks.';
        editor.scrollIntoView({ block: 'start' });
        return;
      }
      if (screen === 'key' && !keyPanel.hidden && !confirm('Leave the answer key draft?')) return;
      if (screen === 'key') byId('grading-key-cancel').click();
      resume = false;
      go(target);
    };
  }
  byId('classroom-switch-assessment').onclick = () => {
    if(state().pdfBusy)return;
    byId('end-batch').click();
    go('mark');
  };
  byId('classroom-mark-key').onclick = () => {
    go('key');
    byId('grading-edit-key').click();
    update();
  };
  byId('grading-key-cancel').addEventListener('click', () => {
    if (screen === 'key') go('mark');
  });
  byId('revise-profile').addEventListener('click', () => go('prepare'), { capture: true });
  // The recognition view owns these states. The classroom shell only projects them.
  new MutationObserver(update).observe(byId('recognition-status'), { attributes: true, attributeFilter: ['data-status'] });
  go('home', false);
  return { update, key() {
    go('key');
    byId('grading-edit-key').click();
    update();
  }, mark() { go('mark'); }, saved() { if (screen === 'key') go('mark'); } };
}
