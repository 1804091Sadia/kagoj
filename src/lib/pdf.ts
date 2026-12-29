// PDF → text with pdf.js (bundled locally, works offline). Falls back to OCR for
// scanned PDFs and for old "Bijoy/SutonnyMJ" PDFs whose text layer is not Unicode.

import type { PDFDocumentProxy } from 'pdfjs-dist';

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

async function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((m) => {
      m.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      return m;
    });
  }
  return pdfjsPromise;
}

export const MAX_PAGES = 40;

/** Text from a legacy ANSI Bangla font shows up as Latin-1 junk like "‡kL nvwmbv". */
export function looksGarbled(text: string): boolean {
  const chars = text.replace(/\s/g, '');
  if (chars.length < 40) return false;
  const bangla = (chars.match(/[ঀ-৿]/g) ?? []).length;
  const junk = (chars.match(/[ -ÿ†‡ˆŒœŠšŸŽž‘-„‰‹›]/g) ?? []).length;
  return bangla < chars.length * 0.05 && junk > chars.length * 0.03;
}

export interface PdfResult {
  pages: string[];
  pageCount: number;
  thumb?: string;
  needsOcr: boolean;
  doc: PDFDocumentProxy;
}

export async function readPdf(data: ArrayBuffer, onProgress: (done: number, total: number) => void): Promise<PdfResult> {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(data) }).promise;
  const total = Math.min(doc.numPages, MAX_PAGES);
  const pages: string[] = [];
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = '';
    for (const item of content.items) {
      if (!('str' in item)) continue;
      text += item.str;
      text += item.hasEOL ? '\n' : item.str.endsWith(' ') ? '' : ' ';
    }
    pages.push(text.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim());
    onProgress(i, total);
  }
  const joined = pages.join('\n');
  const needsOcr = joined.replace(/\s/g, '').length < 25 * total || looksGarbled(joined);
  let thumb: string | undefined;
  try {
    thumb = await renderPage(doc, 1, 260, 'image/jpeg', 0.72);
  } catch {
    thumb = undefined;
  }
  return { pages, pageCount: doc.numPages, thumb, needsOcr, doc };
}

/** Render one page to a data URL (for thumbnails and OCR). */
export async function renderPage(doc: PDFDocumentProxy, n: number, width: number, mime = 'image/png', quality = 0.92): Promise<string> {
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  await page.render({ canvas, viewport }).promise;
  return canvas.toDataURL(mime, quality);
}
