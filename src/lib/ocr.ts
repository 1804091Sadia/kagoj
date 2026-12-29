// Image → text on the device (tesseract.js, Bangla + English). Only the OCR
// engine and language files are downloaded once; images never leave the device.

import type { Worker } from 'tesseract.js';

export type OcrStage = 'loading' | 'reading';

export async function withOcr<T>(onProgress: (stage: OcrStage, progress: number) => void, fn: (read: (img: Blob | string) => Promise<string>) => Promise<T>): Promise<T> {
  const { createWorker } = await import('tesseract.js');
  onProgress('loading', 0);
  let reading = false;
  const worker: Worker = await createWorker(['ben', 'eng'], 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') {
        reading = true;
        onProgress('reading', m.progress ?? 0);
      } else if (!reading) onProgress('loading', m.progress ?? 0);
    },
  });
  try {
    return await fn(async (img) => cleanOcr((await worker.recognize(img)).data.text ?? ''));
  } finally {
    await worker.terminate();
  }
}

export function cleanOcr(raw: string): string {
  return raw
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Downscale very large photos so OCR stays fast on low-end phones. */
export async function shrinkImage(file: Blob, maxSide = 2200): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale >= 1) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), 'image/jpeg', 0.9));
  } catch {
    return file;
  }
}

export async function thumbFromImage(file: Blob, width = 260): Promise<string | undefined> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = width / bmp.width;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}
