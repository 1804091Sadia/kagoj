import { normalizePattern, normalizeWithMap, toOriginalSpan } from './normalize.ts';
import { findDates } from './dates.ts';
import type { AmountKind, Contact, DocKind, Facts, FoundAmount, RefNo } from './types.ts';

const rx = (src: string, flags = 'gi') => new RegExp(normalizePattern(src), flags);

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------
const AMOUNT = rx(
  String.raw`(?:(?:৳|\btk\.?|\btaka\b|\bbdt\b)\s*([0-9][0-9,]*(?:\.[0-9]+)?)(?:\s*\/-)?)|(?:(?<![\d.])([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:\/-\s*)?(lakh|lac|লক্ষ|লাখ|crore|কোটি)?\s*(?:৳|\btk\b\.?|\btaka\b|\bbdt\b|টাকা))`,
);

const AMOUNT_KIND: [AmountKind, RegExp][] = [
  ['fine', rx(String.raw`fine|penalty|late fee|surcharge|জরিমানা|বিলম্ব ফি|বিলম্ব মাশুল`, 'i')],
  ['fee', rx(String.raw`\bfee|charge|application|registration|admission|processing|ফি|চার্জ|মাশুল|আবেদন`, 'i')],
  ['salary', rx(String.raw`salary|remuneration|pay ?scale|grade|stipend|honorarium|বেতন|বেতনক্রম|বেতন স্কেল|গ্রেড|সম্মানী|ভাতা`, 'i')],
  ['balance', rx(String.raw`balance|closing|opening|ব্যালেন্স|স্থিতি`, 'i')],
  ['due', rx(String.raw`total|due|payable|amount|net|bill|বকেয়া|মোট|পরিশোধযোগ্য|বিলের পরিমাণ|টাকার পরিমাণ|কিস্তি|emi`, 'i')],
];

function amountValue(num: string, unit?: string): number {
  const v = Number(num.replace(/,/g, ''));
  if (!unit) return v;
  const u = unit.toLowerCase();
  if (u === 'crore' || u === 'কোটি') return v * 1e7;
  return v * 1e5;
}

function lineAround(text: string, s: number, e: number): string {
  const ls = text.lastIndexOf('\n', s - 1) + 1;
  let le = text.indexOf('\n', e);
  if (le < 0) le = text.length;
  const line = text.slice(ls, le).replace(/\s+/g, ' ').trim();
  return line.length > 160 ? `${line.slice(0, 157)}…` : line;
}

