// Search across all documents (BM25) with Bangla/English synonyms, plus
// extractive answers: dates for "when", amounts for "how much", lists for
// "what papers", contacts for "phone". No network, no model download.

import { normalizeWithMap } from './normalize.ts';
import type { DocRecord, FoundAmount, FoundDate, Span } from './types.ts';
import { ACTIONABLE } from './dates.ts';

const STOP = new Set(
  (
    'the a an and or of to in on for is are was were be been by with as at from this that it its will shall may can your you i we our ' +
    'what when where how which who whom does do did my me please tell about any there their them they he she his her if not no yes ' +
    'এবং ও বা এর কি কী কবে কোথায় কত কোন কে করে হবে হয় আছে এই সেই যে তা না জন্য থেকে হতে দিয়ে নিয়ে আমার আমি আপনার আমাদের ' +
    'তার তাদের সাথে একটি একজন কিছু করতে করা হলে যদি তবে হয়েছে হচ্ছে দিতে নিতে আর বলুন জানতে চাই'
  ).split(/\s+/),
);

const BN_SUFFIX = ['গুলোর', 'গুলো', 'গুলি', 'দেরকে', 'দের', 'টির', 'টার', 'টিকে', 'টি', 'টা', 'খানা', 'ের', 'এর', 'তে', 'কে', 'রা'];
const VOWEL_SIGNS = /[া-ৌ]$/;

function stem(w: string): string {
  if (/[ঀ-৿]/.test(w)) {
    for (const s of BN_SUFFIX) if (w.length - s.length >= 2 && w.endsWith(s)) return w.slice(0, -s.length);
    if (w.length > 3 && w.endsWith('র') && VOWEL_SIGNS.test(w.slice(0, -1))) return w.slice(0, -1);
    return w;
  }
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function tokenize(text: string): string[] {
  const norm = normalizeWithMap(text).norm.toLowerCase();
  const out: string[] = [];
  for (const m of norm.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
    const w = m[0];
    if (w.length < 2 && !/\d/.test(w)) continue;
    if (STOP.has(w)) continue;
    out.push(stem(w));
  }
  return out;
}

// Groups of words that mean the same thing across Bangla and English.
const SYNONYMS: string[][] = [
  ['date', 'deadline', 'last', 'due', 'তারিখ', 'শেষ', 'সর্বশেষ', 'সময়সীমা', 'মেয়াদ'],
  ['fee', 'charge', 'cost', 'price', 'payment', 'pay', 'ফি', 'চার্জ', 'খরচ', 'মূল্য', 'টাকা', 'পরিশোধ', 'মাশুল'],
  ['salary', 'remuneration', 'scale', 'grade', 'বেতন', 'বেতনক্রম', 'স্কেল', 'গ্রেড'],
  ['document', 'paper', 'certificate', 'attach', 'copy', 'কাগজ', 'কাগজপত্র', 'সনদ', 'সার্টিফিকেট', 'সংযুক্ত', 'কপি'],
  ['exam', 'examination', 'test', 'written', 'পরীক্ষা', 'লিখিত'],
  ['interview', 'viva', 'সাক্ষাৎকার', 'ভাইভা', 'মৌখিক'],
  ['apply', 'application', 'আবেদন'],
  ['age', 'বয়স', 'বয়সসীমা'],
  ['eligibility', 'qualification', 'requirement', 'যোগ্যতা', 'শিক্ষাগত'],
  ['phone', 'mobile', 'contact', 'call', 'helpline', 'ফোন', 'মোবাইল', 'যোগাযোগ', 'হেল্পলাইন'],
  ['address', 'location', 'office', 'venue', 'ঠিকানা', 'অফিস', 'কার্যালয়', 'স্থান', 'কেন্দ্র'],
  ['post', 'position', 'job', 'vacancy', 'পদ', 'চাকরি', 'চাকুরি', 'শূন্যপদ'],
  ['seat', 'আসন'],
  ['result', 'merit', 'ফলাফল', 'মেধা'],
  ['bill', 'meter', 'unit', 'বিল', 'মিটার', 'ইউনিট'],
  ['loan', 'emi', 'installment', 'interest', 'ঋণ', 'লোন', 'কিস্তি', 'সুদ'],
  ['admission', 'ভর্তি'],
  ['scholarship', 'stipend', 'বৃত্তি', 'উপবৃত্তি'],
  ['photo', 'picture', 'ছবি'],
  ['nid', 'national', 'জাতীয়', 'পরিচয়পত্র', 'এনআইডি'],
].map((g) => g.map((w) => stem(normalizeWithMap(w.toLowerCase()).norm)));

const SYN = new Map<string, Set<string>>();
for (const g of SYNONYMS) for (const w of g) SYN.set(w, new Set([...(SYN.get(w) ?? []), ...g]));

export interface Chunk {
  docId: string;
  page: number;
  start: number;
  end: number;
  text: string;
  tokens: string[];
}

export function chunkDoc(doc: DocRecord): Chunk[] {
  const chunks: Chunk[] = [];
  doc.pages.forEach((pageText, page) => {
    const paras: { s: number; e: number }[] = [];
    const re = /\n\s*\n/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(pageText))) {
      paras.push({ s: last, e: m.index });
      last = m.index + m[0].length;
    }
    paras.push({ s: last, e: pageText.length });
    let cur: { s: number; e: number } | null = null;
    const flush = () => {
      if (!cur) return;
      const text = pageText.slice(cur.s, cur.e).trim();
      if (text) chunks.push({ docId: doc.id, page, start: cur.s, end: cur.e, text, tokens: tokenize(text) });
      cur = null;
    };
    for (const p of paras) {
      if (p.e - p.s > 700) {
        flush();
        // Split long paragraphs into sentence windows of ~500 chars.
        const para = pageText.slice(p.s, p.e);
        const sent = /[^.!?।\n]+[.!?।]?\s*|\n/g;
        let ws = p.s;
        let we = p.s;
        for (const sm of para.matchAll(sent)) {
          we = p.s + (sm.index ?? 0) + sm[0].length;
          if (we - ws > 500) {
            cur = { s: ws, e: we };
            flush();
            ws = we;
          }
        }
        if (we > ws) {
          cur = { s: ws, e: we };
          flush();
        }
      } else if (cur && p.e - cur.s <= 600) {
        cur.e = p.e;
      } else {
        flush();
        cur = { s: p.s, e: p.e };
      }
    }
    flush();
  });
  return chunks;
}

