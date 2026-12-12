const name = 'talus-scree-mark-classroom-alberta-scanner-test';
const tables = ['keys', 'scans', 'captures'];

// WebKit can reject Blob/File values at the IndexedDB object-store boundary.
// Persist the exact PNG bytes instead; callers and existing backups retain the
// same Blob API. Legacy Blob records and deleted (null) photos remain readable.
export async function encodeStoredPhoto(record) {
  if (!(record?.photo instanceof Blob)) return record;
  const { photo }=record;
  return {...record,photo:{encoding:'arraybuffer-v1',type:photo.type,bytes:await photo.arrayBuffer()}};
}
let binaryPhotos=false;
const blobWriteFailure=error=>error?.name==='DataCloneError'||/preparing Blob\/File data/i.test(String(error?.message??error));
// Keep the legacy representation on browsers that can store it; retry only
// a photo serialization failure (never quota, duplicate ID or version errors).
async function writePhotoRecords(records,write){
  if(binaryPhotos)return write(await Promise.all(records.map(encodeStoredPhoto)));
  try{return await write(records);}
  catch(error){
    if(!records.some(r=>r?.photo instanceof Blob)||!blobWriteFailure(error))throw error;
    binaryPhotos=true;
    return write(await Promise.all(records.map(encodeStoredPhoto)));
  }
}
export function decodeStoredPhoto(record) {
  const photo=record?.photo;
  if(photo?.encoding!=='arraybuffer-v1')return record;
  if(!(photo.bytes instanceof ArrayBuffer)||typeof photo.type!=='string')throw new Error('Invalid locally stored photograph.');
  return {...record,photo:new Blob([photo.bytes],{type:photo.type})};
}

async function transaction(mode, action) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    let missing = false;
    let abandoned = false;
    request.onupgradeneeded = () => {
      if (mode === 'readonly' || abandoned) {
        missing = mode === 'readonly';
        request.transaction.abort();
        return;
      }
      for (const table of tables) request.result.createObjectStore(table, { keyPath: 'id' });
    };
    request.onerror = () => missing ? resolve(null) : reject(request.error);
    request.onblocked = () => {
      abandoned = true;
      reject(new Error('Close other tabs using Scree Mark and try again.'));
    };
    request.onsuccess = () => {
      if (abandoned) { request.result.close(); return; }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
  if (!db) return { keys: [], scans: [] };
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(tables, mode);
      const stores = Object.fromEntries(tables.map((table) => [table, tx.objectStore(table)]));
      let result;
      let error;
      const abort = (reason) => { error = reason; tx.abort(); };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(error ?? tx.error ?? new Error('The local write did not complete.'));
      try {
        action(stores, (value) => { result = value; }, abort);
      } catch (reason) {
        abort(reason);
      }
    });
  } finally {
    db.close();
  }
}

export async function loadGrading() {
  const result=await transaction('readonly', ({ keys, scans }, complete) => {
    const keyRequest = keys.getAll();
    const scanRequest = scans.getAll();
    scanRequest.onsuccess = () => complete({ keys: keyRequest.result, scans: scanRequest.result });
  });
  return {...result,scans:result.scans.map(decodeStoredPhoto)};
}

export function saveKey(key) {
  return transaction('readwrite', ({ keys }) => keys.add(key));
}

export async function saveScan(scan, { create = false } = {}) {
  const result=await writePhotoRecords([scan],([encoded])=>transaction('readwrite', ({ scans }, complete, abort) => {
    if (create) {
      scans.add(encoded);
      return;
    }
    const request = scans.get(scan.id);
    request.onsuccess = () => {
      if (!request.result || request.result.updatedAt !== scan.previousUpdate) {
        abort(new Error('This result changed in another view. Reopen it before editing.'));
        return;
      }
      const { previousUpdate, ...record } = encoded;
      scans.put(record);
      complete(record);
    };
  }));
  return decodeStoredPhoto(result);
}

export function deleteScans(ids) {
  return transaction('readwrite', ({ scans, captures }) => {
    for (const id of ids) { scans.delete(id); captures.delete(id); }
  });
}

