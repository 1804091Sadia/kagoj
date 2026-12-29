// Bangla + English date finder with context classification.
// Bangladesh writes numeric dates day-first (15/01/2027), so we read them that way.

import { normalizePattern, normalizeWithMap, toOriginalSpan } from './normalize.ts';
import type { DateKind, FoundDate } from './types.ts';

const MONTHS: [number, string[]][] = [
  [1, ['january', 'jan', 'জানুয়ারি', 'জানুয়ারী', 'জানুয়ারি']],
  [2, ['february', 'feb', 'ফেব্রুয়ারি', 'ফেব্রুয়ারী', 'ফেব্রুয়ারি']],
  [3, ['march', 'mar', 'মার্চ']],
  [4, ['april', 'apr', 'এপ্রিল']],
  [5, ['may', 'মে']],
  [6, ['june', 'jun', 'জুন']],
  [7, ['july', 'jul', 'জুলাই']],
  [8, ['august', 'aug', 'আগস্ট', 'আগষ্ট']],
  [9, ['september', 'sept', 'sep', 'সেপ্টেম্বর']],
  [10, ['october', 'oct', 'অক্টোবর']],
  [11, ['november', 'nov', 'নভেম্বর']],
  [12, ['december', 'dec', 'ডিসেম্বর']],
];

const MONTH_LOOKUP = new Map<string, number>();
for (const [n, names] of MONTHS) for (const name of names) MONTH_LOOKUP.set(normalizePattern(name).toLowerCase(), n);
const MONTH_ALT = [...MONTH_LOOKUP.keys()].sort((a, b) => b.length - a.length).join('|');
// English month names need word boundaries; Bangla ones need "no Bangla letter after", allowing case endings (জানুয়ারির).
const MONTH_RE = `(${MONTH_ALT})(?:র|ের|এর|তে)?(?![a-z\\u0980-\\u09FF])`;
// A 2-digit year must not be the start of a time ("১০টায়", "10am", "10:30").
const YEAR_OPT = `(\\d{4}|\\d{2}(?![\\d:a-zA-Z\\u0980-\\u09FF]))?`;
const ORD = '(?:st|nd|rd|th|ই|শে|লা|রা|ঠা)?';

