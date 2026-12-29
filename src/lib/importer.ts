import { makeDoc } from '../engine/index.ts';
import type { DocRecord } from '../engine/index.ts';
import { readPdf, renderPage } from './pdf.ts';
import { shrinkImage, thumbFromImage, withOcr } from './ocr.ts';

export type Progress =
  | { stage: 'pdf'; done: number; total: number }
  | { stage: 'ocr-loading' }
  | { stage: 'ocr-page'; done: number; total: number }
  | { stage: 'ocr-image'; progress: number }
  | { stage: 'analyzing' };

export const MAX_BYTES = 15 * 1024 * 1024;
const OCR_PAGES = 12;

export function isPdf(name: string, mime: string): boolean {
  return mime === 'application/pdf' || /\.pdf$/i.test(name);
}

export async function importFile(file: Blob, name: string, mime: string, onProgress: (p: Progress) => void): Promise<DocRecord> {
  if (file.size > MAX_BYTES) throw new Error('too-big');
  if (isPdf(name, mime)) {
    const res = await readPdf(await file.arrayBuffer(), (done, total) => onProgress({ stage: 'pdf', done, total }));
    let pages = res.pages;
    if (res.needsOcr) {
      const total = Math.min(res.pageCount, OCR_PAGES);
      pages = await withOcr(
        (stage) => {
          if (stage === 'loading') onProgress({ stage: 'ocr-loading' });
        },
        async (read) => {
          const out: string[] = [];
          for (let i = 1; i <= total; i++) {
            onProgress({ stage: 'ocr-page', done: i, total });
            out.push(await read(await renderPage(res.doc, i, 1700)));
          }
          return out;
        },
      );
    }
    await res.doc.cleanup().catch(() => {});
    onProgress({ stage: 'analyzing' });
    if (!pages.join('').trim()) throw new Error('empty');
    return makeDoc(pages, { source: 'pdf', fileName: name, mime: 'application/pdf', thumb: res.thumb });
  }
  if (mime.startsWith('image/')) {
    const small = await shrinkImage(file);
    const thumb = await thumbFromImage(small);
    const text = await withOcr(
      (stage, progress) => onProgress(stage === 'loading' ? { stage: 'ocr-loading' } : { stage: 'ocr-image', progress }),
      (read) => read(small),
    );
    onProgress({ stage: 'analyzing' });
    if (text.replace(/\s/g, '').length < 8) throw new Error('empty');
    return makeDoc([text], { source: 'image', fileName: name, mime, thumb });
  }
  const text = await file.text();
  if (!text.trim()) throw new Error('empty');
  return makeDoc([text], { source: 'text', fileName: name, mime: 'text/plain' });
}

export function importText(text: string, title?: string): DocRecord {
  const doc = makeDoc([text], { source: 'text', fileName: title?.trim() || undefined });
  if (title?.trim()) doc.title = title.trim();
  return doc;
}
