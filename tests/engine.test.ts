import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, findDates, findGlossary, GLOSSARY, makeDoc, plainSummary, SearchIndex } from '../src/engine/index.ts';
import { SAMPLE_DOCS } from '../src/data/samples.ts';

const NOW = new Date(2026, 11, 30); // 30 Dec 2026
const docs = SAMPLE_DOCS.map((s) => makeDoc([s.text], { source: 'text', fileName: s.fileName, now: NOW }));
const byId = Object.fromEntries(SAMPLE_DOCS.map((s, i) => [s.id, docs[i]]));
const kinds = (id: string) => byId[id].facts.dates.map((d) => `${d.iso}:${d.kind}`);

test('document types are recognised', () => {
  assert.equal(byId['job-bn'].facts.kind, 'job');
  assert.equal(byId['admission-en'].facts.kind, 'admission');
  assert.equal(byId['bill-en'].facts.kind, 'bill');
  assert.ok(['contract', 'bank'].includes(byId['loan-en'].facts.kind), byId['loan-en'].facts.kind);
});

test('Bangla circular: dates and their meaning', () => {
  const k = kinds('job-bn');
  assert.ok(k.includes('2026-12-10:issue'), k.join(' '));
  assert.ok(k.includes('2026-12-20:start'), k.join(' '));
  assert.ok(k.includes('2027-01-19:deadline'), k.join(' '));
  const dl = byId['job-bn'].facts.dates.find((d) => d.iso === '2027-01-19');
  assert.ok(dl?.time?.includes('5'), `time: ${dl?.time}`);
});

test('English admission notice: range, exam with time, admit card', () => {
  const k = kinds('admission-en');
  assert.ok(k.includes('2026-12-15:start'), k.join(' '));
  assert.ok(k.includes('2027-01-10:deadline'), k.join(' '));
  assert.ok(k.includes('2027-02-07:event'), k.join(' '));
  const exam = byId['admission-en'].facts.dates.find((d) => d.iso === '2027-02-07');
  assert.ok(exam?.time?.startsWith('10:00'), `time: ${exam?.time}`);
});

test('bill: payment date, total amount, late fee', () => {
  const k = kinds('bill-en');
  assert.ok(k.includes('2026-12-20:payment'), k.join(' '));
  const am = byId['bill-en'].facts.amounts;
  assert.ok(am.some((a) => a.value === 2224.43), am.map((a) => a.value).join(','));
  assert.ok(am.some((a) => a.kind === 'fine' && a.value === 111.22), am.map((a) => `${a.value}:${a.kind}`).join(','));
});

test('loan: lakh amounts, EMI due date and risky terms', () => {
  const f = byId['loan-en'].facts;
  assert.ok(f.amounts.some((a) => a.value === 300000), f.amounts.map((a) => a.value).join(','));
  assert.ok(kinds('loan-en').includes('2027-01-05:payment'), kinds('loan-en').join(' '));
  const watch = findGlossary(byId['loan-en'].pages[0]).filter((h) => GLOSSARY[h.index].watch).map((h) => GLOSSARY[h.index].terms[0]);
  for (const w of ['interest rate', 'penalty', 'guarantor', 'termination', 'arbitration']) assert.ok(watch.some((x) => x.includes(w)), `${w} in ${watch.join(',')}`);
});

test('required documents become a checklist', () => {
  assert.equal(byId['job-bn'].checklist.length, 5, byId['job-bn'].facts.requirements.join(' | '));
  assert.ok(byId['admission-en'].checklist.length >= 6, byId['admission-en'].facts.requirements.join(' | '));
});

test('Bangla number formats and ordinals', () => {
  const d = findDates('ভর্তি পরীক্ষা ২১শে ফেব্রুয়ারি ২০২৭ তারিখে। ফি জমার শেষ তারিখ ০৫-০২-২৭।', NOW);
  const k = d.map((x) => `${x.iso}:${x.kind}`);
  assert.ok(k.includes('2027-02-21:event'), k.join(' '));
  assert.ok(k.includes('2027-02-05:deadline'), k.join(' '));
});

test('no false dates from validity words, phones or times', () => {
  const d = findDates('মেয়াদ ৩ বছর। ফোন: 01711-223344। ১৫ জানুয়ারি ১০টায় সভা হবে।', NOW);
  assert.deepEqual(d.map((x) => x.iso), ['2027-01-15'], d.map((x) => x.iso).join(','));
  assert.equal(d[0].kind, 'event');
});

test('"by the 15th" style deadlines with Bangla postpositions', () => {
  const d = findDates('ফরম ৩১ জানুয়ারির মধ্যে জমা দিন। লাইসেন্স ৩০/০৬/২০২৭ পর্যন্ত বৈধ।', NOW);
  const k = d.map((x) => `${x.iso}:${x.kind}`);
  assert.ok(k.includes('2027-01-31:deadline'), k.join(' '));
  assert.ok(k.includes('2027-06-30:expiry'), k.join(' '));
});

test('questions in Bangla and English find the right answer', () => {
  const idx = new SearchIndex(docs);
  const a1 = answer('আবেদনের শেষ তারিখ কবে?', docs, idx);
  assert.equal(a1.doc?.id, byId['job-bn'].id);
  assert.equal(a1.date?.iso, '2027-01-19');

  const a2 = answer('When is the admission test?', docs, idx);
  assert.equal(a2.date?.iso, '2027-02-07');

  const a3 = answer('ভর্তি পরীক্ষা কবে?', docs, idx);
  assert.equal(a3.date?.iso, '2027-02-07', `doc=${a3.doc?.title}`);

  const a4 = answer('What documents are required for admission?', docs, idx);
  assert.ok((a4.list?.length ?? 0) >= 4);

  const a5 = answer('How much is the electricity bill?', docs, idx);
  assert.equal(a5.amount?.value, 2224.43, `got ${a5.amount?.value}`);

  const a6 = answer('বেতন কত?', docs, idx);
  assert.equal(a6.doc?.id, byId['job-bn'].id);
});

test('plain summary mentions the deadline and the fee', () => {
  const s = plainSummary(byId['admission-en'], NOW).map((l) => l.en).join(' ');
  assert.ok(s.includes('10 Jan 2027'), s);
  assert.ok(s.includes('1,000'), s);
  const bn = plainSummary(byId['job-bn'], NOW).map((l) => l.bn).join(' ');
  assert.ok(bn.includes('১৯ জানুয়ারি ২০২৭'), bn);
});
