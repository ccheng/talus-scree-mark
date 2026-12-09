import {candidateMode} from './cp29/adapter.js';
import {requestCandidate,serializeImage} from './cp29/local.js';
import {registrationDiagnostic,downloadRegistrationDiagnostics} from './profile-diagnostics.js';
import {compareQuestionIds} from './discovery-numbering.js';
import { addDecision, gradeScan, normalizeAnswer, sameTemplate, templateSnapshot, validateCategories, validateKey } from './grading.js';
import { completeCapture, deletePendingCapture, deleteScans, loadGrading, loadPendingCaptures, restoreGrading, saveKey, savePendingCapture, saveScan, updatePendingCorners } from './grading-store.js';
import { importWorkingImage } from './image.js';
import { importPdfSheet, isPdf } from './pdf-input.js';
import {describeKeyRegistration,validKeyCorners} from './key-registration.js';
import { nearestCorner, paintCornerMarkers, insetCorners, sourceOnCanvas } from './profile-editor.js';
import { documentSourceEvidence } from './document-ocr.js';
import { pageTransform, proposePageCorners } from './markerless-registration.js';
import { project } from './projective.js';
import { createBackup, exportCsv, parseBackupFile } from './grading-export.js';

const byId = (id) => document.getElementById(id);
const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();

function node(tag, value) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  return element;
}

function photoOf(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d').putImageData(image.pixels, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      canvas.width=canvas.height=1;
      if(blob)resolve(blob);else reject(new Error('Could not retain this scan photograph.'));
    }, 'image/png'));
}