export class SearchIndex {
  chunks: Chunk[] = [];
  private df = new Map<string, number>();
  private avgLen = 1;

  constructor(docs: DocRecord[]) {
    for (const d of docs) this.chunks.push(...chunkDoc(d));
    for (const c of this.chunks) for (const t of new Set(c.tokens)) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    this.avgLen = this.chunks.reduce((a, c) => a + c.tokens.length, 0) / Math.max(1, this.chunks.length) || 1;
  }

  search(query: string, limit = 8): { chunk: Chunk; score: number; terms: string[] }[] {
    const q = tokenize(query);
    if (!q.length) return [];
    const weights = new Map<string, number>();
    for (const t of q) {
      weights.set(t, Math.max(weights.get(t) ?? 0, 1));
      for (const s of SYN.get(t) ?? []) if (s !== t) weights.set(s, Math.max(weights.get(s) ?? 0, 0.6));
    }
    const N = this.chunks.length;
    const k1 = 1.3;
    const b = 0.75;
    const res: { chunk: Chunk; score: number; terms: string[] }[] = [];
    for (const c of this.chunks) {
      const tf = new Map<string, number>();
      for (const t of c.tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      let score = 0;
      const matched: string[] = [];
      for (const [t, w] of weights) {
        const f = tf.get(t);
        if (!f) continue;
        const df = this.df.get(t) ?? 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        score += w * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * c.tokens.length) / this.avgLen)));
        matched.push(t);
      }
      if (score > 0) res.push({ chunk: c, score, terms: matched });
    }
    return res.sort((x, y) => y.score - x.score).slice(0, limit);
  }
}

export type QuestionType = 'when' | 'howmuch' | 'papers' | 'contact' | 'where' | 'general';

const Q_TYPES: [QuestionType, RegExp][] = [
  ['papers', /what (?:documents|papers)|which (?:documents|papers)|documents? (?:required|needed)|need to (?:submit|attach|bring)|required (?:documents|papers)|কী কী|কি কি|কাগজ|কাগজপত্র|লাগবে|সংযুক্ত/i],
  ['when', /\bwhen\b|\bdate\b|deadline|last day|due date|কবে|কত তারিখ|তারিখ কত|শেষ তারিখ|কখন|সময়সীমা/i],
  ['howmuch', /how much|\bfee\b|\bcost\b|\bprice\b|\bamount\b|\bsalary\b|কত টাকা|ফি কত|বেতন কত|খরচ|টাকা কত|কত\s*ফি/i],
  ['contact', /phone|contact|call|helpline|e-?mail|number to|ফোন|মোবাইল|যোগাযোগ|হেল্পলাইন|ইমেইল/i],
  ['where', /\bwhere\b|address|location|venue|কোথায়|ঠিকানা|কেন্দ্র|স্থান/i],
];

