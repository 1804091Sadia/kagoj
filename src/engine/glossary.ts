// Hard words in official, legal and banking documents, explained simply.

import { normalizePattern, normalizeWithMap, toOriginalSpan } from './normalize.ts';
import type { L10n, Span } from './types.ts';

export interface Term {
  terms: string[];
  meaning: L10n;
  /** Worth a warning when found in a contract or loan document. */
  watch?: boolean;
}

export const GLOSSARY: Term[] = [
  { terms: ['স্মারক', 'স্মারক নং', 'memo no', 'memo number'], meaning: { en: 'Memo/reference number of an official letter — quote it when you contact the office.', bn: 'সরকারি চিঠির রেফারেন্স নম্বর — অফিসে যোগাযোগের সময় এটি উল্লেখ করুন।' } },
  { terms: ['প্রজ্ঞাপন', 'gazette notification'], meaning: { en: 'An official order or announcement published by the government.', bn: 'সরকারের জারি করা আনুষ্ঠানিক আদেশ বা ঘোষণা।' } },
  { terms: ['পরিপত্র'], meaning: { en: 'Circular: instructions sent by a ministry or department to its offices.', bn: 'মন্ত্রণালয় বা দপ্তর থেকে অধীন অফিসগুলোতে পাঠানো নির্দেশনাপত্র।' } },
  { terms: ['অফিস আদেশ', 'office order'], meaning: { en: 'An internal instruction issued by an office.', bn: 'কোনো দপ্তরের ভেতরের আদেশ।' } },
  { terms: ['সত্যায়িত', 'সত্যায়ন', 'attested', 'attestation'], meaning: { en: 'A photocopy signed and stamped by an authorised officer (often a first-class gazetted officer) to confirm it matches the original.', bn: 'ফটোকপিতে অনুমোদিত কর্মকর্তার (প্রায়ই প্রথম শ্রেণির গেজেটেড কর্মকর্তা) সই-সিল, যা মূল কপির সাথে মিল নিশ্চিত করে।' } },
  { terms: ['প্রথম শ্রেণির গেজেটেড', 'first class gazetted', '1st class gazetted', 'gazetted officer'], meaning: { en: 'A senior (class-1) government officer who is allowed to attest documents.', bn: 'প্রথম শ্রেণির সরকারি কর্মকর্তা, যিনি কাগজ সত্যায়ন করতে পারেন।' } },
  { terms: ['চারিত্রিক সনদ', 'character certificate'], meaning: { en: 'A letter confirming good conduct, usually from a union parishad chairman, ward councillor or gazetted officer.', bn: 'ভালো চরিত্রের প্রত্যয়নপত্র — সাধারণত ইউপি চেয়ারম্যান, ওয়ার্ড কাউন্সিলর বা গেজেটেড কর্মকর্তা দেন।' } },
  { terms: ['নাগরিকত্ব সনদ', 'citizenship certificate', 'nationality certificate'], meaning: { en: 'Proof of citizenship from your union parishad, pourashava or city corporation.', bn: 'ইউনিয়ন পরিষদ, পৌরসভা বা সিটি কর্পোরেশন থেকে দেওয়া নাগরিকত্বের প্রমাণপত্র।' } },
  { terms: ['প্রত্যয়নপত্র', 'প্রত্যয়ন পত্র'], meaning: { en: 'A letter confirming a fact, e.g. that you are a student or an employee.', bn: 'কোনো তথ্য নিশ্চিত করে দেওয়া পত্র — যেমন ছাত্রত্ব বা চাকরির প্রত্যয়ন।' } },
  { terms: ['অভিজ্ঞতা সনদ', 'experience certificate'], meaning: { en: 'A certificate from a previous employer about your work experience.', bn: 'আগের কর্মস্থল থেকে পাওয়া কাজের অভিজ্ঞতার সনদ।' } },
  { terms: ['testimonial', 'প্রশংসাপত্র'], meaning: { en: 'A certificate from your school or college confirming you completed a course or exam.', bn: 'কোর্স বা পরীক্ষা সম্পন্নের প্রত্যয়নপত্র — সাধারণত স্কুল/কলেজ দেয়।' } },
  { terms: ['হলফনামা', 'এফিডেভিট', 'affidavit'], meaning: { en: 'A written statement sworn before a notary or magistrate.', bn: 'নোটারি বা ম্যাজিস্ট্রেটের সামনে শপথ করে দেওয়া লিখিত ঘোষণা।' } },
  { terms: ['নোটারি', 'notary', 'notarized', 'notarised'], meaning: { en: 'A notary public is an authorised lawyer who certifies signatures and documents.', bn: 'নোটারি পাবলিক — সই ও কাগজ প্রত্যয়নের জন্য অনুমোদিত আইনজীবী।' } },
  { terms: ['অঙ্গীকারনামা', 'undertaking'], meaning: { en: 'A written promise that you will (or will not) do something.', bn: 'কোনো কিছু করবেন (বা করবেন না) মর্মে লিখিত প্রতিশ্রুতি।' } },
  { terms: ['অনাপত্তি সনদ', 'অনাপত্তিপত্র', 'no objection certificate', 'noc'], meaning: { en: 'No-objection certificate: a letter, usually from your employer, saying they allow you to apply.', bn: 'আপত্তি নেই মর্মে অনুমতিপত্র — সাধারণত আপনার কর্মরত প্রতিষ্ঠান দেয়।' } },
  { terms: ['যথাযথ কর্তৃপক্ষের মাধ্যমে', 'through proper channel', 'proper channel'], meaning: { en: 'Your application must be sent through (and approved by) your current office.', bn: 'বর্তমান কর্মস্থলের অনুমোদন নিয়ে তাদের মাধ্যমে আবেদন পাঠাতে হবে।' } },
  { terms: ['অগ্রায়ন', 'অগ্রায়ণ', 'forwarding'], meaning: { en: 'Forwarding: your office officially passes your application on.', bn: 'আপনার অফিস কর্তৃক আবেদনটি আনুষ্ঠানিকভাবে পরবর্তী দপ্তরে পাঠানো।' } },
  { terms: ['পে-অর্ডার', 'পে অর্ডার', 'pay order'], meaning: { en: 'A bank-issued payment instrument, like a guaranteed cheque.', bn: 'ব্যাংকের দেওয়া নিশ্চিত অর্থপ্রদানের আদেশ — অনেকটা নিশ্চিত চেকের মতো।' } },
  { terms: ['ব্যাংক ড্রাফট', 'ব্যাংক ড্রাফ্ট', 'demand draft', 'bank draft'], meaning: { en: 'A prepaid draft bought from a bank to pay a fee.', bn: 'ফি পরিশোধের জন্য ব্যাংক থেকে কেনা অগ্রিম পরিশোধিত ড্রাফট।' } },
  { terms: ['ট্রেজারি চালান', 'চালান', 'challan', 'treasury challan'], meaning: { en: 'A form used to pay a fee into the government treasury through a bank.', bn: 'ব্যাংকের মাধ্যমে সরকারি কোষাগারে ফি জমার ফর্ম।' } },
  { terms: ['জামানত', 'security deposit', 'security money'], meaning: { en: 'Money held as a guarantee; refundable only under the stated conditions.', bn: 'নিশ্চয়তা হিসেবে জমা রাখা টাকা — শুধু শর্ত পূরণ হলে ফেরতযোগ্য।' }, watch: true },
  { terms: ['অফেরতযোগ্য', 'ফেরতযোগ্য নয়', 'non-refundable', 'non refundable'], meaning: { en: 'This money will not be returned.', bn: 'এই টাকা ফেরত দেওয়া হবে না।' }, watch: true },
  { terms: ['দরপত্র', 'tender'], meaning: { en: 'A call for offers to supply goods or services.', bn: 'পণ্য বা সেবা সরবরাহের জন্য প্রস্তাব আহ্বান।' } },
  { terms: ['কোটা', 'quota'], meaning: { en: 'A share of posts or seats reserved for certain groups.', bn: 'নির্দিষ্ট গোষ্ঠীর জন্য সংরক্ষিত পদ বা আসনের অংশ।' } },
  { terms: ['বয়সসীমা', 'বয়স সীমা', 'age limit'], meaning: { en: 'The allowed age range, usually counted on a specific date stated in the notice.', bn: 'অনুমোদিত বয়সের সীমা — সাধারণত বিজ্ঞপ্তিতে দেওয়া নির্দিষ্ট তারিখ ধরে গণনা করা হয়।' } },
  { terms: ['বেতন স্কেল', 'বেতনক্রম', 'pay scale', 'national pay scale'], meaning: { en: 'The salary range for the post under the national pay scale (grade 1 is the highest).', bn: 'জাতীয় বেতন স্কেল অনুযায়ী পদের বেতনসীমা (গ্রেড ১ সর্বোচ্চ)।' } },
  { terms: ['যোগদান', 'joining'], meaning: { en: 'The date you must start the job.', bn: 'চাকরিতে কাজ শুরুর তারিখ।' } },
  { terms: ['শিক্ষানবিশ', 'শিক্ষানবিসকাল', 'probation', 'probationary'], meaning: { en: 'A trial period before a job becomes permanent.', bn: 'চাকরি স্থায়ী হওয়ার আগের পরীক্ষামূলক সময়।' } },
  { terms: ['বিধি মোতাবেক', 'বিধি অনুযায়ী', 'as per rules'], meaning: { en: 'According to the official rules.', bn: 'নিয়ম অনুযায়ী।' } },
  { terms: ['সংযুক্তি', 'enclosure', 'enclosed'], meaning: { en: 'Papers attached with the letter or application.', bn: 'চিঠি বা আবেদনের সাথে যুক্ত কাগজপত্র।' } },
  { terms: ['অনুলিপি', 'copy forwarded', 'copy to'], meaning: { en: 'The list of offices that also received this letter.', bn: 'যাদের কাছে চিঠির কপি পাঠানো হয়েছে তাদের তালিকা।' } },
  { terms: ['বরাবর'], meaning: { en: '“To” — the person or office the application is addressed to.', bn: 'যাঁর কাছে আবেদন করা হচ্ছে।' } },
  { terms: ['মেয়াদোত্তীর্ণ', 'expired', 'expiry date'], meaning: { en: 'The validity has ended (or the date it ends).', bn: 'মেয়াদ শেষ হয়ে গেছে (বা যে তারিখে শেষ হবে)।' } },
  { terms: ['নবায়ন', 'renewal'], meaning: { en: 'Renewing a licence or document before it expires.', bn: 'মেয়াদ শেষ হওয়ার আগে লাইসেন্স বা কাগজ নবায়ন করা।' } },
  { terms: ['ইউজার আইডি', 'user id'], meaning: { en: 'Your application ID — keep it safe; you need it to download the admit card.', bn: 'আবেদনের আইডি — সংরক্ষণ করুন; প্রবেশপত্র নামাতে এটি লাগবে।' } },
  { terms: ['প্রবেশপত্র', 'admit card'], meaning: { en: 'The card you must bring to enter the exam hall.', bn: 'পরীক্ষার হলে প্রবেশের জন্য যে কার্ড সঙ্গে আনতে হয়।' } },
  { terms: ['মেধাতালিকা', 'মেধা তালিকা', 'merit list'], meaning: { en: 'The ranked list of selected candidates.', bn: 'নির্বাচিত প্রার্থীদের ক্রমানুসারে তালিকা।' } },
  { terms: ['অপেক্ষমাণ তালিকা', 'waiting list'], meaning: { en: 'Candidates who may be called if seats become free.', bn: 'আসন খালি হলে যাদের ডাকা হতে পারে।' } },
  { terms: ['সমমান', 'equivalent'], meaning: { en: 'Another qualification of the same level is also accepted.', bn: 'সমান স্তরের অন্য যোগ্যতাও গ্রহণযোগ্য।' } },
  { terms: ['জিপিএ', 'সিজিপিএ', 'gpa', 'cgpa'], meaning: { en: 'Grade point average (out of 5.00 for SSC/HSC, usually 4.00 at universities).', bn: 'গ্রেড পয়েন্ট গড় (এসএসসি/এইচএসসিতে ৫.০০, বিশ্ববিদ্যালয়ে সাধারণত ৪.০০ স্কেলে)।' } },
  { terms: ['কেওয়াইসি', 'kyc'], meaning: { en: 'Know Your Customer: the identity check banks and mobile banking services do.', bn: 'গ্রাহকের পরিচয় যাচাই — ব্যাংক ও মোবাইল ব্যাংকিং সেবা এটি করে।' } },
  { terms: ['টিআইএন', 'ই-টিআইএন', 'e-tin', 'tin certificate'], meaning: { en: 'Your tax identification number from the National Board of Revenue (NBR).', bn: 'জাতীয় রাজস্ব বোর্ডের (এনবিআর) দেওয়া করদাতা শনাক্তকরণ নম্বর।' } },
  { terms: ['ট্রেড লাইসেন্স', 'trade license', 'trade licence'], meaning: { en: 'A licence to run a business, from the city corporation, pourashava or union parishad.', bn: 'ব্যবসা চালানোর লাইসেন্স — সিটি কর্পোরেশন, পৌরসভা বা ইউনিয়ন পরিষদ দেয়।' } },
  { terms: ['খতিয়ান', 'পর্চা', 'khatian'], meaning: { en: 'A land record showing who owns a plot.', bn: 'জমির মালিকানার সরকারি রেকর্ড।' } },
  { terms: ['নামজারি', 'mutation'], meaning: { en: 'Updating the land record to the new owner’s name.', bn: 'জমির রেকর্ড নতুন মালিকের নামে হালনাগাদ করা।' } },
  { terms: ['দলিল', 'deed'], meaning: { en: 'A registered legal document that transfers property.', bn: 'সম্পত্তি হস্তান্তরের নিবন্ধিত আইনি কাগজ।' } },
  { terms: ['indemnity', 'indemnify', 'ক্ষতিপূরণ'], meaning: { en: 'You promise to cover the other side’s losses in certain situations.', bn: 'নির্দিষ্ট পরিস্থিতিতে অপর পক্ষের ক্ষতি আপনি পূরণ করবেন — এমন শর্ত।' }, watch: true },
  { terms: ['liability', 'liable', 'দায়বদ্ধ'], meaning: { en: 'Legal responsibility to pay for damage or debts.', bn: 'ক্ষতি বা দেনার আইনি দায়।' }, watch: true },
  { terms: ['arbitration', 'সালিশ'], meaning: { en: 'Disputes are settled by a private arbitrator instead of a court.', bn: 'বিরোধ আদালতের বদলে সালিশকারীর মাধ্যমে মীমাংসা হবে।' }, watch: true },
  { terms: ['termination', 'terminate', 'চুক্তি বাতিল'], meaning: { en: 'How and when the agreement can be ended — check the notice you must give.', bn: 'চুক্তি কীভাবে ও কখন শেষ করা যাবে — কত দিন আগে জানাতে হবে দেখে নিন।' }, watch: true },
  { terms: ['collateral', 'mortgage', 'বন্ধক'], meaning: { en: 'Property pledged to secure a loan; the lender can take it if you don’t repay.', bn: 'ঋণের বিপরীতে বন্ধক রাখা সম্পদ — পরিশোধ না করলে ঋণদাতা তা নিতে পারে।' }, watch: true },
  { terms: ['guarantor', 'জামিনদার'], meaning: { en: 'A person who must repay if the borrower doesn’t.', bn: 'ঋণগ্রহীতা পরিশোধ না করলে যাকে পরিশোধ করতে হবে।' }, watch: true },
  { terms: ['emi', 'installment', 'instalment', 'কিস্তি'], meaning: { en: 'A fixed regular payment to repay a loan.', bn: 'ঋণ পরিশোধের নির্দিষ্ট নিয়মিত কিস্তি।' } },
  { terms: ['interest rate', 'rate of interest', 'সুদের হার'], meaning: { en: 'The yearly cost of borrowing, as a percentage.', bn: 'ঋণ নেওয়ার বার্ষিক খরচ, শতাংশে।' }, watch: true },
  { terms: ['annual percentage rate'], meaning: { en: 'The yearly cost of a loan including fees — compare loans with this.', bn: 'ফি-সহ ঋণের বার্ষিক মোট খরচের হার — ঋণ তুলনার জন্য এটি দেখুন।' } },
  { terms: ['processing fee', 'প্রসেসিং ফি'], meaning: { en: 'A one-time fee to process an application or loan.', bn: 'আবেদন বা ঋণ প্রক্রিয়াকরণের এককালীন ফি।' } },
  { terms: ['late fee', 'surcharge', 'বিলম্ব ফি', 'বিলম্ব মাশুল'], meaning: { en: 'An extra charge if you pay after the due date.', bn: 'নির্ধারিত তারিখের পরে পরিশোধ করলে বাড়তি চার্জ।' }, watch: true },
  { terms: ['lien'], meaning: { en: 'The lender’s legal claim on your property or deposit until you repay.', bn: 'পরিশোধ না হওয়া পর্যন্ত আপনার সম্পদ বা আমানতের ওপর ঋণদাতার আইনি দাবি।' }, watch: true },
  { terms: ['penalty', 'জরিমানা'], meaning: { en: 'Money you must pay for breaking a rule or a term.', bn: 'নিয়ম বা শর্ত ভঙ্গ করলে যে টাকা দিতে হয়।' }, watch: true },
  { terms: ['auto-renewal', 'automatically renew', 'auto renew'], meaning: { en: 'The contract renews by itself unless you cancel in time.', bn: 'সময়মতো বাতিল না করলে চুক্তি নিজে থেকেই নবায়ন হবে।' }, watch: true },
  { terms: ['notice period'], meaning: { en: 'How long in advance you must inform before leaving a job or ending a contract.', bn: 'চাকরি ছাড়া বা চুক্তি শেষ করার কত দিন আগে জানাতে হবে।' }, watch: true },
  { terms: ['jurisdiction', 'governing law'], meaning: { en: 'Which country’s or court’s law applies if there is a dispute.', bn: 'বিরোধ হলে কোন দেশের বা আদালতের আইন প্রযোজ্য হবে।' } },
  { terms: ['confidentiality', 'non-disclosure', 'গোপনীয়তা'], meaning: { en: 'You must keep certain information secret, sometimes even after the contract ends.', bn: 'নির্দিষ্ট তথ্য গোপন রাখতে হবে — কখনো চুক্তি শেষ হওয়ার পরেও।' } },
  { terms: ['force majeure'], meaning: { en: 'Events outside anyone’s control (like disasters) that excuse delays.', bn: 'দুর্যোগের মতো নিয়ন্ত্রণের বাইরের ঘটনা, যার কারণে দেরির দায় থাকে না।' } },
];