export function createGradingView({ scope, recover, classroom = false, onUpdate, onKeySaved, onRescanRequested }) {
  const status = byId('grading-status');
  const say = (message) => { status.textContent = message; if(!byId('grading-key-panel').hidden)byId('key-draft-status').textContent=message; if(!byId('grading-result').hidden)byId('grading-result-status').textContent=message; if(!byId('grading-pending-panel').hidden)byId('grading-pending-status').textContent=message; };
  const keyPanel = byId('grading-key-panel');
  const result = byId('grading-result');
  const picker = byId('grading-saved');
  const photo = byId('grading-photo');
  const inSession = new Map();
  const pending = new Map();
  const saving = new Set();
  let batchContext;
  let photoJournalBusy = false;
  const pendingPicker = byId('grading-pending-picker');
  let stored = { keys: [], scans: [] };
  let selected;
  let active;
  let batchId = uuid();
  let sequence = 0;
  let photoUrl;
  let renderedPhoto;
  let rescan;
  let busy = false;
  const reviewDrafts=new Map();
  const draftId=(scanId,itemId)=>JSON.stringify([scanId,itemId]);
  let renderedResultId, renderedItemId;
  let keyTemplate;
  let selectedProfile;
  let keyRead;
  let keyJson, keySaving=false, keyGeneration=0;
  const guidedKey=classroom||candidateMode();
  let keyCapture, keyCorners = [], keyFailure, keyManual = false, keyDiagnostic;
  let keyAutoCorners, keyDrag=-1, keyUndo=[], keyDragOriginal;
  const keyDownload=byId('download-key-registration');
  keyDownload.onclick=()=>{if(keyDiagnostic)downloadRegistrationDiagnostics(keyDiagnostic);};
  const reviewCards = byId('classroom-review');

  const keyOf = (id) => stored.keys.find((key) => key.id === id);
  const latest = (template) => stored.keys.filter((key) => sameTemplate(template, key.template))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const records = () => [...stored.scans, ...inSession.values()];
  const current = () => records().find(({ id }) => id === active);
  const isDraft = (scan) => inSession.has(scan.id);

  function renderList() {
    picker.replaceChildren(new Option('Choose a result', ''), ...records()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((scan) => new Option(`${scan.label} · ${scan.template.name} · ${isDraft(scan) ? 'in session' : 'saved'}`, scan.id)));
    picker.value = active ?? '';
    showPending();
  }

  function showPending() {
    const selected = pendingPicker.value;
    const captures = [...pending.values()].filter(({ id }) => !inSession.has(id));
    byId('grading-pending-panel').hidden = captures.length === 0;
    pendingPicker.replaceChildren(...captures.map((entry) =>
      new Option(`${entry.templateName}, revision ${entry.revision} · ${entry.label}`, entry.id)));
    if (captures.some(({ id }) => id === selected)) pendingPicker.value = selected;
    byId('grading-pending-open').disabled = photoJournalBusy;
    byId('grading-pending-delete').disabled = photoJournalBusy;
  }

  function setBatch(context) {
    const changed=batchContext?.id!==context?.id;
    batchContext = context;
    if (context) batchId = context.id;
    if(changed){rescan=undefined;showRescan();if(context)active=undefined;}
    sequence = 0;
    if (context) ready.then(() => {
      if (batchContext?.id !== context.id) return;
      const completed = stored.scans.filter((scan) => scan.batchId === batchId);
      const unfinished = [...pending.values()].filter((capture) => capture.sessionId === batchId);
      sequence = Math.max(sequence, 0, ...[...completed, ...unfinished].map((scan) => Number(/^Sheet (\d+)/.exec(scan.label)?.[1] ?? 0)));
      active ??= completed.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.id;
      render();
    }).catch(() => {});
    showPending();
  }

  async function stageCapture(profile, image, { corners, label } = {}) {
    const prior = stored.scans.find((scan) => scan.id === image.id);
    if (prior && !corners) throw new Error('This sheet is already saved. Use Scan next sheet or Rescan this sheet.');
    say('Saving the captured sheet locally…');
    const stagedImage = prior ? { ...image, id: uuid() } : image;
    const template = templateSnapshot(profile);
    const context = batchContext;
    if (!context || context.profileId !== profile.id || context.revision !== profile.revision) {
      throw new Error('Start a grading batch first.');
    }
    const existing=pending.get(image.id);
    if(existing&&!prior){
      if(existing.profileId!==template.id||existing.revision!==template.revision||existing.scope!==scope)
        throw Error('This pending capture belongs to a different assessment revision.');
      if(guidedKey&&(!existing.keyId||!sameTemplate(keyOf(existing.keyId)?.template,template)))
        throw Error('The original answer key for this pending capture is unavailable. Restore its key before retrying.');
      // Persist an explicit retry's corners, including an automatic reset.
      if(JSON.stringify(existing.corners??null)!==JSON.stringify(corners??null)){
        pending.set(existing.id,await updatePendingCorners(existing,corners));
      }
      say('Reading recovered capture using its original answer key…');return image;
    }
    const queued = !label && rescan && sameTemplate(rescan.scan.template, template) ? rescan : undefined;
    const source = prior ? { scan: prior, reuse: false } : queued;
    // Consume the explicit rescan intent only after durable journaling.
    const key = source ? keyOf(source.scan.keyId) : context.keyId ? keyOf(context.keyId) : latest(template);
    if (guidedKey && (!key || !sameTemplate(template, key.template) || (!context.keyId && !source))) {
      throw new Error('End this session and start marking with a confirmed answer key.');
    }
    const entry = {
      id: stagedImage.id, corners, scope, sessionId: context.id, batchId: source?.scan.batchId ?? context.id,
      profileId: profile.id, revision: profile.revision, templateName: template.name, capturedAt: now(), keyId: key?.id ?? null,
      rescanOf: source?.scan.id ?? null, label: source ? `Rescan of ${source.scan.label}` : label ?? `Sheet ${++sequence} · ${stagedImage.id.slice(0, 6)}`,
      history: source?.reuse ? structuredClone(source.scan.history) : [], reusedCorrections: Boolean(source?.reuse), photo: await photoOf(image),
    };
    await savePendingCapture(entry);
    pending.set(entry.id, entry);
    if(queued&&!prior&&rescan===queued)rescan=undefined;
    showRescan();showPending();
    return stagedImage;
  }

  async function persist(scan) {
    if (saving.has(scan.id)) return;
    const capture = pending.get(scan.id);
    if (!capture) throw new Error('The capture journal is unavailable.');
    saving.add(scan.id);
    render();
    try {
      const record = await completeCapture(scan, scope);
      stored.scans.push(record);
      inSession.delete(scan.id);
      pending.delete(scan.id);
      say('Result and source photograph saved locally.');
    } finally {
      saving.delete(scan.id);
      render();
    }
  }

  function setPhoto(scan) {
    if (renderedPhoto === scan?.photo) return;
    renderedPhoto = scan?.photo;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = scan?.photo ? URL.createObjectURL(scan.photo) : undefined;
    photo.removeAttribute('src');
    if (photoUrl) photo.src = photoUrl;
    photo.hidden = !photoUrl;
  }

  function render() {
    renderList();
    const scan = current();
    result.hidden = !scan;
    result.dataset.scanId=scan?.id??'';
    if(renderedResultId!==scan?.id){
      byId('grading-result-status').textContent='';
      renderedResultId=scan?.id;renderedItemId=undefined;
      byId('grading-answer').value='';
    }
    picker.disabled=busy;
    setPhoto(scan);
    if (!scan) { onUpdate?.(); return; }
    const { grade } = scan;
    const scope = byId('grading-scope');
    scope.hidden = scan.template.scope !== 'mc-only';
    scope.textContent = scope.hidden ? '' : 'MC only · NR and WR excluded' +
      (scan.template.mcCompleteness === 'partial' ? ' · Partial mapping' : '');
    const categories = grade.categories;
    byId('grading-subtotals-panel').hidden = !categories;
    const names = categories?.dimensions.map(({ name }) => name);
    byId('grading-subtotals').replaceChildren(...[...(categories?.subtotals ?? [])].sort((a, b) =>
      (a.dimension ?? 3) - (b.dimension ?? 3)).map(({ dimension, values, score, denominator, pending }) => {
      const row = node('tr');
      const label = (i) => `${names[i]} — ${values[i] ?? '(Unassigned)'}`;
      row.append(node('td', dimension === null ? [label(0), label(1)].join(' × ') : label(dimension - 1)),
        node('td', `${score}/${denominator}`), node('td', pending));
      return row;
    }));
    byId('grading-score').textContent = `${grade.score}/${grade.denominator} · ${grade.pending} pending · ${grade.status}`;
    const writing = saving.has(scan.id);
    byId('grading-label').textContent = scan.label + (writing ? ' · Saving locally…' :
      isDraft(scan) ? ' · Capture saved, grade not yet saved' : ' · Saved locally');
    for (const kind of ['correct', 'award', 'deny', 'undo']) byId('grading-' + kind).disabled = isDraft(scan) || busy;
    byId('grading-photo-status').textContent = scan.photoStatus === 'deleted' ? 'Photograph deleted.'
      : scan.photo ? 'Source image used for recognition.' : 'Preparing source image…';
    byId('grading-save').hidden = !isDraft(scan);
    byId('grading-save').disabled = !scan.photo || busy || writing;
    byId('grading-delete-photo').disabled = isDraft(scan) || !scan.photo || busy;
    const repeat=byId('grading-repeat');
    const needsSession=candidateMode()&&(!batchContext||!sameTemplate(scan.template,selected));
    repeat.disabled=isDraft(scan)||busy||writing||!sameTemplate(scan.template,selected)||needsSession;
    repeat.textContent=needsSession?'Rescan (start marking this assessment first)':'Rescan this sheet';
    byId('grading-regrade').disabled = isDraft(scan) || !latest(scan.template) || latest(scan.template).id === scan.keyId;
    const itemPicker = byId('grading-item');
    const itemId = renderedItemId;
    const orderedItems=[...grade.items].sort((a,b)=>compareQuestionIds(a.id,b.id));
    itemPicker.replaceChildren(...orderedItems.map(({ id, pending }) => new Option(id + (pending ? ' · review' : ''), id)));
    if (grade.items.some(({ id }) => id === itemId)) itemPicker.value = itemId;
    renderedItemId=itemPicker.value;
    byId('grading-answer').value=reviewDrafts.get(draftId(scan.id,renderedItemId))??'';
    byId('grading-items').replaceChildren(...orderedItems.map((item) => {
      const tr = node('tr');
      for (const value of [item.id, item.raw ?? '—', item.effective ?? '—',
        item.pending ? `${item.status} · review` : item.status, item.points,
        item.pending ? item.reason : item.adjudication ?? '']) tr.append(node('td', value));
      return tr;
    }));
    byId('grading-history').replaceChildren(...scan.history.map(({ itemId, kind, value, at }) =>
      node('li', `${itemId} · ${kind}${kind === 'correct' ? ' ' + (value || '(blank)') : ''} · ${at}`)));
    if (guidedKey) renderReview(scan, writing);
    onUpdate?.();

  }

  function renderReview(scan, writing) {
    reviewCards.hidden = false;
    const flags = scan.grade.items.filter(item => item.pending).sort((a,b)=>compareQuestionIds(a.id,b.id));
    reviewCards.replaceChildren(node('h4', flags.length ? `${flags.length} answers to review` : writing||isDraft(scan)?'Result not yet saved':'Ready for the next sheet'));
    for (const flag of flags) {
      const card = node('article');
      card.className = 'classroom-review-card';card.dataset.reviewQuestion=flag.id;
      const raw=scan.observation.items.find(i=>i.id===flag.id);
      card.append(node('strong', flag.id),node('p',flag.status==='inferred'
        ? `${flag.effective} counted provisionally (${flag.points} point${flag.points===1?'':'s'}). Check the possible double mark.`
        : raw?.reasons?.includes('insufficient-region-evidence')?'Alignment not verified. Check the original photograph; this crop is approximate. Enter the answer manually.'
        : raw?.reasons?.find(reason=>/^Faint ink|^The scanner blank/.test(reason)) ?? 'Check the marks for this question.'));
      const crop = node('canvas');
      crop.hidden = true;
      crop.setAttribute('role', 'img');
      crop.setAttribute('aria-label', 'Photograph of question ' + flag.id);
      crop.dataset.reviewItem = flag.id;
      card.append(crop);
      const label = node('label', 'Corrected answer (leave empty for blank) ');
      const input = node('input');
      input.maxLength = 5;
      const fieldKey=draftId(scan.id,flag.id);
      input.value=reviewDrafts.get(fieldKey)??'';
      input.oninput=()=>{reviewDrafts.set(fieldKey,input.value);if(renderedResultId===scan.id&&renderedItemId===flag.id)byId('grading-answer').value=input.value;};
      label.append(input);
      const controls = node('div');
      controls.className = 'controls';
      for (const [kind, caption] of [['correct', 'Save correction'], ['award', 'Award credit'], ['deny', 'Deny credit']]) {
        const button = node('button', caption);
        button.type = 'button';
        button.disabled = writing || isDraft(scan) || busy;
        button.onclick = () => act(() => applyDecision(scan.id,flag.id,kind,input.value));
        controls.append(button);
      }
      if (flag.status === 'inferred') {
        const accept = node('button', `Confirm ${flag.effective}`);
        accept.type = 'button';
        accept.disabled = writing || isDraft(scan) || busy;
        accept.onclick = () => act(() => applyDecision(scan.id, flag.id, 'correct', flag.effective));
        controls.prepend(accept);
      }
      card.append(label, controls);
      reviewCards.append(card);
    }
    drawReviewCrops();
  }

  function drawReviewCrops() {
    const scan = current();
    if (!scan || !photo.complete || !photo.naturalWidth) return;
    const items = new Map(scan.observation.items.map(item => [item.id, item]));
    for (const crop of reviewCards.querySelectorAll('[data-review-item]')) {
      const item = items.get(crop.dataset.reviewItem);
      const bounds = item?.bounds;
      if (!bounds) continue;
      const { x, y, width, height } = bounds;
      const registration = scan.observation.registration;
      const choices = item.choices ?? item.slots?.flatMap(slot => slot.choices ?? []) ?? [];
      const samples = choices.flatMap(({ evidence }) => evidence?.source && evidence.sourceRadius > 0 ? [
        { x: evidence.source.x - evidence.sourceRadius, y: evidence.source.y - evidence.sourceRadius },
        { x: evidence.source.x + evidence.sourceRadius, y: evidence.source.y + evidence.sourceRadius },
      ] : []);
      const matrix=registration.refinedBlocks?.find(b=>b.itemIds?.includes(item.id))?.matrix??registration.pageToSource;
      const points = samples.length ? samples : matrix ?
        [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]
          .map(([px, py]) => project(matrix, px, py)) : [];
      if (!points.length || points.some(point => !point)) continue;
      const left = Math.max(0, Math.floor(Math.min(...points.map(point => point.x)) - 8));
      const top = Math.max(0, Math.floor(Math.min(...points.map(point => point.y)) - 8));
      const right = Math.min(photo.naturalWidth, Math.ceil(Math.max(...points.map(point => point.x)) + 8));
      const bottom = Math.min(photo.naturalHeight, Math.ceil(Math.max(...points.map(point => point.y)) + 8));
      if (right <= left || bottom <= top) continue;
      const scale = Math.min(1, 540 / (right - left), 260 / (bottom - top));
      crop.width = Math.max(1, Math.round((right - left) * scale));
      crop.height = Math.max(1, Math.round((bottom - top) * scale));
      crop.getContext('2d')?.drawImage(photo, left, top, right - left, bottom - top, 0, 0, crop.width, crop.height);
      crop.hidden = false;
    }
  }
  if (guidedKey) photo.addEventListener('load', drawReviewCrops);

  async function refresh() {
    stored = await loadGrading();
    render();
  }

  async function act(operation) {
    if (busy) {say('Finish the current local operation first.');return;}
    busy = true;
    // Do not rebuild the form here: the initiating handler may still need
    // its input. Disable competing result selection and publish busy state.
    picker.disabled=true;onUpdate?.();
    try {
      await operation();
    } catch (error) {
      if (error?.name === 'QuotaExceededError') {
        say('Local storage is full. The write did not complete. Export saved results before freeing space and retrying.');
        return;
      }
      say(`Local operation failed. ${error?.name === 'ConstraintError'
        ? 'A saved result already has that ID. Remove the duplicate before restoring.' : error.message}`);
    } finally {
      busy = false;
      render();
    }
  }

  function select(profile, newBatch = false) {
    const next = profile ? templateSnapshot(profile) : undefined;
    if (newBatch || (!sameTemplate(next, selected) && (next || selected))) {
      batchId = batchContext?.id ?? uuid();
      if (!batchContext) sequence = 0;
    }
    if (!sameTemplate(next, selected)) { invalidateKeyDraft(); clearKeyCapture(); }
    selected = next;
    selectedProfile = profile;
    byId('grading-edit-key').disabled = !selected;
    if (!sameTemplate(keyTemplate, selected)) keyPanel.hidden = true;
    if (rescan && (newBatch || !sameTemplate(rescan.scan.template, selected))) rescan = undefined;
    showRescan();
    render();
  }

  function showRescan() {
    byId('grading-rescan-note').textContent = rescan ? `Next completed scan is an explicit rescan of ${rescan.scan.label}.` : '';
    byId('grading-cancel-rescan').hidden = !rescan;
  }

  async function observe(observation, profile, image) {
    if (!profile || !(observation.status==='read'||(observation.status==='partial'&&observation.partialReview===true&&observation.registration?.authorization==='teacher-confirmed-partial-review'))) return;
    const entry = pending.get(image.id);
    if (!entry || saving.has(image.id) || stored.scans.some((scan) => scan.id === image.id)) return;
    const template = templateSnapshot(profile);
    if (entry.profileId !== template.id || entry.revision !== template.revision) return;
    const scan = {
      id: entry.id, label: entry.label, batchId: entry.batchId, template, observation,
      history: entry.history, rescanOf: entry.rescanOf, reusedCorrections: entry.reusedCorrections,
      createdAt: entry.capturedAt, updatedAt: uuid(), keyId: entry.keyId, photo: entry.photo, photoStatus: 'retained',
    };
    scan.grade = gradeScan(scan, keyOf(scan.keyId));
    inSession.set(scan.id, scan);
    active = scan.id;
    try { await persist(scan); return scan.grade; }
    catch (error) {
      try {
        const live = await loadPendingCaptures(scope);
        if (!live.some(({ id }) => id === scan.id)) {
          pending.delete(scan.id);
          inSession.delete(scan.id);
          await refresh();
          say('This capture was completed or discarded in another view.');
          return;
        }
      } catch { /* The visible checkpoint remains available to retry. */ }
      say(`Could not save the grade. The capture remains available to retry. ${error.message}`);
      render();
    }
  }

  const categoryRows = byId('grading-category-assignments');
  const categoryMessage = (text) => { byId('grading-category-status').textContent = text; };
  const categoryFields = () => [1, 2].map((i) => ({
    name: byId('grading-category-name-' + i).value.trim(),
    values: byId('grading-category-values-' + i).value.split(/\r?\n/).map((label) => label.trim()).filter(Boolean),
  }));
  const assignments = () => Object.fromEntries([...categoryRows.children].map((row) => [
    row.dataset.categoryQuestion, [...row.querySelectorAll('select')].map(({ value }) => value || null),
  ]));
  const valueOptions = (values) => [new Option('(Unassigned)', ''), ...values.map((value) => new Option(value))];
  let activeDimensions;

  function updateBulkChoices() {
    const index = Number(byId('grading-category-dimension').value);
    byId('grading-category-value').replaceChildren(...valueOptions(activeDimensions[index].values));
  }

  function renderCategoryEditor(dimensions, storedAssignments = {}) {
    activeDimensions = dimensions;
    const items = [...keyTemplate.items].sort((a,b)=>compareQuestionIds(a.id,b.id));
    byId('grading-category-controls').hidden = !dimensions;
    categoryRows.replaceChildren();
    if (!dimensions) return;
    for (const id of ['grading-category-from', 'grading-category-through']) {
      byId(id).replaceChildren(...items.map(({ id }) => new Option(id)));
    }
    byId('grading-category-through').selectedIndex = items.length - 1;
    byId('grading-category-dimension').replaceChildren(...dimensions.map(({ name }, i) => new Option(name, i)));
    updateBulkChoices();
    categoryRows.replaceChildren(...items.map(({ id }) => {
      const row = node('div');
      row.dataset.categoryQuestion = id;
      const checkLabel = node('label', id + ' ');
      const check = node('input');
      check.type = 'checkbox';
      checkLabel.append(check);
      row.append(checkLabel);
      dimensions.forEach(({ name, values }, i) => {
        const label = node('label', name + ' ');
        const input = node('select');
        input.dataset.categoryDimension = i + 1;
        input.replaceChildren(...valueOptions(values));
        const value = Object.hasOwn(storedAssignments, id) ? storedAssignments[id][i] : null;
        input.value = values.includes(value) ? value : '';
        label.append(input);
        row.append(label);
      });
      return row;
    }));
  }

  byId('grading-category-refresh').onclick = () => {
    const dimensions = categoryFields();
    if (dimensions.every(({ name, values }) => !name && !values.length)) {
      renderCategoryEditor(undefined);
      categoryMessage('Categories cleared in this draft.');
      return;
    }
    try {
      validateCategories(keyTemplate, { dimensions, assignments: {} });
      const previous = assignments();
      renderCategoryEditor(dimensions, previous);
      const cleared = Object.values(previous).some((values) =>
        values.some((value, i) => value !== null && !dimensions[i].values.includes(value)));
      categoryMessage(cleared ? 'Assignments with removed values are now unassigned.' : 'Category choices updated.');
    } catch (error) { categoryMessage(error.message); }
  };
  byId('grading-category-dimension').onchange = updateBulkChoices;
  for (const mode of ['range', 'selected']) {
    byId('grading-category-' + mode).onclick = () => {
      const rows = [...categoryRows.children];
      const first = byId('grading-category-from').selectedIndex;
      const last = byId('grading-category-through').selectedIndex;
      const targets = mode === 'range' && last >= first ? rows.slice(first, last + 1) :
        mode === 'selected' ? rows.filter((row) => row.querySelector('input').checked) : [];
      if (!targets.length) return categoryMessage('Choose questions to assign.');
      const dimension = Number(byId('grading-category-dimension').value);
      const value = byId('grading-category-value').value;
      targets.forEach((row) => { row.querySelectorAll('select')[dimension].value = value; });
      categoryMessage(`Updated ${targets.length} questions.`);
    };
  }

  function showKey(template) {
    if (!template||keySaving) return;
    if(!keyPanel.hidden&&guidedKey){keyPanel.scrollIntoView({block:'start'});return;}
    invalidateKeyDraft(); clearKeyCapture();
    keyTemplate = template;
    const key = latest(template);
    byId('grading-key-title').textContent = `Answer key · ${template.name}, revision ${template.revision}`;
    byId('grading-key-inputs').replaceChildren(...[...template.items].sort((a,b)=>compareQuestionIds(a.id,b.id)).map(({ id, kind, choices }) => {
      const label = node('label', id + ' ');
      const input = kind === 'mc' ? node('select') : node('input');
      if (kind === 'mc') input.replaceChildren(new Option('Unkeyed', ''), ...choices.map((choice) => new Option(choice)));
      else {
        input.maxLength = 4;
        input.inputMode = 'decimal';
      }
      input.name = id;
      input.value = key?.answers[id] ?? '';
      label.append(input);
      return label;
    }));
    for (const [i, field] of [1, 2].entries()) {
      const dimension = key?.categories?.dimensions[i];
      byId('grading-category-name-' + field).value = dimension?.name ?? '';
      byId('grading-category-values-' + field).value = dimension?.values.join('\n') ?? '';
    }
    renderCategoryEditor(key?.categories?.dimensions, key?.categories?.assignments);
    byId('grading-categories').open = Boolean(key?.categories);
    categoryMessage('');
    keyPanel.hidden = false;
    byId('key-draft-status').textContent='';
    syncKeyControls();
  }

  const keyFile = byId('classroom-key-file');
  const keyPhoto = byId('classroom-key-photo');

  function syncKeyControls(){
    const reading=Boolean(keyRead||keyJson||keySaving||keyLocalJob);
    keyPanel.querySelector('button[type=submit]').disabled=reading;
    byId('grading-key-cancel').disabled=keySaving;
    keyPhoto.disabled=keySaving;keyFile.disabled=keySaving;
  }
  function invalidateKeyDraft(){
    keyGeneration++;keyRead?.abort();keyRead=undefined;keyJson=undefined;
    syncKeyControls();
  }
  function fillKeyDraft(answers) {
    for (const input of byId('grading-key-inputs').querySelectorAll('input, select')) input.value = answers[input.name] ?? '';
  }
  // Imported suggestions are not permission to overwrite the teacher's draft.
  // Ask explicitly for conflicting values; never clear an unanswered field.
  function mergeKeyDraft(answers,{replace=false}={}){
    const inputs=[...byId('grading-key-inputs').querySelectorAll('input, select')];
    const conflicts=inputs.filter(i=>Object.hasOwn(answers,i.name)&&i.value&&i.value!==answers[i.name]);
    const overwrite=replace&&conflicts.length&&confirm('Replace '+conflicts.length+' existing answer(s) with imported values? '+conflicts.map(i=>i.name+': '+i.value+' → '+answers[i.name]).join('; ')+'. Cancel keeps your existing answers.');
    let filled=0;
    for(const input of inputs)if(Object.hasOwn(answers,input.name)&&(!input.value||input.value===answers[input.name]||overwrite)){input.value=answers[input.name];filled++;}
    return {filled,preserved:overwrite?0:conflicts.length};
  }
  if(guidedKey)byId('classroom-key-import').hidden=false;

  const keyRecovery=byId('classroom-key-recovery'),keyCanvas=byId('classroom-key-canvas');
  const keyBackground=document.createElement('canvas');
  const keyRetry=byId('classroom-key-retry'),keyPlace=byId('classroom-key-place');
  const keyHint=byId('classroom-key-recovery-hint'),keyDetails=byId('classroom-key-details');
  const keyTools=byId('classroom-key-corner-tools'),keyTarget=byId('classroom-key-corner-target');
  const copyCorners=points=>points.map(p=>({...p}));
  const remember=()=>{keyUndo.push(copyCorners(keyCorners));if(keyUndo.length>20)keyUndo.shift();};
  const bounded=points=>points.map(p=>({x:Math.max(0,Math.min(keyCapture.image.width-1,p.x)),y:Math.max(0,Math.min(keyCapture.image.height-1,p.y))}));
  const keyRegionReview=byId('classroom-key-region-review');
  let keySubmittedCorners, keyProvisionalPending=false, keyLocalJob;
  function renderKeyRegionReview(observation,profile){
    keyRegionReview.replaceChildren();
    const regions=observation.registration?.geometry?.blocks??[];
    const unresolved=new Set(regions.filter(b=>!b.verified).map(b=>b.id));
    const attempt=observation.registration?.diagnostics?.bestAttempt;
    const transform=observation.registration?.pageToSource??attempt?.transform;
    if(!transform||!keyCapture||!unresolved.size)return;
    keyRegionReview.append(node('h4','Review unresolved regions'));
    for(const b of profile.components.filter(b=>unresolved.has(b.id))){
      const card=node('article');card.className='classroom-review-card';
      let localCrop;
      card.append(node('strong',b.items.map(i=>i.id).join(', ')),node('p','Alignment not verified. Inspect the original photograph before entering an answer. The crop is approximate.'));
      const matrix=observation.registration.refinedBlocks?.find(r=>r.id===b.id)?.matrix??attempt?.refinedBlocks?.find(r=>r.id===b.id)?.matrix??transform;
      const {x,y,width,height}=b.bounds,points=[[x,y],[x+width,y],[x,y+height],[x+width,y+height]].map(([u,v])=>project(matrix,u,v));
      if(points.every(Boolean)){
        const sx=keyBackground.width/keyCapture.image.width,sy=keyBackground.height/keyCapture.image.height;
        const left=Math.max(0,Math.floor(Math.min(...points.map(p=>p.x))*sx)-12),top=Math.max(0,Math.floor(Math.min(...points.map(p=>p.y))*sy)-12),right=Math.min(keyBackground.width,Math.ceil(Math.max(...points.map(p=>p.x))*sx)+12),bottom=Math.min(keyBackground.height,Math.ceil(Math.max(...points.map(p=>p.y))*sy)+12);
        if(right>left&&bottom>top){const c=node('canvas');c.width=right-left;c.height=bottom-top;c.setAttribute('aria-label','Approximate photo crop for '+b.items.map(i=>i.id).join(', '));c.getContext('2d').drawImage(keyBackground,left,top,c.width,c.height,0,0,c.width,c.height);card.append(c);localCrop={canvas:c,left,top,sx,sy};}
      }
      if(!candidateMode()&&b.kind==='nr'&&localCrop&&observation.registration?.reasons?.length&&observation.registration.reasons.every(r=>r==='response-geometry')){
        const retry=node('button','Adjust '+b.items[0].id+' alignment');retry.type='button';const prompt=node('p');
        retry.onclick=()=>{if(keyRead||keyLocalJob||!keyCapture)return;const {canvas:c,left,top,sx,sy}=localCrop;const taps=[];const labels=['left 0','right 0','right 9','left 9'];retry.disabled=true;c.classList.add('nr-local-tap');prompt.textContent='Tap the center of the '+labels[0]+' bubble in this crop.';
          c.onclick=event=>{if(!keyCapture||keyRead)return;const rect=c.getBoundingClientRect(),x=(left+(event.clientX-rect.left)/rect.width*c.width)/sx,y=(top+(event.clientY-rect.top)/rect.height*c.height)/sy;taps.push({x,y});
            const ctx=c.getContext('2d');ctx.strokeStyle='#d45d22';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x*sx-left,y*sy-top,4,0,Math.PI*2);ctx.stroke();
            if(taps.length<4){prompt.textContent='Tap the center of the '+labels[taps.length]+' bubble.';return;}c.onclick=null;c.classList.remove('nr-local-tap');prompt.textContent='Checking the corrected grid…';
            const image=keyCapture.image,worker=new Worker(new URL('./omr-worker.js',import.meta.url),{type:'module'});keyLocalJob=worker;
            const timer=setTimeout(()=>{finish();prompt.textContent='Local retry timed out. Enter the answer manually or retry.';},20000);
            const finish=()=>{clearTimeout(timer);worker.terminate();if(keyLocalJob===worker)keyLocalJob=undefined;retry.disabled=false;};
            worker.onerror=()=>{finish();prompt.textContent='Local retry failed; enter the answer manually.';};
            worker.onmessage=({data})=>{finish();if(keyCapture?.image!==image)return;const result=data?.result,item=result?.items?.[0],field=[...byId('grading-key-inputs').querySelectorAll('[name]')].find(i=>i.name===item?.id);
              if(result?.status!=='review'||!field||item.review||item.status!=='single'){prompt.textContent='Grid or marks remain uncertain. Try again or enter the answer manually.';return;}
              prompt.textContent='Corrected grid suggests '+item.rawText.trimEnd()+'. Check against the original photo.';const use=node('button','Use this suggested answer');use.type='button';use.onclick=()=>{field.value=item.rawText.trimEnd();use.remove();prompt.textContent='Suggested answer entered; review before saving.';};card.append(use);};
            const pixels=image.pixels.data.slice();worker.postMessage({type:'retry-key-nr',jobId:1,profile,image:{id:image.id,width:image.width,height:image.height,pixels},options:{registration:observation.registration,blockId:b.id,anchors:taps}},[pixels.buffer]);
          };};card.append(retry,prompt);
      }
      for(const item of b.items){const button=node('button','Enter '+item.id+' manually');button.type='button';button.onclick=()=>{const input=[...byId('grading-key-inputs').querySelectorAll('[name]')].find(i=>i.name===item.id);input?.scrollIntoView({block:'center'});input?.focus();};card.append(button);}
      keyRegionReview.append(card);
    }
  }
  function clearKeyCapture(){
    keyLocalJob?.terminate();keyLocalJob=undefined;keySubmittedCorners=undefined;keyProvisionalPending=false;
    keyRegionReview.replaceChildren();
    keyCapture=undefined;keyAutoCorners=undefined;keyUndo=[];keyDrag=-1;keyCorners=[];keyFailure=undefined;keyManual=false;keyDiagnostic=undefined;keyDownload.hidden=true;
    keyRecovery.hidden=true;keyCanvas.width=1;keyCanvas.height=1;keyBackground.width=1;keyBackground.height=1;keyDetails.replaceChildren();
  }
  function paintKeyCapture(){
    if(!keyCapture)return;
    const image=keyCapture.image;
    if(keyBackground.width===1)sourceOnCanvas(keyBackground,image);
    const canvas=keyCanvas;canvas.width=keyBackground.width;canvas.height=keyBackground.height;
    const scale=canvas.width/image.width;
    const ctx=canvas.getContext('2d');ctx.drawImage(keyBackground,0,0);
    ctx.strokeStyle='#d45d22';ctx.fillStyle='#d45d22';ctx.lineWidth=Math.max(2,canvas.width/180);ctx.font=Math.max(16,canvas.width/22)+'px system-ui';
    const points=keyManual?keyCorners:keySubmittedCorners??keyFailure?.corners??[];
    canvas.dataset.corners=JSON.stringify(points);
    if(points.length===4){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x*scale,p.y*scale):ctx.moveTo(p.x*scale,p.y*scale));ctx.closePath();ctx.stroke();}
    ctx.save();ctx.scale(canvas.width/image.width,canvas.height/image.height);paintCornerMarkers(ctx,image,points,canvas.getBoundingClientRect().width,keyDrag);ctx.restore();
    if(!keyManual&&keyFailure?.bestAttempt){
      const attempt=keyFailure.bestAttempt;ctx.lineWidth=1.3;
      for(const b of selectedProfile.components){const m=attempt.refinedBlocks?.find(q=>q.id===b.id)?.matrix??attempt.transform,failed=attempt.geometry.blocks.find(q=>q.id===b.id)?.verified===false;ctx.strokeStyle=failed?'#b3261e':'#237651';
        for(const item of b.items)for(const c of item.choices??item.slots.flatMap(s=>s.choices)){
          const a=project(m,c.x,c.y),edge=project(m,c.x+c.radius,c.y);if(!a||!edge)continue;ctx.beginPath();ctx.arc(a.x*scale,a.y*scale,Math.hypot(edge.x-a.x,edge.y-a.y)*scale,0,Math.PI*2);ctx.stroke();
        }
      }
    }
    if(keyManual)keyHint.textContent=keyCorners.length===4?'Drag a numbered corner, or select one and tap its correct position. Then retry.':'Tap '+['top-left','top-right','bottom-right','bottom-left'][keyCorners.length]+' paper corner ('+(keyCorners.length+1)+'/4).';
    else keyHint.textContent=(keySubmittedCorners?'Your corrected paper corners are retained. ':'')+(keyFailure?.bestAttempt?'Best content alignment (green supported blocks; red unresolved blocks). Set paper corners only if the paper outline is wrong.':'Inspect the detected page outline. Set the four paper corners if the outline is incorrect.');
    keyTools.hidden=!keyManual;byId('classroom-key-reset-auto').disabled=keyAutoCorners?.length!==4||Boolean(keyRead);keyTarget.disabled=keyCorners.length!==4||Boolean(keyRead);byId('classroom-key-undo').disabled=!keyUndo.length||Boolean(keyRead);keyPlace.hidden=keyManual||!keyFailure?.canSetCorners;
    keyRetry.hidden=!keyManual;keyRetry.disabled=!validKeyCorners(keyCorners,image.width,image.height)||Boolean(keyRead);
  }
  keyPlace.onclick=()=>{if(!keyCapture||keyRead)return;keyManual=true;keyUndo=[];keyCorners=bounded(keyCorners.length===4?keyCorners:keyAutoCorners??keyFailure?.corners??insetCorners(keyCapture.image));if(keyCorners.length!==4)keyCorners=bounded(insetCorners(keyCapture.image));keyTarget.value='';paintKeyCapture();};
  byId('classroom-key-reset-auto').onclick=()=>{if(!keyCapture||keyRead||keyAutoCorners?.length!==4)return;remember();keyCorners=bounded(keyAutoCorners);keyTarget.value='';paintKeyCapture();};
  byId('classroom-key-start-over').onclick=()=>{if(keyRead)return;remember();keyCorners=[];keyTarget.value='';paintKeyCapture();};
  byId('classroom-key-undo').onclick=()=>{if(keyRead||!keyUndo.length)return;keyCorners=keyUndo.pop();keyTarget.value='';paintKeyCapture();};
  byId('classroom-key-cancel').onclick=()=>{if(keyRead)return;keyManual=false;keyCorners=copyCorners(keySubmittedCorners??keyFailure?.corners??[]);keyTarget.value='';paintKeyCapture();};
  byId('classroom-key-retry-auto').onclick=()=>{if(keyCapture&&!keyRead)readKeyPhoto(null);};
  function keyPoint(event){const rect=keyCanvas.getBoundingClientRect(),im=keyCapture.image;return bounded([{x:(event.clientX-rect.left)/rect.width*im.width,y:(event.clientY-rect.top)/rect.height*im.height}])[0];}
  keyCanvas.onpointerdown=event=>{
    if(!keyManual||!keyCapture||keyRead||event.button!==0)return;
    const point=keyPoint(event);
    if(keyCorners.length<4){remember();keyCorners.push(point);paintKeyCapture();return;}
    keyDrag=keyTarget.value!==''?Number(keyTarget.value):nearestCorner(keyCanvas,keyCapture.image,keyCorners,point);
    if(keyDrag<0)return;
    keyDragOriginal=copyCorners(keyCorners);keyCanvas.setPointerCapture(event.pointerId);keyCorners[keyDrag]=point;paintKeyCapture();
  };
  keyCanvas.onpointermove=event=>{if(keyDrag<0||!keyManual||!keyCapture||keyRead)return;keyCorners[keyDrag]=keyPoint(event);paintKeyCapture();};
  keyCanvas.onpointerup=event=>{if(keyDrag<0||!keyCapture)return;keyCorners[keyDrag]=keyPoint(event);keyUndo.push(keyDragOriginal);keyDrag=-1;keyTarget.value='';paintKeyCapture();};
  keyCanvas.onpointercancel=()=>{if(keyDrag<0)return;keyCorners=keyDragOriginal;keyDrag=-1;paintKeyCapture();};
  keyRetry.onclick=()=>{if(keyCapture&&!keyRead&&validKeyCorners(keyCorners,keyCapture.image.width,keyCapture.image.height))readKeyPhoto(null,keyCorners.map(p=>({...p})));};
  async function readKeyPhoto(file,corners){
    if(keySaving)return;
    if (!sameTemplate(keyTemplate, selected) || !selectedProfile) {
      say('Select the corresponding assessment before reading its marked answer key.');
      return;
    }
    invalidateKeyDraft();
    if(file)clearKeyCapture();
    keySubmittedCorners=corners?copyCorners(corners):undefined;keyProvisionalPending=false;keyLocalJob?.terminate();keyLocalJob=undefined;
    const controller = new AbortController();
    keyRead = controller;
    syncKeyControls();
    const { signal } = controller;
    const timeout = setTimeout(() => controller.abort(new DOMException('Key read timed out.', 'TimeoutError')), 75_000);
    const template = keyTemplate, profile = selectedProfile;
    const current=()=>!keyPanel.hidden&&template===keyTemplate&&controller===keyRead;
    say('Reading the photographed key. You’ll confirm every suggested answer.');
    try {
      const image = file
        ? await (isPdf(file) ? importPdfSheet(file, signal) : importWorkingImage(file, signal))
        : keyCapture?.image;
      corners ??= file ? image?.pdfCorners : undefined;
      signal.throwIfAborted();if(!image||!current())return;
      keyCapture={image,template};
      if(file){keyAutoCorners=image.pdfCorners??proposePageCorners(image)??undefined;sourceOnCanvas(keyBackground,image);}
      const useCandidate=candidateMode();
      const textSeed=corners??keyAutoCorners;
      async function readRegisteredKey(){
        const documentEvidence=profile.documentReferences?.length>=6&&textSeed?.length===4
          ?await documentSourceEvidence(image,pageTransform(profile.page,textSeed),profile,signal):[];
        signal.throwIfAborted();
        return new Promise((resolve, reject) => {
          signal.throwIfAborted();
          const worker = new Worker(new URL('./omr-worker.js', import.meta.url), { type: 'module' });
          function finish(error, result) {
            signal.removeEventListener('abort', abort);worker.terminate();
            if (error) reject(error);else resolve(result);
          }
          function abort() { finish(signal.reason); }
          signal.addEventListener('abort', abort, { once: true });
          worker.onmessage = ({ data }) => finish(data?.result ? null : new Error('The key could not be read.'), data?.result);
          worker.onerror = worker.onmessageerror = () => finish(new Error('The key could not be read.'));
          try {
            // Retain only a local in-memory working copy for same-photo retry.
            const pixels=image.pixels.data.slice();
            worker.postMessage({ type: 'read-profile', jobId: 1, profile,
              options: { batch: { profileId: profile.id, revision: profile.revision },allowPartialKey:true,documentEvidence,...(corners?{corners}:{}) },
              image: { id: image.id, width: image.width, height: image.height, pixels },
            }, [pixels.buffer]);
          } catch (error) { finish(error); }
        });
      }
      let usedFallback=false, retryEvidence;
      let observation=useCandidate
        ?await requestCandidate('read-profile-local',{profile,image:serializeImage(image),options:{batch:{profileId:profile.id,revision:profile.revision},allowPartialKey:true,scannerPdf:Boolean(file&&image.pdfCorners),...(corners?{corners}:{})}},signal)
        :await readRegisteredKey();
      if(current()&&useCandidate&&observation.captureId===image.id&&
          observation.status==='retake'&&observation.registration.reasons.includes('unobserved-geometry')){
        say('Checking the photographed key against the saved layout again…');
        try{
          const retry=await readRegisteredKey();
          if(retry.captureId===image.id){
            const {registration}=registrationDiagnostic(retry.registration,profile,image,'key');
            retryEvidence={status:retry.status,registration,suggestions:retry.items.filter(item=>
              item.status==='single'&&!item.review&&typeof item.rawText==='string'&&item.rawText.trim()).length};
          }else retryEvidence={status:'stale'};
          if(retry.captureId===image.id&&['read','partial'].includes(retry.status)&&retry.items.some(item=>
              item.status==='single'&&!item.review&&typeof item.rawText==='string'&&item.rawText.trim())){
            observation=retry;
            usedFallback=true;
          }
        }catch(error){
          if(signal.aborted)throw error;
          retryEvidence={status:'error'};
        }
      }
      if (!current()) return;
      if(observation.captureId!==image.id)throw Error('The key read returned a stale photograph. No answers were imported.');
      keyDiagnostic=registrationDiagnostic(observation.registration,profile,image,'key');keyDownload.hidden=false;
      if(retryEvidence)keyDiagnostic.keyRetry=retryEvidence;
      if(observation.status!=='read'&&observation.status!=='partial'){
        keyFailure=describeKeyRegistration(observation,profile);
        if(!corners&&keyFailure.corners.length===4)keyAutoCorners=copyCorners(keyFailure.corners);
        keyManual=false;keyCorners=copyCorners(corners??keyAutoCorners??[]);keyRecovery.hidden=false;keyPlace.hidden=!keyFailure.canSetCorners;
        const retryMessage=retryEvidence?.registration?describeKeyRegistration({registration:retryEvidence.registration},profile):null;
        const details=[...keyFailure.details];
        if(retryMessage)details.push(retryEvidence.status==='read'
          ?'The second alignment check passed, but it did not produce any clear marks.'
          :'Second alignment check: '+retryMessage.message,...retryMessage.details);
        else if(retryEvidence)details.push('The second alignment check could not complete.');
        keyDetails.replaceChildren(node('p',keyFailure.message),...details.map(d=>node('p',d)));
        paintKeyCapture();renderKeyRegionReview(observation,profile);
        if(!keyFailure.canSetCorners)keyHint.textContent='Choose another photograph or enter answers directly.';
        say('Key not registered. No answers imported. '+keyFailure.message);
        return;
      }
      const items = new Map(template.items.map(item => [item.id, item])), answers = {};
      for (const item of observation.items) {
        if (item.status === 'single' && !item.review && items.has(item.id) &&
            normalizeAnswer(items.get(item.id), item.rawText).status === 'valid') answers[item.id] = item.rawText.trimEnd();
      }
      const writingReview=observation.items.filter(i=>i.writingEvidence?.status==='review'||i.writingEvidence?.status==='advisory'&&(i.review||i.status!=='single')).map(i=>i.id+' writing boxes suggest '+i.writingEvidence.text);
      const corroborated=observation.items.filter(i=>i.writingEvidence?.status==='agreement').length;
      const partial=observation.items.filter(i=>i.writingEvidence?.status==='partial-agreement').length;
      const count = Object.keys(answers).length;
      const partialKey=observation.status==='partial';
      if(!partialKey){const registeredDiagnostic=keyDiagnostic;clearKeyCapture();keyDiagnostic=registeredDiagnostic;keyDownload.hidden=false;}
      else {keyFailure=describeKeyRegistration(observation,profile);keyManual=false;keyCorners=copyCorners(corners??keyAutoCorners??[]);keyRecovery.hidden=false;keyDetails.replaceChildren(node('p','Partial key: only independently corroborated regions are suggested. Complete unresolved answers before saving.'),...keyFailure.details.map(d=>node('p',d)));paintKeyCapture();renderKeyRegionReview(observation,profile);}
      if (!count&&!writingReview.length&&!partialKey) throw new Error('The layout registered, but no unambiguous answers were read. Enter the answers or photograph a clearly marked key.');
      // Preserve manually entered answers for unresolved responses.
      const provisional=observation.registration.authorization==='key-provisional-review';
      const apply=()=>guidedKey?mergeKeyDraft(answers,{replace:Boolean(!partialKey&&file&&!usedFallback)}):(()=>{let filled=0;for(const input of byId('grading-key-inputs').querySelectorAll('input, select'))if(Object.hasOwn(answers,input.name)&&((!partialKey&&file&&!usedFallback)||!input.value)){input.value=answers[input.name];filled++;}return {filled,preserved:0};})();
      if(provisional){
        keyProvisionalPending=true;
        const panel=node('section');panel.className='classroom-review-card';
        const prompt=observation.registration.reasons.includes('outside-response-print')
          ?'The response layout matches. Printing above or below the response area differs from the blank. Confirm the assessment and version on the photograph before reviewing the suggestions.'
          :'Check that this photograph is the selected assessment. The printed labels and response geometry support these suggestions, but some alignment evidence is unresolved. Every answer still requires your review.';
        panel.append(node('strong',count+' provisional answer suggestions available'),node('p',prompt));
        const accept=node('button','This is the correct key — show suggestions');accept.type='button';accept.onclick=()=>{if(keyRead||!keyCapture)return;const {filled,preserved}=apply();keyProvisionalPending=false;panel.remove();say(filled+' provisional answers inserted. '+(preserved?preserved+' existing answers preserved. ':'')+'Review all answers and complete the unresolved questions.');};
        panel.append(accept);keyRegionReview.prepend(panel);
        say('Partial key: '+count+' suggestions available after you confirm the photographed assessment. No answers imported yet.');return;
      }
      const {preserved}=apply();
      const missing = template.items.length - count;
      say(`${partialKey?'Partial key — ':''}${count} suggested answers. ${missing ? `Check the ${missing} unresolved or blank answers; existing entries were preserved. ` : ''}${preserved?preserved+' conflicting existing answers preserved. ':''}Review the key before confirming.${corroborated||partial?' Writing boxes corroborate '+corroborated+' complete NR answer(s) and part of '+partial+' more.':''}${writingReview.length?' Check handwriting suggestions (not imported): '+writingReview.join('; ')+'.':''}`);
    } catch (error) {
      if ((!signal.aborted || error.name === 'TimeoutError') && current()) {
        say(error.name === 'TimeoutError' ? 'Reading the key timed out. Choose another photo or enter the answers directly.' : error.message);
      }
    } finally {
      clearTimeout(timeout);
      if (keyRead === controller){keyRead = undefined;if(keyCapture&&!keyRecovery.hidden)paintKeyCapture();syncKeyControls();}
    }
  }
  if(guidedKey)keyPhoto.onchange=()=>{const file=keyPhoto.files[0];keyPhoto.value='';if(file)readKeyPhoto(file);};

  if (guidedKey) keyFile.onchange = async () => {
    const file = keyFile.files[0];
    keyFile.value = '';
    if (!file||keySaving||keyPanel.hidden) return;
    invalidateKeyDraft(); clearKeyCapture();
    const template = keyTemplate, generation=keyGeneration, operation={};
    keyJson=operation;syncKeyControls();say('Checking imported answer key…');
    const current=()=>!keyPanel.hidden&&template===keyTemplate&&generation===keyGeneration&&keyJson===operation;
    try {
      if (file.size > 128 * 1024) throw new Error('Use a JSON answer list smaller than 128 KiB.');
      const raw=await file.text();
      if(!current())return;
      const answers = validateKey(template, JSON.parse(raw));
      if (!Object.keys(answers).length) throw new Error('The file has no answers for this assessment.');
      const {filled,preserved}=mergeKeyDraft(answers,{replace:true});
      say(filled+' answers loaded. '+(preserved?preserved+' conflicting existing answers preserved. ':'')+'Review the answers before confirming.');
    } catch (error) { if(current())say(error.message); }
    finally {if(keyJson===operation){keyJson=undefined;syncKeyControls();}}
  };

  byId('grading-edit-key').onclick = () => showKey(selected);
  byId('grading-edit-saved-key').onclick = () => showKey(current()?.template);
  byId('grading-key-cancel').onclick = () => { if(keySaving)return;invalidateKeyDraft(); clearKeyCapture(); keyPanel.hidden = true; };
  keyPanel.onsubmit = (event) => {
    event.preventDefault();
    if(keySaving||keyJson||busy){say('Finish the current key operation before saving.');return;}
    if(keyLocalJob){say('Finish the local alignment retry before saving.');return;}
    if(keyProvisionalPending){say('Confirm the photographed assessment before saving the provisional key, or cancel.');return;}
    if (keyRead && !keyRead.signal.aborted) { say('Wait for the photographed key to finish reading.'); return; }
    act(async () => {
      const answers = Object.fromEntries([...new FormData(keyPanel)].filter(([, value]) => value !== ''));
      if (guidedKey && !Object.keys(answers).length) throw new Error('Enter at least one answer before confirming the key.');
      if(guidedKey&&keyCapture&&keyFailure&&Object.keys(answers).length<keyTemplate.items.length)throw Error('Complete the unresolved key responses before saving, or cancel and enter a new key directly.');
      if (guidedKey && Object.keys(answers).length < keyTemplate.items.length &&
          !confirm('Some questions have no answer. Leave them unscored?')) return;
      const dimensions = categoryFields();
      const configured = dimensions.some(({ name, values }) => name || values.length);
      if (configured && JSON.stringify(dimensions) !== JSON.stringify(activeDimensions)) {
        throw new Error('Update category choices before saving this key.');
      }
      const categories = configured ? validateCategories(keyTemplate, { dimensions, assignments: assignments() }) : undefined;
      const key = { id: uuid(), template: keyTemplate, answers: validateKey(keyTemplate, answers), createdAt: now(),
        ...(categories ? { categories } : {}) };
      keySaving=true;syncKeyControls();
      try{
        await saveKey(key);
        stored.keys.push(key);
        clearKeyCapture(); keyPanel.hidden = true;
        say('Answer key saved locally as a new revision.');
        onKeySaved?.();
      }finally{keySaving=false;syncKeyControls();}
    });
  };

  picker.onchange = () => { if(busy){picker.value=active??'';return;}active = picker.value || undefined; render(); };
  byId('grading-item').onchange=()=>{
    const scan=current();if(!scan)return;
    renderedItemId=byId('grading-item').value;
    byId('grading-answer').value=reviewDrafts.get(draftId(scan.id,renderedItemId))??'';
  };
  byId('grading-answer').oninput=()=>{
    const scan=current();if(scan)reviewDrafts.set(draftId(scan.id,byId('grading-item').value),byId('grading-answer').value);
  };
  byId('grading-save').onclick = () => act(async () => {
    const scan = current();
    if (scan && isDraft(scan)) await persist(scan);
  });

  byId('grading-pending-open').onclick = async () => {
    const entry = pending.get(pendingPicker.value);
    if (!entry || photoJournalBusy) return;
    photoJournalBusy = true;
    showPending();
    try { await recover(entry); }
    catch (error) { say(`Could not reopen the pending capture. ${error.message}`); }
    finally { photoJournalBusy = false; showPending(); }
  };

  byId('grading-pending-delete').onclick = async () => {
    const entry = pending.get(pendingPicker.value);
    if (!entry || photoJournalBusy || !confirm('Discard this captured sheet?')) return;
    photoJournalBusy = true;
    showPending();
    try { await deletePendingCapture(entry.id); pending.delete(entry.id); say('Pending capture discarded.'); }
    catch (error) { say(`Could not discard the pending capture. ${error.message}`); }
    finally { photoJournalBusy = false; showPending(); }
  };

  async function update(scan, updated, key) {
    const version = uuid();
    const next = { ...updated, grade: gradeScan(updated, key), updatedAt: version };
    if (isDraft(scan)) inSession.set(scan.id, next);
    else {
      const saved = await saveScan({ ...next, previousUpdate: scan.updatedAt });
      stored.scans = stored.scans.map((old) => old.id === saved.id ? saved : old);
    }
  }

  async function applyDecision(scanId,itemId,kind,answer) {
    const scan = current();
    if(!scan||scan.id!==scanId||isDraft(scan)||saving.has(scan.id))throw Error('The selected result changed or is not saved. Reopen it before editing.');
    await update(scan, addDecision(scan, itemId, kind, answer), keyOf(scan.keyId));
    reviewDrafts.delete(draftId(scan.id,itemId));
    say(itemId+' review updated locally.');
  }

  for (const kind of ['correct', 'award', 'deny', 'undo']) {
    byId('grading-' + kind).onclick = () => act(async () => {
      const scan=current();
      await applyDecision(scan?.id,byId('grading-item').value,kind,byId('grading-answer').value);
    });
  }

  byId('grading-regrade').onclick = () => act(async () => {
    const scan = current();
    const key = latest(scan?.template);
    if (!scan || isDraft(scan) || !key || !confirm('Regrade this result using the newest compatible key?')) return;
    await update(scan, { ...scan, keyId: key.id, regrades: [...(scan.regrades ?? []),
      { previousKeyId: scan.keyId, keyId: key.id, at: now() }] }, key);
    say('Regraded against the latest key.');
  });

  byId('grading-repeat').onclick = () => {
    const scan = current();
    if(!scan||busy||isDraft(scan)||!sameTemplate(scan.template,selected)||candidateMode()&&!batchContext)return;
    if(!confirm(`Confirm the next scan is the same physical sheet as ${scan.label}.`))return;
    rescan={scan,reuse:Boolean(scan.history.length&&confirm('Reuse the previous corrections and credit decisions on this rescan?'))};
    showRescan();
    // A saved result with unresolved marks must still be rescan-able. Do not
    // force the teacher to resolve every ambiguity just to expose the camera.
    if(candidateMode()&&onRescanRequested?.()===false){rescan=undefined;showRescan();}
  };
  byId('grading-cancel-rescan').onclick = () => { rescan = undefined; showRescan();onUpdate?.(); };
  byId('grading-delete-photo').onclick = () => act(async () => {
    const scan = current();
    if (scan && !isDraft(scan) && confirm('Delete the retained photograph from this device?')) {
      await update(scan, { ...scan, photo: null, photoStatus: 'deleted' }, keyOf(scan.keyId));
      say('Photograph deleted. The grading record remains.');
    }
  });

  function batch(scan) {
    return scan ? records().filter(({ batchId: id }) => id === scan.batchId) : [];
  }

  for (const [id, wholeBatch] of [['grading-delete-result', false], ['grading-delete-batch', true]]) {
    byId(id).onclick = () => act(async () => {
      const scan = current();
      if(!scan||saving.size)return;
      const targets=wholeBatch?batch(scan):[scan];
      if(targets.some(isDraft))throw Error('Save the unfinished result before deleting results.');
      const pendingCount=[...pending.values()].filter(p=>p.batchId===scan.batchId&&!inSession.has(p.id)).length;
      if(!confirm(wholeBatch?'Delete '+targets.length+' saved result(s) and photographs in this batch? '+(pendingCount?pendingCount+' pending capture(s) will remain available separately.':''):'Delete '+scan.label+' and its retained photograph?'))return;
      const ids=targets.map(record=>record.id);
      await deleteScans(ids);
      for (const id of ids) { inSession.delete(id); pending.delete(id);for(const k of reviewDrafts.keys())if(JSON.parse(k)[0]===id)reviewDrafts.delete(k); }
      stored.scans = stored.scans.filter((record) => !ids.includes(record.id));
      if (rescan && ids.includes(rescan.scan.id)) { rescan = undefined; showRescan(); }
      active = undefined;
      say('Results deleted locally.');
    });
  }

  async function download(content, type, filename) {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = node('a', 'Download ' + filename);
    link.href = url;
    link.download = filename;
    const output = byId('grading-download');
    if (output.firstChild?.href) URL.revokeObjectURL(output.firstChild.href);
    output.replaceChildren(link);
    // Keep an explicit link so iPhone can download with a fresh user gesture
    // even if building a large backup outlasted the initial gesture.
    link.focus();
    say('Export ready. Tap the download link.');
  }

  byId('grading-csv').onclick = () => act(async () => {
    const scans = batch(current()).filter((scan) => !isDraft(scan));
    if (!scans.length) throw new Error('Choose a result to export its batch.');
    await download(exportCsv(scans), 'text/csv', 'scree-grades.csv');
  });
  byId('grading-json').onclick = () => act(async () => {
    const scans = stored.scans;
    if(pending.size&&!confirm('This backup contains saved results and keys only. '+pending.size+' unfinished capture(s) are not included. Export saved results anyway?'))return;
    const backup = await createBackup({ keys: stored.keys, scans },
      (done, total) => say(`Preparing backup · ${done} of ${total} results`));
    await download(backup, 'application/json', 'scree-backup.json');
  });
  const importInput = byId('grading-import');
  importInput.onchange = () => {
    const file = importInput.files[0];
    importInput.value = '';
    if (!file) return;
    act(async () => {
      say('Checking backup…');
      const backup = await parseBackupFile(file, (done) => say(`Checking backup · ${done} results verified`));
      if (backup.scans.some(({ id }) => inSession.has(id)||pending.has(id))) throw new Error('Backup conflicts with an unfinished capture. Resume or explicitly discard it before restoring.');
      say('Saving verified backup locally…');
      await restoreGrading(backup);
      await refresh();
      say('Backup restored locally.');
    });
  };

  const ready = refresh().then(async () => {
    for (const entry of await loadPendingCaptures(scope)) pending.set(entry.id, entry);
    render();
  });
  ready.catch((error) => say(`Saved results unavailable. ${error.message}`));
  return { select, observe, ready, stageCapture, setBatch, openKey(){showKey(selected);}, get keySaving(){return keySaving;},
    savedGrade(id){return stored.scans.find(scan=>scan.id===id)?.grade;},
    closeResult() { if (active) { active = undefined; render(); } },
    focusResult(id) { if (id && id !== active && records().some(r=>r.id===id)&&!busy) { active = id; render(); } },
    hasCompatibleKey(profile,id){return Boolean(id&&profile&&sameTemplate(keyOf(id)?.template,templateSnapshot(profile)));},
    get selectedResult(){const scan=current();return scan?{id:scan.id,batchId:scan.batchId,pending:scan.grade.pending,draft:isDraft(scan)}:null;},
    get resultBusy(){return busy||photoJournalBusy;},
    get rescanPending(){return Boolean(rescan);},
    keyFor(profile) { return profile ? latest(templateSnapshot(profile)) : undefined; },
    canAdvance(id) {
      const scan = stored.scans.find(scan => scan.id === id);
      return Boolean(scan?.keyId && (candidateMode() || scan.grade.pending === 0) &&
        !busy && !saving.has(id) && !pending.has(id));
    },
  };
}