export function questionType(q: string): QuestionType {
  for (const [t, re] of Q_TYPES) if (re.test(q)) return t;
  return 'general';
}

export interface Answer {
  type: QuestionType;
  doc?: DocRecord;
  date?: FoundDate;
  amount?: FoundAmount;
  list?: string[];
  contacts?: string[];
  sentence?: { text: string; page: number; span: Span };
  hits: { chunk: Chunk; score: number; terms: string[] }[];
}

function within(span: Span, c: Chunk): boolean {
  return span.start >= c.start && span.end <= c.end;
}

/** Turn page-local chunk positions into positions in the joined document text. */
function pageOffset(doc: DocRecord, page: number): number {
  let off = 0;
  for (let i = 0; i < page; i++) off += doc.pages[i].length + 2;
  return off;
}

function bestSentence(c: Chunk, terms: string[]): { text: string; start: number; end: number } {
  let best = { text: c.text.slice(0, 220), start: c.start, end: c.start + Math.min(220, c.text.length), score: -1 };
  const raw = c.text;
  for (const m of raw.matchAll(/[^.!?।\n]+[.!?।]?/g)) {
    const s = m[0].trim();
    if (s.length < 8) continue;
    const toks = new Set(tokenize(s));
    let score = 0;
    for (const t of terms) if (toks.has(t)) score += 1;
    score += Math.min(s.length, 200) / 1000;
    if (score > best.score) {
      const st = c.start + (m.index ?? 0) + m[0].indexOf(s);
      best = { text: s, start: st, end: st + s.length, score };
    }
  }
  return best;
}

export function answer(question: string, docs: DocRecord[], index?: SearchIndex): Answer {
  const idx = index ?? new SearchIndex(docs);
  const hits = idx.search(question);
  const type = questionType(question);
  const out: Answer = { type, hits };
  if (!hits.length) return out;
  const top = hits[0];
  const doc = docs.find((d) => d.id === top.chunk.docId);
  out.doc = doc;
  if (!doc) return out;
  const off = pageOffset(doc, top.chunk.page);
  const docChunks = hits.filter((h) => h.chunk.docId === doc.id);
  const inHit = (span: Span) => docChunks.some((h) => within({ start: span.start - pageOffset(doc, h.chunk.page), end: span.end - pageOffset(doc, h.chunk.page) }, h.chunk));

  if (type === 'when') {
    const wantEvent = /exam|test|interview|viva|পরীক্ষা|সাক্ষাৎকার|ভাইভা/i.test(question);
    const wantPay = /pay|bill|পরিশোধ|বিল/i.test(question);
    const pref = wantEvent ? 'event' : wantPay ? 'payment' : 'deadline';
    const cands = doc.facts.dates.filter((d) => ACTIONABLE.includes(d.kind));
    out.date =
      cands.find((d) => d.kind === pref && inHit(d.span)) ??
      cands.find((d) => d.kind === pref) ??
      cands.find((d) => inHit(d.span)) ??
      cands[0] ??
      doc.facts.dates[0];
  } else if (type === 'howmuch') {
    const am = doc.facts.amounts;
    const isTotal = (a: FoundAmount) => /total|payable|grand|net amount|মোট|পরিশোধযোগ্য|বিলের পরিমাণ|সর্বমোট/i.test(a.context);
    if (/salary|বেতন/i.test(question)) out.amount = am.find((a) => a.kind === 'salary') ?? am[0];
    else if (/\bfee|charge|ফি|চার্জ/i.test(question)) out.amount = am.find((a) => a.kind === 'fee' && inHit(a.span)) ?? am.find((a) => a.kind === 'fee') ?? am[0];
    else out.amount = am.find(isTotal) ?? am.find((a) => a.kind === 'fee') ?? am.find((a) => inHit(a.span)) ?? am[0];
  } else if (type === 'papers' && doc.facts.requirements.length) {
    out.list = doc.facts.requirements;
  } else if (type === 'contact') {
    const c = doc.facts.contacts.map((x) => x.value);
    if (c.length) out.contacts = c.slice(0, 5);
  }
  const s = bestSentence(top.chunk, top.terms);
  out.sentence = { text: s.text, page: top.chunk.page, span: { start: off + s.start, end: off + s.end } };
  return out;
}