const BNC = '\\u0980-\\u09FF';

function termRegex(term: string): RegExp {
  const t = normalizePattern(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return /[ঀ-৿]/.test(term) ? new RegExp(`(?<![${BNC}])${t}`, 'gi') : new RegExp(`\\b${t}\\b`, 'gi');
}

const COMPILED = GLOSSARY.map((g) => ({ entry: g, res: g.terms.map(termRegex) }));

export interface GlossaryHit {
  index: number;
  spans: Span[];
}

/** Which glossary terms appear in the text, with where (max 3 spans each). */
export function findGlossary(text: string): GlossaryHit[] {
  const n = normalizeWithMap(text);
  const hits: GlossaryHit[] = [];
  const used: [number, number][] = [];
  COMPILED.forEach(({ res }, index) => {
    const spans: Span[] = [];
    for (const re of res) {
      re.lastIndex = 0;
      for (const m of n.norm.matchAll(re)) {
        const s = m.index ?? 0;
        const e = s + m[0].length;
        if (used.some(([a, b]) => s < b && e > a)) continue;
        used.push([s, e]);
        spans.push(toOriginalSpan(n, s, e));
        if (spans.length >= 3) break;
      }
      if (spans.length >= 3) break;
    }
    if (spans.length) hits.push({ index, spans });
  });
  return hits;
}
