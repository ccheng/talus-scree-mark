import {candidateMode,binding} from './cp29/adapter.js';
import {getEnrollment,putEnrollment,removeEnrollment,requestCandidate,serializeImage} from './cp29/local.js';
import { enrollReferencePatches } from './cpas-recognition/compact-reference.js';
import { blankReference, referenceKey as evidenceKey } from './cpas-recognition/reference-store.js';
import { toGrayImage } from './omr-image.js';
import { createProfileEditor, insetCorners, nearestCorner, paintCornerMarkers, sourceOnCanvas } from './profile-editor.js';
import { proposePageCorners } from './markerless-registration.js';
import { readActiveBatch, writeActiveBatch } from './grading-store.js';
import { deleteProfile, listProfiles, saveProfile } from './profile-store.js';

const byId = (id) => document.getElementById(id);
const referenceKey = 'reference';
const key = ({ id, revision }) => `${id}@${revision}`;

export function createProfileWorkspace({ image, onChanged, requestBlank, read, onEditorClosed, onCaptureRequested, onBatchChanged, scope, classroom = false, canStart = () => true, canAdvance = () => true, sessionKey = () => undefined, canResume = () => true }) {
  const selector = byId('profile-selector');
  const profileStatus = byId('profile-status');
  const management = byId('profile-management');
  const manualPanel = byId('scan-corner-panel');
  const manualCanvas = byId('scan-corner-canvas');
  const manualBackground = document.createElement('canvas');
  const manual = byId('manual-corners');
  const scanCompleted = byId('scan-completed');
  const scanNext = byId('scan-next');
  const endBatch = byId('end-batch');
  const userCorners = [];
  const scanTarget=byId('scan-corner-target');
  const cornerUndo=[];
  let dragOriginal;
  const rememberScan=()=>{cornerUndo.push(structuredClone(userCorners));if(cornerUndo.length>20)cornerUndo.shift();};
  const restoreScan=points=>userCorners.splice(0,userCorners.length,...structuredClone(points));
  let selectedKey = referenceKey;
  let profiles = [];
  let latest = new Map();
  let manageAction = null;
  let activeCorners;
  let estimatedCorners;
  let dragCorner = -1;
  let activeBatch;
  let refreshSequence = 0;
  let resumeInitial = true;

  function selected() {
    return profiles.find((profile) => key(profile) === selectedKey);
  }

  function label() {
    const active = selected();
    byId('profile-pin').textContent = active
      ? activeBatch
        ? `Batch active for ${active.name}, revision ${active.revision}.`
        : `${active.name}, revision ${active.revision}, selected.`
      : (classroom||candidateMode()) ? 'Import a blank answer sheet to prepare a new assessment.' : 'Coded reference sheet selected.';
    scanCompleted.hidden = !active || Boolean(activeBatch);
    if(candidateMode())scanCompleted.disabled=!active||!canStart(active)||editor.active;
    scanNext.hidden = !activeBatch || !image();
    byId('profile-advanced').hidden = !active;

    endBatch.hidden = !activeBatch;
    for (const control of ['revise-profile', 'rename-profile']) {
      const button = byId(control);
      button.hidden = !active || latest.get(active.id) !== active.revision;
    }
    byId('delete-profile').hidden = !active;
  }

  function actions() {
    const enabled = Boolean(image() && activeBatch && selected() && !editor.active);
    scanNext.hidden = !enabled;
    if(candidateMode())scanNext.disabled=!enabled||!canAdvance(image()?.id);
    byId('scan-registration').hidden = !enabled;
    manual.hidden = !enabled;
  }

  function clearBatch() {
    const previous = activeBatch;
    activeBatch = undefined;
    try { writeActiveBatch(localStorage, scope, undefined, previous); }
    catch (error) { profileStatus.textContent = `Could not clear the saved batch checkpoint. ${error.message}`; }
    label();
    onBatchChanged(undefined);
  }

  function closeManual() {
    manualPanel.hidden = true;
    manualCanvas.width = manualCanvas.height = manualBackground.width = manualBackground.height = 1;
    userCorners.length = 0;
    dragCorner = -1;
  }

  function resetCapture() {
    activeCorners = undefined;
    estimatedCorners = undefined;
    closeManual();
    actions();
  }

  function reset({ end = false } = {}) {
    if (end) clearBatch();
    editor.close();
    resetCapture();
  }

  async function refresh(want) {
    const transaction = ++refreshSequence;
    try {
      const all = await listProfiles({ allRevisions: true });
      if (transaction !== refreshSequence) return;
      profiles = all.sort((a, b) => a.name.localeCompare(b.name) || b.revision - a.revision);
      latest = new Map();
      for (const profile of profiles) latest.set(profile.id, Math.max(latest.get(profile.id) ?? 0, profile.revision));
      const previous = selectedKey;
      selector.replaceChildren(new Option((classroom||candidateMode()) ? 'Select an assessment' : 'Coded reference sheet (M2)', referenceKey), ...profiles.map((profile) =>
        new Option(`${profile.name} (revision ${profile.revision})`, key(profile))));
      const resume = resumeInitial ? readActiveBatch(localStorage, scope) : undefined;
      resumeInitial = false;
      const target = want ?? (resume ? key({ id: resume.profileId, revision: resume.revision }) : selectedKey);
      selectedKey = profiles.some((profile) => key(profile) === target) ? target : referenceKey;
      selector.value = selectedKey;
      label();
      if (resume && selectedKey !== referenceKey && want === undefined) {
        activeBatch = Object.freeze(resume);
        label();
        resetCapture();
        onBatchChanged(activeBatch);
        onChanged();
        profileStatus.textContent = 'Resumed the saved grading batch.';
      } else if (previous !== selectedKey) {
        const wasActive = Boolean(activeBatch);
        clearBatch();
        resetCapture();
        onChanged({ clearImage: wasActive });
      }
    } catch (error) {
      profileStatus.textContent = `Saved profiles are unavailable. ${error.message}`;
    }
  }

  const editor = createProfileEditor({
    classroom,
    async onSave(profile, evidence) {
      let cp29Envelope;
      if(candidateMode()){
        if(!evidence?.cp29Reference)throw Error('Confirm the blank sheet before saving a CP29 template.');
        profileStatus.textContent='Validating CP29 blank evidence…';
        const {image,matrix,corners}=evidence.cp29Reference;
        cp29Envelope=await requestCandidate('enroll-profile',{profile,reference:{image:serializeImage(image),matrix,corners}});
      }
      const saved = await saveProfile(profile);
      let previewNote = '';
      if(cp29Envelope){try{await putEnrollment(saved,cp29Envelope);previewNote=' CP29 blank evidence saved locally.';}catch{previewNote=' CP29 evidence could not be saved. Revise the template before marking.';}}
      if (evidence) {
        const key = evidenceKey(saved);
        try {
          if (evidence.reference) {
            const { image, matrix } = evidence.reference;
            const envelope = enrollReferencePatches(toGrayImage(image), saved, { status: 'registered', pageToSource: matrix },
              { confirmedBlank: true });
            if (envelope.usable.some(Boolean)) {
              await blankReference(key, 'save', envelope);
              previewNote = ' Compact recognition samples saved.';
            } else previewNote = ' The blank did not yield usable recognition samples.';
          }
          if (Object.keys(evidence.boxes).length) await blankReference('handwriting:' + key, 'save', evidence.boxes);
        } catch { previewNote += ' Experimental evidence could not be saved.'; }
      }
      editor.close();
      await refresh(key(saved));
      profileStatus.textContent = classroom ? `Saved the layout for ${saved.name}. Confirm its answer key before marking.${previewNote}` :
        `Saved ${saved.name}, revision ${saved.revision}. Select Scan completed sheet when you are ready.${previewNote}`;
      onEditorClosed(true);
    },
    onClose() { actions(); onEditorClosed(false); },
  });

  function beginBlank(prior) {
    if(editor.saving)return;
    if(editor.active&&!confirm('Discard the current unsaved layout and import another blank?'))return;
    clearBatch();
    editor.close();
    closeManagement();
    resetCapture();
    onChanged({ clearImage: true });
    requestBlank(prior);
    profileStatus.textContent = 'Choose a one-page blank PDF, JPEG or PNG to set up this profile.';
  }

  function acceptImage(next, intent) {
    editor.close();
    resetCapture();
    if (intent?.purpose !== 'blank') return;
    editor.open(next, intent.prior);
    onChanged();
    actions();
  }

  function closeManagement() {
    management.hidden = true;
    manageAction = null;
  }

  function selectManagement(action) {
    const profile = selected();
    if (!profile) return;
    manageAction = { action, profile };
    const rename = action === 'rename';
    management.hidden = false;
    byId('rename-profile-label').hidden = !rename;
    byId('rename-profile-name').required = rename;
    byId('rename-profile-name').value = rename ? profile.name : '';
    byId('profile-management-message').textContent = rename
      ? 'Renaming saves a new revision with unchanged bubble positions.'
      : `Delete all stored revisions of ${profile.name} from this device?`;
    (rename ? byId('rename-profile-name') : byId('confirm-profile-management')).focus();
  }

  selector.addEventListener('change', () => {
    if(editor.saving||editor.active&&!confirm('Discard the current unsaved layout and change assessment?')){selector.value=selectedKey;return;}
    editor.close();
    closeManagement();
    selectedKey = selector.value;
    clearBatch();
    resetCapture();
    onChanged({ clearImage: true });
  });
  scanCompleted.addEventListener('click', () => {
    const profile = selected();
    if (!profile || activeBatch || editor.active || !canStart(profile)) return;
    closeManagement();
    const keyId = sessionKey(profile);
    const next = Object.freeze({ id: crypto.randomUUID(), profileId: profile.id, revision: profile.revision,
      ...(keyId ? { keyId } : {}) });
    try { writeActiveBatch(localStorage, scope, next); }
    catch (error) { profileStatus.textContent = `Could not save the batch checkpoint. ${error.message}`; return; }
    activeBatch = next;
    onBatchChanged(activeBatch);
    label();
    resetCapture();
    onCaptureRequested();
  });
  scanNext.addEventListener('click', () => {
    if (!activeBatch || editor.active || !canAdvance(image()?.id)) return;
    resetCapture();
    onCaptureRequested({ next: true });
  });
  endBatch.addEventListener('click', () => {
    if (!activeBatch) return;
    clearBatch();
    resetCapture();
    onChanged({ clearImage: true });
    scanCompleted.focus();
  });
  byId('setup-profile').addEventListener('click', () => beginBlank());
  byId('revise-profile').addEventListener('click', () => beginBlank(selected()));
  byId('rename-profile').addEventListener('click', () => selectManagement('rename'));
  byId('delete-profile').addEventListener('click', () => selectManagement('delete'));
  byId('cancel-profile-management').addEventListener('click', closeManagement);
  management.addEventListener('submit', async (event) => {
    event.preventDefault();
    const intent = manageAction;
    if (!intent) return;
    const button = byId('confirm-profile-management');
    button.disabled = true;
    try {
      const { action, profile } = intent;
      if (action === 'delete') {
        for(const revision of profiles.filter(p=>p.id===profile.id))await removeEnrollment(revision);
        await deleteProfile(profile.id);
        await refresh(referenceKey);
        profileStatus.textContent = 'Profile and its revisions deleted.';
      } else {
        const updated = await saveProfile({
          ...profile, name: byId('rename-profile-name').value.trim(), revision: profile.revision + 1,
        });
        const previous=await getEnrollment(profile).catch(()=>null);
        if(previous)await putEnrollment(updated,{...previous,binding:binding(updated)}).catch(()=>{});
        await refresh(key(updated));
        profileStatus.textContent = `Saved ${updated.name}, revision ${updated.revision}.`;
      }
      closeManagement();
    } catch (error) {
      profileStatus.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  function showManual() {
    const current = image();
    if (!current) return;
    manualCanvas.width = manualBackground.width;
    manualCanvas.height = manualBackground.height;
    const context = manualCanvas.getContext('2d');
    context.drawImage(manualBackground, 0, 0);
    context.scale(manualCanvas.width / current.width, manualCanvas.height / current.height);
    paintCornerMarkers(context, current, userCorners, manualCanvas.getBoundingClientRect().width, dragCorner);
    manualCanvas.dataset.corners = JSON.stringify(userCorners);
    byId('apply-scan-corners').disabled = userCorners.length !== 4;
    scanTarget.disabled=userCorners.length!==4;byId('undo-scan-corners').disabled=!cornerUndo.length;
    byId('scan-corner-instruction').textContent=userCorners.length===4?'Drag a numbered handle, or select one corner and tap its correct position.':'Tap '+['top left','top right','bottom right','bottom left'][userCorners.length]+' ('+(userCorners.length+1)+'/4).';
  }

  manual.addEventListener('click', () => {
    if (!image() || !activeBatch) return;
    onChanged();
    seedCorners();cornerUndo.length=0;scanTarget.value='';
    sourceOnCanvas(manualBackground, image());
    manualPanel.hidden = false;
    showManual();
    actions();
  });
  function seedCorners() {
    const corners = activeCorners ?? estimatedCorners ?? proposePageCorners(image()) ?? insetCorners(image());
    userCorners.splice(0, userCorners.length, ...structuredClone(corners));
  }
  function cornerPoint(event) {
    const rect = manualCanvas.getBoundingClientRect();
    return {
      x: Math.min(image().width - 1, Math.max(0, (event.clientX - rect.left) * image().width / rect.width)),
      y: Math.min(image().height - 1, Math.max(0, (event.clientY - rect.top) * image().height / rect.height)),
    };
  }
  manualCanvas.addEventListener('pointerdown', (event) => {
    if (manualPanel.hidden || !image() || event.button !== 0) return;
    const point=cornerPoint(event);
    if(userCorners.length<4){rememberScan();userCorners.push(point);showManual();return;}
    dragCorner=scanTarget.value!==''?Number(scanTarget.value):nearestCorner(manualCanvas,image(),userCorners,point);
    if(dragCorner>=0){dragOriginal=structuredClone(userCorners);manualCanvas.setPointerCapture(event.pointerId);userCorners[dragCorner]=point;showManual();}
  });
  manualCanvas.addEventListener('pointermove', (event) => {
    if (dragCorner < 0 || !image()) return;
    userCorners[dragCorner] = cornerPoint(event);
    showManual();
  });
  manualCanvas.addEventListener('pointerup', (event) => {
    if (dragCorner < 0 || !image()) return;
    userCorners[dragCorner] = cornerPoint(event);
    cornerUndo.push(dragOriginal);dragCorner=-1;scanTarget.value='';
    showManual();
  });
  manualCanvas.addEventListener('pointercancel', () => {if(dragCorner>=0)restoreScan(dragOriginal);dragCorner=-1;showManual();});
  byId('reset-scan-corners').addEventListener('click',()=>{rememberScan();restoreScan(estimatedCorners??proposePageCorners(image())??insetCorners(image()));scanTarget.value='';showManual();});
  byId('undo-scan-corners').addEventListener('click',()=>{if(cornerUndo.length)restoreScan(cornerUndo.pop());scanTarget.value='';showManual();});
  byId('replace-scan-corners').addEventListener('click',()=>{rememberScan();userCorners.length=0;scanTarget.value='';showManual();});
  byId('retry-auto-scan-corners').addEventListener('click',()=>{activeCorners=undefined;closeManual();read();});
  byId('cancel-scan-corners').addEventListener('click', closeManual);
  byId('apply-scan-corners').addEventListener('click', () => {
    if (userCorners.length !== 4 || !activeBatch) return;
    activeCorners = userCorners.map(({ x, y }) => ({ x, y }));
    closeManual();
    read();
  });
  function scanOptions() {
    const profile = selected();
    if (!profile) return undefined;
    return { profile, options: { corners: activeCorners, batch: activeBatch } };
  }

  window.addEventListener('focus', () => refresh());
  refresh();
  return {
    acceptImage, scanOptions, resetCapture, reset, refreshControls(){label();actions();},
    requestRescan(){if(!activeBatch||editor.active)return false;resetCapture();onCaptureRequested();return true;},
    async resumeCapture(entry){
      if(editor.active||editor.saving)throw Error('Finish or cancel the open layout before resuming a capture.');
      const profile=profiles.find(p=>p.id===entry.profileId&&p.revision===entry.revision);
      if(!profile)throw Error('The original assessment revision is unavailable. Restore that template before resuming.');
      if(!canResume(profile,entry.keyId))throw Error('The original confirmed answer key is unavailable. Restore it before resuming.');
      if(activeBatch?.profileId===entry.profileId&&activeBatch?.revision===entry.revision&&activeBatch?.id===entry.sessionId)return true;
      if(!confirm('Resume '+entry.label+' in its original assessment session and saved answer key? '+(activeBatch?'This switches away from the current session. Saved work is retained.':'')))return false;
      const next=Object.freeze({id:entry.sessionId,profileId:entry.profileId,revision:entry.revision,keyId:entry.keyId});
      writeActiveBatch(localStorage,scope,next);
      selectedKey=key(profile);selector.value=selectedKey;activeBatch=next;
      onBatchChanged(next);label();resetCapture();onChanged({clearImage:true});
      profileStatus.textContent='Resumed original session for '+entry.label+'.';
      return true;
    },
    restoreCorners(corners) { activeCorners = corners; },
    get activeBatch() { return activeBatch; },
    get selectedProfile() { return selected(); },
    observeRegistration(registration) {
      const points = registration?.diagnostics?.pagePose?.corners;
      if (points?.length === 4 && !activeCorners) estimatedCorners = points;
    },
    get editing() { return editor.active; },
    get canRead() { return Boolean(activeBatch && selected()) || (!classroom && !candidateMode() && selectedKey === referenceKey); },
    get autoRead() { return Boolean(activeBatch); },
    get captureVisible() { return Boolean(activeBatch && selected()) || (!classroom && !candidateMode() && selectedKey === referenceKey); },
  };
}
