import type { DocKind, DocRecord } from '../engine/index.ts';
import { ACTIONABLE, daysUntil } from '../engine/index.ts';
import type { IconName } from './Icon.tsx';

export const KIND_ICON: Record<DocKind, IconName> = {
  job: 'briefcase',
  admission: 'book',
  scholarship: 'trophy',
  bill: 'banknote',
  bank: 'banknote',
  certificate: 'badge',
  contract: 'lock',
  notice: 'info',
  receipt: 'check',
  medical: 'help',
  letter: 'mail',
  other: 'book',
};

export function nextAction(doc: DocRecord, now = new Date()) {
  const ds = doc.facts.dates
    .filter((d) => ACTIONABLE.includes(d.kind) && !doc.dismissed.includes(`${d.iso}|${d.span.start}`))
    .map((d) => ({ d, n: daysUntil(d.iso, now) }))
    .filter((x) => x.n >= 0)
    .sort((a, b) => a.n - b.n);
  return ds[0];
}

export function urgency(n: number | undefined): 'urgent' | 'soon' | 'later' | 'none' {
  if (n === undefined) return 'none';
  if (n <= 3) return 'urgent';
  if (n <= 10) return 'soon';
  return 'later';
}
