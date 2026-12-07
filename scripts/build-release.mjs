import { createHash } from 'node:crypto';
import { readFile, writeFile, access, readdir } from 'node:fs/promises';

const app = new URL('../app/', import.meta.url);
const index = new URL('index.html', app);
const precache = new URL('precache.generated.js', app);
const staticFiles = [
  'assets/icon-180.png',
  'assets/r8/group.json',
  'assets/r8/group-stable.json',
  'assets/r8/whole-ring.json',
  ...['convention','ring','count-recovery','reconstruct','arbitration','association','whole-ring','targeted','discovery','review'].map(module=>`src/r8/${module}.js`),
  ...['completion-native.json', 'completion.bin', 'adapted.f32', 'handwriting-gate.json', 'rec-r7-stacking-model.json']
    .map(file => `assets/cpas/${file}`),
  ...['completion', 'spatial', 'preview', 'forest', 'digit-cnn', 'handwriting', 'comparison-view', 'reference-store', 'compact-reference', 'handwriting-boxes', 'stacking', 'mc-comparison', 'nr-local-pose', 'nr-observability', 'recognition-convergence']
    .map(module => `src/cpas-recognition/${module}.js`),
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/psa-mc/glyph-bank.f32',
  'assets/psa-mc/glyph-bank.json',
  'assets/psa-nr/svm-meta.json',
  'assets/psa-nr/svm.f64',
  ...['interleaved', 'mc-only', 'mixed'].flatMap((variant) =>
    ['blank.png', 'filled.png', 'blank.pdf', 'filled.pdf', 'key.json'].map((file) => `fixtures/m3/${variant}-${file}`)),
  'index.html',
  'manifest.webmanifest',
  'reference/profile.js',
  'reference/profile.json',
  'reference/profile.sha256',
  'reference/reference-blank.pdf',
  'reference/reference-filled.pdf',
  'reference/reference-filled.png',
  'reference/reference-key.json',
  ...['engine','geometry','small-mc','observations','causal','structured-nr','nr-grammar','symbolic','assets','worker','adapter','local','discovery'].map(module => 'src/cp29/'+module+'.js'),
  'src/camera.js',
  'src/grading.js',
  'src/grading-store.js',
  'src/grading-export.js',
  'src/backup-stream.js',
  'src/grading-view.js',
  'src/key-registration.js',
  'src/image.js',
  'src/layout-discovery.js',
  'src/alberta-nr-detection.js',
  'src/alberta-nr-grid.js',
  'src/bubble-registration.js',
  'src/content-registration.js',
  'src/completed-structure.js',
  'src/document-semantics.js',
  'src/document-ocr.js',
  'assets/document-ocr/tesseract.min.js',
  'assets/document-ocr/worker.min.js',
  'assets/document-ocr/LICENSE-tesseract-js.md',
  'assets/document-ocr/tesseract-core-lstm.wasm.js',
  'assets/document-ocr/LICENSE-tesseract-core',
  'assets/document-ocr/eng.traineddata.gz',
  'assets/document-ocr/MODEL-NOTICE.txt',
  'assets/document-ocr/provenance.json',
  'src/completed-handwriting.js',
  'src/block-refinement.js',
  'src/printed-landmarks.js',
  'src/semantic-registration.js',
  'src/main.js',
  'src/classroom.js',
  'src/markerless-registration.js',
  'src/offline.js',
  'src/marks.js',
  'src/omr.js',
  'src/omr-image.js',
  'src/omr-worker.js',
  'src/profile-authoring.js',
  'src/profile-editor.js',
  'src/mirage/advice.js', 'src/mirage/client.js', 'src/mirage/worker.js',
  'src/ocr/adapter.js','src/ocr/tiny-client.js','src/ocr/tiny-worker.js','src/ocr/tiny-engine.js','src/ocr/evidence.js','src/ocr/ita.js','src/ocr/tiny-batch.js',
  'src/profile-omr.js',
  'src/profile-store.js',
  'src/profile-workspace.js',
  'src/psa-structured.js',
  'src/discovery-numbering.js',
  'src/profile-diagnostics.js',
  ...['raster', 'structure', 'worker', 'worker-client'].map((module) => `src/psa-mc/${module}.js`),
  'src/psa-nr-discovery.js',
  'src/semantic-nr-mapping.js',
  'src/nr-metrology.js',
  'src/corner-recheck.js',
  'src/semantic-review.js',
  'src/semantic-page-recovery.js',
  'src/nr-registration-advice.js',
  ...['geometry', 'pixels', 'hog', 'verifier', 'svm', 'worker', 'worker-client', 'semantic-lattice', 'semantic-structure', 'semantic-corrective', 'semantic-worker', 'structural-lattice', 'structural-recovery']
    .map((module) => `src/psa-nr/${module}.js`),
  'src/projective.js',
  'src/recognition-view.js',
  'src/reference-contract.js',
  'src/registration.js',
  'src/cp29/nr-convergence.js',
  'src/cp29/joint-ring-fit.js',
  'styles.css',
];
// Only the dedicated preview staging tree contains the model payload.
try{await access(new URL('assets/mirage/provenance.json',app));staticFiles.push(...['cactus.js','cactus.wasm','mirage.cact','LICENSE','provenance.json','MODEL-CARD.md'].map(f=>'assets/mirage/'+f));}catch{}
try{await access(new URL('assets/tiny-ocr/provenance.json',app));const names=await readdir(new URL('assets/tiny-ocr/',app));for(const f of ['det-inference.onnx','rec-inference.onnx','dict.json','ort.wasm.min.mjs','ort-wasm-simd-threaded.wasm','ort-wasm-simd-threaded.mjs','ORT-LICENSE','ORT-NOTICES'])if(!names.includes(f))throw Error('Missing Tiny OCR asset '+f);staticFiles.push(...names.sort().map(f=>'assets/tiny-ocr/'+f));}catch(e){if(e.code!=='ENOENT')throw e;}
const releaseTag = /(<meta name="scree-release" content=")[^"]+(")/;
const indexSource = await readFile(index, 'utf8');
if (!releaseTag.test(indexSource)) throw new Error('index.html needs a scree-release meta tag.');

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

const assets = new Map(await Promise.all(staticFiles.map(async (file) => [
  file,
  file === 'index.html'
    ? indexSource.replace(releaseTag, '$1release-template$2')
    : await readFile(new URL(file, app)),
])));
// Every relative JavaScript import in the shipped shell must also be cached.
for (const [file, bytes] of assets) {
  if (!file.endsWith('.js')||(file.startsWith('assets/document-ocr/')||file.startsWith('assets/mirage/'))) continue;
  const source = String(bytes);
  const pattern = /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"]([^'"]+\.js)['"]/g;
  for (const [, dependency] of source.matchAll(pattern)) {
    if (!dependency.startsWith('.')) continue;
    const resolved = new URL(dependency, new URL(file, app));
    const relative = resolved.href.slice(app.href.length);
    if (!resolved.href.startsWith(app.href) || !assets.has(relative)) {
      throw new Error(`Offline dependency missing: ${file} -> ${dependency}`);
    }
  }
}
const inputs = Object.fromEntries([...assets].map(([file, value]) => [file, sha256(value)]));
inputs['sw.js'] = sha256(await readFile(new URL('sw.js', app)));
const releaseId = sha256(JSON.stringify(inputs)).slice(0, 24);
const outputIndex = indexSource.replace(releaseTag, (_tag, before, after) => before + releaseId + after);
const { 'sw.js': _workerDigest, ...shellAssets } = inputs;
shellAssets['index.html'] = sha256(outputIndex);
const outputPrecache = `// Generated by npm run build.\nexport const releaseId = ${JSON.stringify(releaseId)};\nexport const shellAssets = ${JSON.stringify(shellAssets, null, 2)};\n`;

if (process.argv.includes('--check')) {
  if (indexSource !== outputIndex || await readFile(precache, 'utf8') !== outputPrecache) {
    throw new Error('Release metadata is stale. Run npm run build.');
  }
} else {
  await writeFile(index, outputIndex);
  await writeFile(precache, outputPrecache);
}
console.log(`Shell release ${releaseId}`);
