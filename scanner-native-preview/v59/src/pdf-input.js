import { ImageInputError } from './image.js';
import { nativePdfPage } from './scanner-page.js';

export function isPdf(file) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

export async function openPdf(file, signal, { identify = false } = {}) {
  signal.throwIfAborted();
  if (file.size > 150 * 1024 * 1024) {
    throw new ImageInputError('The PDF exceeds 150 MiB. Split the scan into smaller PDFs.');
  }
  const signature = await file.slice(0, 1024).text();
  if (!signature.includes('%PDF-')) throw new ImageInputError('The selected file is not a readable PDF.');
  const { getDocument, GlobalWorkerOptions } = await import('../assets/pdfjs/pdf.min.js');
  const data = new Uint8Array(await file.arrayBuffer());
  const digest = identify ? new Uint8Array(await crypto.subtle.digest('SHA-256', data)) : null;
  const fingerprint = digest && Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  signal.throwIfAborted();
  GlobalWorkerOptions.workerSrc = new URL('../assets/pdfjs/pdf.worker.min.js', import.meta.url).href;
  const task = getDocument({
    data, useWasm: false, useWorkerFetch: false, disableWorkerRendering: true,
    wasmUrl: new URL('../assets/pdfjs/', import.meta.url).href,
    isEvalSupported: false, enableXfa: false, stopAtErrors: true, maxImageSize: 40_000_000,
  });
  let closing;
  const close = () => {
    signal.removeEventListener('abort', abort);
    return closing ??= task.destroy().catch(() => {});
  };
  const abort = () => { void close(); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    const document = await task.promise;
    signal.throwIfAborted();
    return { count: document.numPages, fingerprint, render: number => renderPage(document, number, signal), renderRegion:(n,region,scale)=>renderPage(document,n,signal,{region,scale}), close };
  } catch (error) {
    await close();
    signal.throwIfAborted();
    throw new ImageInputError(error.name === 'PasswordException'
      ? 'Open an unlocked copy of this PDF.'
      : 'Could not open this PDF. Export or scan it again.');
  }
}

async function renderPage(pdf, number, signal, crop=null) {
  signal.throwIfAborted();
  const page = await pdf.getPage(number);
  const canvas = document.createElement('canvas');
  let render;
  const cancel = () => render?.cancel();
  try {
    signal.throwIfAborted();
    const size = page.getViewport({ scale: 1 });
    const pdfPage = nativePdfPage(size.width, size.height);
    const viewport = page.getViewport({ scale: crop?.scale ?? 1980 / Math.max(size.width, size.height) });
    if (!Number.isFinite(viewport.width + viewport.height) || Math.min(viewport.width, viewport.height) < 2) {
      throw new ImageInputError('Unsupported PDF page size.');
    }
    canvas.width = crop ? 1 : Math.round(viewport.width);
    canvas.height = crop ? 1 : Math.round(viewport.height);
    let transform;
    if(crop){
      const {region:{x,y,width,height},scale}=crop;
      if(![x,y,width,height,scale].every(Number.isFinite)||scale!==4||x<0||y<0||width<=0||height<=0||
          x+width>size.width+.11||y+height>size.height+.11||width>400||height>500||width*height>120000)
        throw RangeError('Invalid scanner crop');
      canvas.width=Math.ceil(width*scale);
      canvas.height=Math.ceil(height*scale);
      transform=[1,0,0,1,-x*scale,-y*scale];
    }
    const context = canvas.getContext('2d', { willReadFrequently: true });
    signal.addEventListener('abort', cancel, { once: true });
    render = page.render({ canvas, canvasContext: context, viewport, transform, annotationMode: 0 });
    await render.promise;
    signal.throwIfAborted();
    const { width, height } = canvas;
    if(crop)return {x:crop.region.x,y:crop.region.y,width,height,data:context.getImageData(0,0,width,height).data};
    return {
      id: crypto.randomUUID(), source: 'pdf', width, height, pdfPage,
      pixels: context.getImageData(0, 0, width, height),
      pdfCorners: [{ x: 0, y: 0 }, { x: width - 1, y: 0 },
        { x: width - 1, y: height - 1 }, { x: 0, y: height - 1 }],
    };
  } finally {
    signal.removeEventListener('abort', cancel);
    canvas.width = canvas.height = 1;
    page.cleanup();
  }
}

export async function importPdfSheet(file, signal) {
  const pdf = await openPdf(file, signal);
  try {
    if (pdf.count !== 1) throw new ImageInputError('Choose a one-page PDF for the blank or answer key.');
    return await pdf.render(1);
  } finally {
    await pdf.close();
  }
}