export function findAmounts(text: string): FoundAmount[] {
  const n = normalizeWithMap(text);
  const out: FoundAmount[] = [];
  for (const m of n.norm.matchAll(AMOUNT)) {
    const num = m[1] ?? m[2];
    if (!num) continue;
    const value = amountValue(num, m[3]);
    if (!Number.isFinite(value) || value <= 0) continue;
    let s = m.index ?? 0;
    // Ranges such as "8,250-20,010 টাকা": include the lower bound in what we show.
    const range = /(\d[\d,]*)\s*[-–]\s*$/.exec(n.norm.slice(Math.max(0, s - 16), s));
    if (range) s -= range[0].length;
    const before = n.norm.slice(Math.max(n.norm.lastIndexOf('\n', s - 1) + 1, s - 70), s);
    let kind: AmountKind = 'other';
    for (const [k, re] of AMOUNT_KIND) {
      re.lastIndex = 0;
      if (re.test(before)) {
        kind = k;
        break;
      }
    }
    const span = toOriginalSpan(n, s, (m.index ?? 0) + m[0].length);
    out.push({ value, raw: text.slice(span.start, span.end), kind, span, context: lineAround(text, span.start, span.end) });
    if (out.length >= 30) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Contacts and reference numbers
// ---------------------------------------------------------------------------
const PHONE = /(?<![\d])(?:\+?88\s?)?(?:01[3-9]\d{2}[-\s]?\d{3}[-\s]?\d{3}|0[2-9]\d{0,2}[-\s]?\d{6,8}|16\d{3})(?!\d)/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const WEB = /(?:https?:\/\/|www\.)[^\s<>"'`)\]]+|(?<![@\w.-])(?:[a-z0-9-]+\.)+(?:gov\.bd|edu\.bd|ac\.bd|com\.bd|org\.bd|net\.bd|com|org|net|edu|info|bd)(?:\/[^\s<>"'`)\]]*)?(?![a-z0-9-])/gi;

export function findContacts(text: string): Contact[] {
  const n = normalizeWithMap(text);
  const out: Contact[] = [];
  const seen = new Set<string>();
  const add = (kind: Contact["kind"], value: string, s: number, mapped: boolean) => {
    const v = value.replace(/[.,;:)]+$/, '');
    const key = `${kind}:${v.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ kind, value: v, span: mapped ? toOriginalSpan(n, s, s + v.length) : { start: s, end: s + v.length } });
  };
  for (const m of n.norm.matchAll(PHONE)) add('phone', m[0].trim(), m.index ?? 0, true);
  for (const m of text.matchAll(EMAIL)) add('email', m[0], m.index ?? 0, false);
  for (const m of text.matchAll(WEB)) {
    const i = m.index ?? 0;
    if (text[i - 1] === '@') continue;
    add('web', m[0], i, false);
  }
  return out.slice(0, 30);
}

const REF = rx(
  String.raw`(?<![A-Za-z])(memo|ref(?:erence)?|sl\.?|serial|application\s*id|user\s*id|roll|reg(?:istration)?\.?|tracking|invoice|bill|consumer|customer|account|a\/c|loan|policy|স্মারক|সূত্র|রেজিস্ট্রেশন|নিবন্ধন|রোল|আবেদন আইডি|ইউজার আইডি|গ্রাহক|হিসাব|বিল|চালান)\s*(?:no\.?|number|নং|নম্বর|নাম্বার|#|id)?\s*[:ঃ.#\-]\s*([A-Za-z0-9][A-Za-z0-9./\-]{2,40}[A-Za-z0-9])`,
);

export function findRefs(text: string): RefNo[] {
  const n = normalizeWithMap(text);
  const out: RefNo[] = [];
  for (const m of n.norm.matchAll(REF)) {
    const value = m[2];
    if (!/\d/.test(value)) continue;
    const s = (m.index ?? 0) + m[0].lastIndexOf(value);
    const span = toOriginalSpan(n, s, s + value.length);
    out.push({ label: text.slice(toOriginalSpan(n, m.index ?? 0, (m.index ?? 0) + m[1].length).start, toOriginalSpan(n, m.index ?? 0, (m.index ?? 0) + m[1].length).end), value: text.slice(span.start, span.end), span });
    if (out.length >= 12) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// "Required documents" / eligibility lists
// ---------------------------------------------------------------------------
const REQ_HEAD = rx(
  String.raw`required documents|documents required|necessary documents|attach(?:ed)? (?:the following|documents|copies)|enclose|submit the following|following documents|checklist|eligibility|requirements|প্রয়োজনীয় কাগজপত্র|প্রয়োজনীয় কাগজ|যা যা লাগবে|সংযুক্ত করতে হবে|সংযুক্তি|আবেদনের সাথে|আবেদনপত্রের সাথে|দাখিল করতে হবে|জমা দিতে হবে|যোগ্যতা|কাগজপত্রের তালিকা`,
  'i',
);
const BULLET = /^\s*(?:[-•*–·▪●○◦]|\(?[0-9০-৯]{1,2}[.)]|\(?[a-zA-Zক-হ][.)]|\([ivx]+\)|[ivx]+[.)])\s+(.+)$/;
const HEADING_LIKE = /^\s*(?:[A-Z][A-Za-z ]{2,40}:|[^\s].{0,50}[:ঃ])\s*$/;

export function findRequirements(text: string): string[] {
  const lines = text.split(/\r?\n/);
  const items: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    REQ_HEAD.lastIndex = 0;
    if (!REQ_HEAD.test(lines[i])) continue;
    // A list heading ends with a colon or is a short title line — not a long sentence.
    const head = lines[i].trim();
    if (!/[:ঃ\-–]/.test(head) && head.length > 50) continue;
    // Inline list after a colon: "Required documents: NID copy, photo, SSC certificate"
    const afterColon = lines[i].split(/[:ঃ]/).slice(1).join(':').trim();
    const inlineList = afterColon && /[,;،]/.test(afterColon);
    if (inlineList) {
      for (const part of afterColon.split(/[,;،]|\band\b|এবং/)) {
        const t = part.trim().replace(/[.।]$/, '');
        if (t.length >= 3 && t.length <= 120) items.push(t);
      }
      continue;
    }
    // "শিক্ষাগত যোগ্যতা: এসএসসি পাস" is a single field, not the start of a list.
    if (afterColon.length > 3) continue;
    let blank = 0;
    let added = 0;
    for (let j = i + 1; j < lines.length && j <= i + 25; j++) {
      const line = lines[j];
      if (!line.trim()) {
        if (++blank >= 2 || added) break;
        continue;
      }
      const b = BULLET.exec(line);
      if (b) {
        const t = b[1].trim().replace(/[;,]$/, '');
        if (t.length >= 3 && t.length <= 220) {
          items.push(t);
          added++;
        }
      } else if (added && HEADING_LIKE.test(line)) {
        break;
      } else if (added && blank === 0 && line.trim().length < 120 && !/[:ঃ]/.test(line)) {
        // Continuation of the previous bullet (wrapped line)
        items[items.length - 1] += ` ${line.trim()}`;
      } else if (added) {
        break;
      }
    }
  }
  const seen = new Set<string>();
  return items.filter((x) => {
    const k = x.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 25);
}

// ---------------------------------------------------------------------------
// Document type and title
// ---------------------------------------------------------------------------
const KIND_WORDS: [DocKind, RegExp][] = [
  ['job', rx(String.raw`recruitment|vacancy|vacancies|job circular|post name|name of (?:the )?post|apply online|teletalk|নিয়োগ বিজ্ঞপ্তি|নিয়োগ|পদের নাম|শূন্য পদ|চাকরি|চাকুরি|বেতন স্কেল|বেতনক্রম`)],
  ['admission', rx(String.raw`admission|merit list|ভর্তি|ভর্তি পরীক্ষা|মেধা তালিকা|undergraduate|postgraduate|semester|unit|ইউনিট`)],
  ['scholarship', rx(String.raw`scholarship|stipend|fellowship|grant|বৃত্তি|উপবৃত্তি|ফেলোশিপ|অনুদান`)],
  ['bill', rx(String.raw`electricity|meter|consumer no|customer no|kwh|gas bill|water bill|wasa|desco|dpdc|titas|palli bidyut|বিদ্যুৎ|মিটার|গ্রাহক নং|গ্যাস বিল|পানির বিল|বিলের পরিমাণ|due date`)],
  ['bank', rx(String.raw`statement of account|account statement|opening balance|closing balance|debit|credit|withdrawal|deposit|loan|emi|interest rate|ব্যাংক|হিসাব বিবরণী|ঋণ|কিস্তি|সুদ`)],
  ['certificate', rx(String.raw`certificate|certify|transcript|marksheet|mark sheet|grade sheet|gpa|cgpa|সনদ|সার্টিফিকেট|প্রত্যয়ন|নম্বরপত্র|ফলাফল`)],
  ['contract', rx(String.raw`agreement|contract|hereinafter|party of the first|terms and conditions|indemn|arbitration|termination|চুক্তি|চুক্তিপত্র|প্রথম পক্ষ|দ্বিতীয় পক্ষ|শর্তাবলী|শর্তাবলি`)],
  ['notice', rx(String.raw`government of the people'?s republic|ministry|directorate|gazette|office order|notification|circular|গণপ্রজাতন্ত্রী বাংলাদেশ সরকার|মন্ত্রণালয়|অধিদপ্তর|প্রজ্ঞাপন|অফিস আদেশ|বিজ্ঞপ্তি|পরিপত্র`)],
  ['receipt', rx(String.raw`receipt|invoice|paid|payment received|money receipt|রশিদ|চালান|পরিশোধিত|মানি রিসিট`)],
  ['medical', rx(String.raw`prescription|diagnosis|patient|\brx\b|\bmg\b|tablet|capsule|hemoglobin|blood|doctor|hospital|রোগী|ডাক্তার|ঔষধ|হাসপাতাল|পরীক্ষার ফলাফল`)],
  ['letter', rx(String.raw`dear sir|dear madam|to whom it may concern|sincerely|yours faithfully|subject\s*:|বরাবর|জনাব|বিষয়\s*[:ঃ]|বিনীত নিবেদন|আপনার একান্ত`)],
];

export function classifyDoc(text: string): DocKind {
  const norm = normalizeWithMap(text.slice(0, 12000)).norm;
  let best: DocKind = 'other';
  let bestScore = 0;
  for (const [kind, re] of KIND_WORDS) {
    const hits = norm.match(new RegExp(re.source, 'gi'))?.length ?? 0;
    // Strong anchors get a bonus so that a circular mentioning "certificate" stays a circular.
    const score = hits * (kind === 'letter' || kind === 'notice' ? 0.6 : 1);
    if (score > bestScore) {
      best = kind;
      bestScore = score;
    }
  }
  return bestScore >= 1 ? best : 'other';
}

const SUBJECT = rx(String.raw`^\s*(?:subject|sub|re|বিষয়|বিষয়ঃ)\s*[:ঃ.-]\s*(.{4,120})$`, 'im');
const POST = rx(String.raw`(?:name of (?:the )?post|post name|position|পদের নাম)\s*[:ঃ-]\s*(.{3,80})`, 'i');

export function guessTitle(text: string, fallback: string): string {
  const norm = normalizeWithMap(text.slice(0, 6000)).norm;
  const s = SUBJECT.exec(norm) ?? POST.exec(norm);
  if (s) return s[1].trim().replace(/[।.]$/, '').slice(0, 90);
  const first = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length >= 6 && l.length <= 90 && !/^\d+$/.test(l));
  return (first ?? fallback).slice(0, 90);
}

export function detectLang(text: string): Facts['lang'] {
  const sample = text.slice(0, 5000);
  const bn = (sample.match(/[ঀ-৿]/g) ?? []).length;
  const en = (sample.match(/[A-Za-z]/g) ?? []).length;
  if (bn > en * 2) return 'bn';
  if (en > bn * 2) return 'en';
  return 'mixed';
}

export function extractFacts(text: string, fallbackTitle = 'Document', reference = new Date()): Facts {
  return {
    kind: classifyDoc(text),
    dates: findDates(text, reference),
    amounts: findAmounts(text),
    contacts: findContacts(text),
    refs: findRefs(text),
    requirements: findRequirements(text),
    title: guessTitle(text, fallbackTitle),
    lang: detectLang(text),
  };
}
