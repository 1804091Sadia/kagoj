import { extractFacts } from './facts.ts';
import type { DocRecord } from './types.ts';

export * from './types.ts';
export { findDates, daysUntil, ACTIONABLE } from './dates.ts';
export { GLOSSARY, findGlossary } from './glossary.ts';
export { SearchIndex, answer, tokenize, questionType } from './search.ts';
export { plainSummary, KIND_LABEL, DATE_LABEL, AMOUNT_LABEL, formatDate, formatMoney, relDays } from './summary.ts';

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function joinPages(pages: string[]): string {
  return pages.join('\n\n');
}

/** Build a document record from extracted page texts. */
export function makeDoc(pages: string[], opts: { source: DocRecord['source']; fileName?: string; mime?: string; thumb?: string; now?: Date }): DocRecord {
  const clean = pages.map((p) => p.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim());
  const text = joinPages(clean);
  const fallback = opts.fileName?.replace(/\.[a-z0-9]+$/i, '') ?? 'Document';
  const facts = extractFacts(text, fallback, opts.now ?? new Date());
  const now = Date.now();
  return {
    id: newId(),
    title: facts.title || fallback,
    addedAt: now,
    updatedAt: now,
    source: opts.source,
    fileName: opts.fileName,
    mime: opts.mime,
    pages: clean,
    facts,
    checklist: facts.requirements.map((r, i) => ({ id: `r${i}`, text: r, done: false })),
    dismissed: [],
    thumb: opts.thumb,
  };
}

/** Re-run extraction after the text was edited (keeps ticks on unchanged items). */
export function refreshDoc(doc: DocRecord, pages: string[], now = new Date()): DocRecord {
  const fresh = makeDoc(pages, { source: doc.source, fileName: doc.fileName, mime: doc.mime, thumb: doc.thumb, now });
  const done = new Set(doc.checklist.filter((c) => c.done).map((c) => c.text));
  return {
    ...doc,
    pages: fresh.pages,
    facts: fresh.facts,
    title: doc.title,
    updatedAt: Date.now(),
    checklist: fresh.checklist.map((c) => ({ ...c, done: done.has(c.text) })),
  };
}
