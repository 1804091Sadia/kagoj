import type { DocKind, DocRecord, FoundAmount, FoundDate, L10n } from './types.ts';
import { ACTIONABLE, daysUntil } from './dates.ts';
import { GLOSSARY, findGlossary } from './glossary.ts';

export const KIND_LABEL: Record<DocKind, L10n> = {
  job: { en: 'Job circular', bn: 'চাকরির বিজ্ঞপ্তি' },
  admission: { en: 'Admission notice', bn: 'ভর্তি বিজ্ঞপ্তি' },
  scholarship: { en: 'Scholarship / grant', bn: 'বৃত্তি / অনুদান' },
  bill: { en: 'Bill', bn: 'বিল' },
  bank: { en: 'Bank / loan paper', bn: 'ব্যাংক / ঋণের কাগজ' },
  certificate: { en: 'Certificate / result', bn: 'সনদ / ফলাফল' },
  contract: { en: 'Agreement / contract', bn: 'চুক্তিপত্র' },
  notice: { en: 'Official notice', bn: 'সরকারি / দাপ্তরিক বিজ্ঞপ্তি' },
  receipt: { en: 'Receipt / invoice', bn: 'রশিদ / চালান' },
  medical: { en: 'Medical paper', bn: 'চিকিৎসার কাগজ' },
  letter: { en: 'Letter', bn: 'চিঠি' },
  other: { en: 'Document', bn: 'কাগজ' },
};

export const DATE_LABEL: Record<FoundDate['kind'], L10n> = {
  deadline: { en: 'Deadline', bn: 'শেষ তারিখ' },
  payment: { en: 'Payment due', bn: 'পরিশোধের শেষ তারিখ' },
  event: { en: 'Exam / event', bn: 'পরীক্ষা / অনুষ্ঠান' },
  expiry: { en: 'Expires', bn: 'মেয়াদ শেষ' },
  start: { en: 'Starts', bn: 'শুরু' },
  issue: { en: 'Issued', bn: 'প্রকাশের তারিখ' },
  birth: { en: 'Date of birth', bn: 'জন্ম তারিখ' },
  other: { en: 'Date', bn: 'তারিখ' },
};

export const AMOUNT_LABEL: Record<FoundAmount['kind'], L10n> = {
  fee: { en: 'Fee', bn: 'ফি' },
  salary: { en: 'Salary', bn: 'বেতন' },
  due: { en: 'Amount', bn: 'টাকার পরিমাণ' },
  fine: { en: 'Late fee / fine', bn: 'বিলম্ব ফি / জরিমানা' },
  balance: { en: 'Balance', bn: 'ব্যালেন্স' },
  other: { en: 'Amount', bn: 'টাকা' },
};

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const bnNum = (s: string) => s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

export function formatDate(iso: string, lang: 'en' | 'bn'): string {
  const [y, m, d] = iso.split('-').map(Number);
  return lang === 'bn' ? `${bnNum(String(d))} ${MONTHS_BN[m - 1]} ${bnNum(String(y))}` : `${d} ${MONTHS_EN[m - 1]} ${y}`;
}

export function formatMoney(v: number, lang: 'en' | 'bn'): string {
  const s = v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return lang === 'bn' ? `৳${bnNum(s)}` : `৳${s}`;
}