export async function restoreGrading(backup) {
  // If necessary encode outside the transaction. Restore remains atomic.
  // add() aborts the whole transaction on an existing scan ID. Existing
  // byte-equivalent key records may be shared by older and restored batches.
  return writePhotoRecords(backup.scans,encoded=>transaction('readwrite', ({ keys, scans, captures }, _complete, abort) => {
    for (const key of backup.keys) {
      const request = keys.get(key.id);
      request.onsuccess = () => {
        if (!request.result) keys.add(key);
        else if (JSON.stringify(request.result) !== JSON.stringify(key)) abort(new Error('An existing answer key has a conflicting ID.'));
      };
    }
    let index = 0;
    function writeNext() {
      const scan = encoded[index++];
      if (!scan) return;
      // A backup must not consume an unrelated in-progress capture.
      // Check in the same transaction so a second tab cannot race restore.
      const existing=captures.get(scan.id);
      existing.onsuccess=()=>{
        if(existing.result)return abort(new Error('Backup conflicts with a pending capture. Resume or explicitly discard that capture before restoring.'));
        scans.add(scan).onsuccess=writeNext;
      };
    }
    writeNext();
  }));
}

export async function loadPendingCaptures(scope) {
  const result = await transaction('readonly', ({ captures }, complete) => {
    const request = captures.getAll();
    request.onsuccess = () => complete(request.result.filter((capture) => capture.scope === scope));
  });
  return Array.isArray(result) ? result.map(decodeStoredPhoto) : [];
}

export async function savePendingCapture(capture) {
  return writePhotoRecords([capture],([encoded])=>transaction('readwrite', ({ captures }) => captures.add(encoded)));
}

// Preserve original capture identity, key, photo and rescan history.
export async function updatePendingCorners(entry,corners){
  const result=await transaction('readwrite',({captures},complete,abort)=>{
    const request=captures.get(entry.id);
    request.onsuccess=()=>{
      const live=request.result;
      if(!live||live.scope!==entry.scope||live.sessionId!==entry.sessionId||live.batchId!==entry.batchId||live.keyId!==entry.keyId||live.profileId!==entry.profileId||live.revision!==entry.revision)
        return abort(new Error('Pending capture changed or was removed. Reopen the saved capture.'));
      const next={...live,corners:corners?.map(p=>({...p}))};
      captures.put(next);complete(next);
    };
  });
  return decodeStoredPhoto(result);
}

export function deletePendingCapture(id) {
  return transaction('readwrite', ({ captures }) => captures.delete(id));
}

export async function completeCapture(scan, scope) {
  const result=await transaction('readwrite', ({ scans, captures }, complete, abort) => {
    const request = captures.get(scan.id);
    request.onsuccess = () => {
      const capture = request.result;
      if (!capture || capture.scope !== scope || capture.batchId !== scan.batchId ||
          capture.profileId !== scan.template.id || capture.revision !== scan.template.revision || capture.keyId !== scan.keyId) {
        abort(new Error('The captured sheet changed, was discarded, or was already graded.'));
        return;
      }
      const record = { ...scan, photo: capture.photo };
      scans.add(record);
      captures.delete(scan.id);
      complete(record);
    };
  });
  return decodeStoredPhoto(result);
}

// Recovery metadata is scoped to the app path.
export function readActiveBatch(storage, scope) {
  try {
    const value = JSON.parse(storage.getItem('scree-active-batch:' + scope) ?? 'null');
    if (typeof value?.id === 'string' && value.id && typeof value.profileId === 'string' && value.profileId &&
        Number.isSafeInteger(value.revision) && value.revision > 0) return value;
  } catch { /* An unreadable checkpoint cannot authorize a sheet. */ }
}

export function writeActiveBatch(storage, scope, next, previous) {
  const field = 'scree-active-batch:' + scope;
  if (next) storage.setItem(field, JSON.stringify(next));
  else if (previous && readActiveBatch(storage, scope)?.id === previous.id) storage.removeItem(field);
}