const PATTERNS: { re: RegExp; parse: (m: RegExpExecArray) => [number, number | null, number] | null }[] = [
  // 2027-01-15
  {
    re: /(?<!\d)(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})(?!\d)/g,
    parse: (m) => [Number(m[3]), Number(m[1]), Number(m[2])],
  },
  // 15/01/2027, 15-01-27, 15.01.2027 (day first; swap when clearly month first)
  {
    re: /(?<![\d/.\-])(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})(?![\d/\-])/g,
    parse: (m) => {
      let d = Number(m[1]);
      let mo = Number(m[2]);
      if (mo > 12 && d <= 12) [d, mo] = [mo, d];
      return [d, fixYear(m[3]), mo];
    },
  },
  // 2027 সালের 15 জানুয়ারি
  {
    re: new RegExp(`(\\d{4})\\s*সালের\\s*(\\d{1,2})${ORD}\\s*${MONTH_RE}`, 'gi'),
    parse: (m) => [Number(m[2]), Number(m[1]), monthOf(m[3])],
  },
  // 15 January 2027, 15th of Jan, 2027, 15-Jan-27, ১৫ই জানুয়ারি ২০২৭, ২১শে ফেব্রুয়ারি
  {
    re: new RegExp(`(?<!\\d)(\\d{1,2})${ORD}[\\s\\-]*(?:of\\s+)?${MONTH_RE}[,.\\-]?\\s*${YEAR_OPT}`, 'gi'),
    parse: (m) => [Number(m[1]), m[3] ? fixYear(m[3]) : null, monthOf(m[2])],
  },
  // January 15, 2027 / Jan 15
  {
    re: new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d),?\\s*(\\d{4})?`, 'gi'),
    parse: (m) => [Number(m[2]), m[3] ? Number(m[3]) : null, monthOf(m[1])],
  },
];

function fixYear(y: string): number {
  const n = Number(y);
  return y.length === 2 ? 2000 + n : n;
}

function monthOf(name: string): number {
  return MONTH_LOOKUP.get(normalizePattern(name).toLowerCase()) ?? 0;
}

function valid(d: number, m: number, y: number): boolean {
  if (m < 1 || m > 12 || d < 1 || y < 1900 || y > 2100) return false;
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d <= dim;
}

const pad = (n: number) => String(n).padStart(2, '0');

const rx = (src: string) => new RegExp(normalizePattern(src), 'i');

const KIND_BEFORE: [DateKind, RegExp][] = [
  ['birth', rx(String.raw`date of birth|\bd\.?o\.?b\b|\bborn\b|জন্ম ?তারিখ|জন্মতারিখ|জন্ম নিবন্ধন`)],
  ['expiry', rx(String.raw`expir|valid (?:till|until|up ?to|through|thru)|validity|মেয়াদ|মেয়াদোত্তীর্ণ|বৈধ`)],
  ['payment', rx(String.raw`due date|\bdue (?:on|by)\b|pay(?:ment)? (?:by|before|due)|last date (?:of|for) payment|without (?:late|surcharge)|পরিশোধের|বিল পরিশোধ|পরিশোধ করতে হবে|বিলম্ব ফি ছাড়া`)],
  ['deadline', rx(String.raw`last date|deadline|closing date|on or before|apply (?:by|before)|submission|submit (?:by|before)|not later than|\bby\b|\bbefore\b|\buntil\b|\btill\b|শেষ তারিখ|সর্বশেষ|শেষ সময়|আবেদনের শেষ|আবেদন গ্রহণ|জমাদানের|জমা দেওয়ার|দাখিলের`)],
  ['event', rx(String.raw`exam|examination|\btest\b|interview|viva|meeting|hearing|ceremony|orientation|class(?:es)? (?:will )?(?:start|begin|commence)|admission test|written|practical|reporting|joining date|পরীক্ষা|সাক্ষাৎকার|মৌখিক|ভাইভা|সভা|শুনানি|অনুষ্ঠান|ক্লাস শুরু|ভর্তি পরীক্ষা|যোগদান|লিখিত|ব্যবহারিক`)],
  ['issue', rx(String.raw`date of issue|issued? on|\bdated\b|\bdate\s*[:-]|তারিখ\s*[:ঃ-]|স্মারক|সূত্র|প্রকাশের তারিখ|জারির তারিখ|প্রকাশকাল`)],
  ['start', rx(String.raw`\bstart|\bfrom\b|commenc|\bbegin|শুরু|হতে|থেকে`)],
];

const AFTER_EXPIRY = rx(String.raw`^[^।\n]{0,12}(?:পর্যন্ত বৈধ|পর্যন্ত মেয়াদ|পর্যন্ত কার্যকর)`);
const AFTER_DEADLINE = rx(String.raw`^\s*(?:তারিখ)?\s*(?:এর|ের|র|ই)?\s*(?:মধ্যে|পর্যন্ত|এর মধ্যে|তারিখের মধ্যে|এর পূর্বে|এর আগে)`);
const AFTER_START = rx(String.raw`^\s*(?:তারিখ)?\s*(?:হতে|থেকে|from\b)`);
const RANGE_SEP = /^\s*(?:to|till|until|-|–|—|থেকে|হতে|পর্যন্ত)\s*$/i;

const TIME_RE = rx(String.raw`(?<!\d)(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m\.|p\.m\.)?|(সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(?:টা|টায়|ঘটিকা)?`);

function classify(norm: string, start: number, end: number): DateKind {
  const after = norm.slice(end, end + 40);
  if (AFTER_EXPIRY.test(after)) return 'expiry';
  let lineStart = Math.max(norm.lastIndexOf('\n', start - 1) + 1, start - 90);
  // Stay inside the current sentence ("।", "!", "?", ". ").
  const head = norm.slice(lineStart, start);
  const boundary = Math.max(head.lastIndexOf('।'), head.lastIndexOf('!'), head.lastIndexOf('?'), head.lastIndexOf('. '));
  if (boundary >= 0) lineStart += boundary + 1;
  const before = norm.slice(lineStart, start);
  // Bangla often puts the noun after the date: "১৫ জানুয়ারি সভা অনুষ্ঠিত হবে".
  const sentEnd = after.search(/[।!?\n]|\.\s/);
  const afterSentence = after.slice(0, sentEnd < 0 ? 40 : sentEnd);
  // Collect every keyword hit, then take the one nearest to the date. When hits
  // overlap ("Last date:" contains both "last date" and "date:"), the stronger
  // kind (earlier in KIND_BEFORE) wins.
  const hits: { kind: DateKind; s: number; e: number; rank: number }[] = [];
  KIND_BEFORE.forEach(([kind, re], rank) => {
    const g = new RegExp(re.source, 'gi');
    let m: RegExpExecArray | null;
    while ((m = g.exec(before))) {
      if (m[0]) hits.push({ kind, s: m.index, e: m.index + m[0].length, rank });
      // Step one character so overlapping phrases are all found
      // ("আবেদনের শেষ তারিখ" contains both "আবেদনের শেষ" and "শেষ তারিখ").
      g.lastIndex = m.index + 1;
    }
  });
  let best: DateKind | null = null;
  if (hits.length) {
    const nearestEnd = Math.max(...hits.map((h) => h.e));
    const nearest = hits.filter((h) => h.e === nearestEnd);
    const anchor = nearest.reduce((a, b) => (b.s < a.s ? b : a));
    const group = hits.filter((h) => h.s < anchor.e && h.e > anchor.s);
    best = group.reduce((a, b) => (b.rank < a.rank ? b : a)).kind;
  }
  if (AFTER_DEADLINE.test(after) && best !== 'birth' && best !== 'expiry' && best !== 'payment') return best === 'event' ? 'event' : 'deadline';
  if (AFTER_START.test(after) && !best) return 'start';
  if (!best || best === 'start' || best === 'issue') {
    const eventAfter = KIND_BEFORE.find(([k]) => k === 'event')?.[1];
    if (eventAfter && new RegExp(eventAfter.source, 'i').test(afterSentence)) return 'event';
  }
  return best ?? 'other';
}

function contextOf(text: string, start: number, end: number): string {
  const ls = Math.max(text.lastIndexOf('\n', start - 1) + 1, 0);
  let le = text.indexOf('\n', end);
  if (le < 0) le = text.length;
  let s = text.slice(ls, le).trim();
  if (s.length > 160) {
    const rel = start - ls;
    const a = Math.max(0, rel - 90);
    s = (a > 0 ? '…' : '') + text.slice(ls + a, Math.min(le, ls + a + 160)).trim() + (ls + a + 160 < le ? '…' : '');
  }
  return s.replace(/\s+/g, ' ');
}

export function findDates(text: string, reference = new Date()): FoundDate[] {
  const n = normalizeWithMap(text);
  const norm = n.norm;
  const found: (FoundDate & { ns: number; ne: number })[] = [];
  const taken: [number, number][] = [];
  const overlaps = (s: number, e: number) => taken.some(([a, b]) => s < b && e > a);

  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = p.re.exec(norm))) {
      const s = m.index;
      const e = s + m[0].replace(/[\s,.-]+$/, '').length;
      if (overlaps(s, e)) continue;
      const parsed = p.parse(m);
      if (!parsed) continue;
      const [d, yRaw, mo] = parsed;
      let y = yRaw;
      let inferred = false;
      if (y === null) {
        inferred = true;
        y = reference.getFullYear();
        // A year-less date more than ~2 months in the past most likely means next year.
        const cand = Date.UTC(y, mo - 1, d);
        if (cand < reference.getTime() - 62 * 86400000) y += 1;
      }
      if (!valid(d, mo, y)) continue;
      taken.push([s, e]);
      const span = toOriginalSpan(n, s, e);
      found.push({
        iso: `${y}-${pad(mo)}-${pad(d)}`,
        kind: classify(norm, s, e),
        span,
        context: contextOf(text, span.start, span.end),
        inferredYear: inferred || undefined,
        ns: s,
        ne: e,
      });
    }
  }

  found.sort((a, b) => a.ns - b.ns);
  // A time belongs to the nearest date: never look past the next date or before the previous one.
  found.forEach((f, i) => {
    const nextStart = i + 1 < found.length ? found[i + 1].ns : norm.length;
    const prevEnd = i > 0 ? found[i - 1].ne : 0;
    const tm = TIME_RE.exec(norm.slice(f.ne, Math.min(f.ne + 30, nextStart))) ?? TIME_RE.exec(norm.slice(Math.max(prevEnd, f.ns - 30), f.ns));
    if (tm) f.time = tm[0].trim();
  });
  // Ranges: "15/01/2027 to 31/01/2027" → the first is a start date.
  for (let i = 0; i + 1 < found.length; i++) {
    const between = norm.slice(found[i].ne, found[i + 1].ns);
    if (between.length <= 12 && RANGE_SEP.test(between)) {
      found[i].kind = 'start';
      if (found[i + 1].kind === 'other' || found[i + 1].kind === 'start') found[i + 1].kind = 'deadline';
    }
  }
  return found.map(({ ns: _ns, ne: _ne, ...rest }) => rest);
}

/** Days from today (local) to an ISO date. */
export function daysUntil(iso: string, now = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86400000);
}

export const ACTIONABLE: DateKind[] = ['deadline', 'payment', 'event', 'expiry'];