export function relDays(iso: string, lang: 'en' | 'bn', now = new Date()): string {
  const n = daysUntil(iso, now);
  if (lang === 'bn') {
    if (n === 0) return 'আজ';
    if (n === 1) return 'আগামীকাল';
    if (n === -1) return 'গতকাল';
    return n > 0 ? `${bnNum(String(n))} দিন বাকি` : `${bnNum(String(-n))} দিন আগে`;
  }
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

function nextDate(doc: DocRecord, kinds: FoundDate['kind'][], now = new Date()): FoundDate | undefined {
  const upcoming = doc.facts.dates.filter((d) => kinds.includes(d.kind) && daysUntil(d.iso, now) >= 0);
  upcoming.sort((a, b) => a.iso.localeCompare(b.iso));
  return upcoming[0] ?? doc.facts.dates.filter((d) => kinds.includes(d.kind)).sort((a, b) => b.iso.localeCompare(a.iso))[0];
}

/** A short plain-language summary built only from extracted facts (no AI). */
export function plainSummary(doc: DocRecord, now = new Date()): L10n[] {
  const f = doc.facts;
  const lines: L10n[] = [];
  const kind = KIND_LABEL[f.kind];
  lines.push({ en: `This looks like a ${kind.en.toLowerCase()}.`, bn: `এটি দেখতে একটি ${kind.bn}।` });

  const deadline = nextDate(doc, ['deadline']);
  const pay = nextDate(doc, ['payment']);
  const event = nextDate(doc, ['event']);
  const expiry = nextDate(doc, ['expiry']);
  const fee = f.amounts.find((a) => a.kind === 'fee');
  const due = f.amounts.find((a) => a.kind === 'due');
  const salary = f.amounts.find((a) => a.kind === 'salary');

  if (deadline) lines.push({
    en: `Last date: ${formatDate(deadline.iso, 'en')} (${relDays(deadline.iso, 'en', now)}).`,
    bn: `শেষ তারিখ: ${formatDate(deadline.iso, 'bn')} (${relDays(deadline.iso, 'bn', now)})।`,
  });
  if (pay) lines.push({
    en: `Pay by ${formatDate(pay.iso, 'en')} (${relDays(pay.iso, 'en', now)}) to avoid a late fee.`,
    bn: `বিলম্ব ফি এড়াতে ${formatDate(pay.iso, 'bn')}-এর মধ্যে পরিশোধ করুন (${relDays(pay.iso, 'bn', now)})।`,
  });
  if (event) lines.push({
    en: `Exam / event: ${formatDate(event.iso, 'en')}${event.time ? `, ${event.time}` : ''}.`,
    bn: `পরীক্ষা / অনুষ্ঠান: ${formatDate(event.iso, 'bn')}${event.time ? `, ${bnNum(event.time)}` : ''}।`,
  });
  if (expiry) lines.push({
    en: `Valid until ${formatDate(expiry.iso, 'en')} — renew before it expires.`,
    bn: `মেয়াদ ${formatDate(expiry.iso, 'bn')} পর্যন্ত — শেষ হওয়ার আগে নবায়ন করুন।`,
  });
  if (fee) lines.push({ en: `Fee: ${formatMoney(fee.value, 'en')}.`, bn: `ফি: ${formatMoney(fee.value, 'bn')}।` });
  else if (due && (f.kind === 'bill' || f.kind === 'receipt' || f.kind === 'bank')) lines.push({ en: `Amount: ${formatMoney(due.value, 'en')}.`, bn: `টাকার পরিমাণ: ${formatMoney(due.value, 'bn')}।` });
  if (salary && f.kind === 'job') lines.push({ en: `Salary mentioned: ${salary.raw.trim()}.`, bn: `বেতন: ${bnNum(salary.raw.trim())}।` });
  if (f.requirements.length) lines.push({
    en: `${f.requirements.length} papers or conditions to prepare — see the checklist.`,
    bn: `${bnNum(String(f.requirements.length))}টি কাগজ বা শর্ত প্রস্তুত করতে হবে — চেকলিস্ট দেখুন।`,
  });

  const text = doc.pages.join('\n\n');
  const watch = findGlossary(text).filter((h) => GLOSSARY[h.index].watch);
  if (watch.length && (f.kind === 'contract' || f.kind === 'bank')) {
    const names = watch.slice(0, 4).map((h) => GLOSSARY[h.index].terms[0]);
    lines.push({ en: `Read these terms carefully: ${names.join(', ')}.`, bn: `এই শর্তগুলো মনোযোগ দিয়ে পড়ুন: ${names.join(', ')}।` });
  }
  if (f.kind === 'certificate') lines.push({ en: 'Keep the original safe; offices usually want attested photocopies.', bn: 'মূল কপি সাবধানে রাখুন; অফিসগুলো সাধারণত সত্যায়িত ফটোকপি চায়।' });
  if (f.kind === 'medical') lines.push({ en: 'Follow your doctor’s instructions and ask them if anything is unclear.', bn: 'ডাক্তারের নির্দেশনা মেনে চলুন; কিছু বুঝতে না পারলে ডাক্তারকে জিজ্ঞেস করুন।' });
  if (lines.length === 1 && !f.dates.some((d) => ACTIONABLE.includes(d.kind))) {
    lines.push({ en: 'No deadlines or fees were found in this document.', bn: 'এই কাগজে কোনো শেষ তারিখ বা ফি পাওয়া যায়নি।' });
  }
  return lines;
}
