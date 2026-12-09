import { requestCandidate, serializeImage } from './cp29/local.js';
import { gradeScan, normalizeAnswer, templateSnapshot } from './grading.js';
import { pageTransform } from './markerless-registration.js';
import { importPdfSheet, isPdf, openPdf } from './pdf-input.js';
import { discoverScannerProfile } from './scanner-layout.js';
import { deriveScannerReference } from './scanner-reference.js';

export async function markTwoPdfs(keyFile, stackFile, signal, progress) {
  if (!isPdf(keyFile) || !isPdf(stackFile)) throw new Error('Choose two PDF files.');
  progress('Opening the answer key and student stack…');
  const keyImage = await importPdfSheet(keyFile, signal);
  const pdf = await openPdf(stackFile, signal);
  try {
    const landscape = keyImage.width > keyImage.height;
    const page = { width: landscape ? 792 : 612, height: landscape ? 612 : 792,
      orientation: landscape ? 'landscape' : 'portrait', units: 'pt', origin: 'top-left' };
    const blank = await deriveScannerReference(keyImage, pdf, signal,
      (index, count) => progress('Matching sample page ' + index + ' of ' + count + '…'));
    progress('Finding the response layout…');
    const profile = await discoverScannerProfile(blank, page, blank.pdfCorners, signal);
    progress('Checking the layout and reading the answer key…');
    const reference = { image: serializeImage(blank), corners: blank.pdfCorners,
      matrix: pageTransform(page, blank.pdfCorners) };
    const envelope = await requestCandidate('enroll-profile', { profile, reference }, signal);
    const batch = { profileId: profile.id, revision: profile.revision };
    const read = (image, isKey = false) => requestCandidate('read-profile', {
      profile, envelope, image: serializeImage(image),
      options: { batch, corners: image.pdfCorners, scannerPdf: true, studentMarking: !isKey, allowPartialKey: isKey },
    }, signal);
    const keyRead = await read(keyImage, true);
    if (keyRead.status !== 'read') throw new Error('The answer key could not be verified against the detected layout (' + keyRead.registration.reasons.join(', ') + ').');
    const template = templateSnapshot(profile);
    const readings = new Map(keyRead.items.map(item => [item.id, item]));
    const answers = {};
    const unclear = [];
    for (const item of template.items) {
      const read = readings.get(item.id);
      if (read?.status === 'single' && !read.review && normalizeAnswer(item, read.rawText).status === 'valid') {
        answers[item.id] = read.rawText;
      } else unclear.push(item.id);
    }
    if (unclear.length) throw new Error('The key has missing or ambiguous answers for ' + unclear.join(', ') + '. Check those marks before running the batch.');
    const key = { template, answers };
    const results = [];
    for (let page = 1; page <= pdf.count; page++) {
      signal.throwIfAborted();
      progress('Marking student page ' + page + ' of ' + pdf.count + '…');
      try {
        const observation = await read(await pdf.render(page));
        if (observation.status !== 'read') {
          results.push({ page, error: observation.registration.reasons.join(', ') || 'Page could not be aligned' });
          continue;
        }
        results.push({ page, grade: gradeScan({ template, observation, history: [] }, key) });
      } catch (error) {
        signal.throwIfAborted();
        results.push({ page, error: error.message });
      }
    }
    return { results, answers };
  } finally {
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
      grade.items.filter(item => item.pending).map(item => item.id + ' ' + item.reason).join(' | '),
      ...grade.items.map(item => item.effective ?? '')];
  });
  const cell = value => {
    const text = String(value);
    return '"' + (/^\s*[=+\-@]|^[\t\r\n]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
  };
  return [fields, ...rows].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
