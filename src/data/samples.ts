// Sample documents for "Try a sample" and the test-suite.
// All organisations, names, numbers and links are invented.

export interface SampleDoc {
  id: string;
  fileName: string;
  title: { en: string; bn: string };
  text: string;
}

export const SAMPLE_DOCS: SampleDoc[] = [
  {
    id: 'job-bn',
    fileName: 'নিয়োগ বিজ্ঞপ্তি - অফিস সহায়ক.pdf',
    title: { en: 'Govt. job circular (Bangla)', bn: 'সরকারি চাকরির বিজ্ঞপ্তি' },
    text: `গণপ্রজাতন্ত্রী বাংলাদেশ সরকার
জেলা প্রশাসকের কার্যালয়, নমুনাপুর
স্মারক নং: ০৫.৪২.১৯০০.০০০.১১.০০৮.২৬-১২৫
তারিখ: ১০ ডিসেম্বর ২০২৬

নিয়োগ বিজ্ঞপ্তি

জেলা প্রশাসকের কার্যালয়, নমুনাপুরের রাজস্ব খাতভুক্ত নিম্নবর্ণিত শূন্য পদে সরাসরি নিয়োগের জন্য প্রকৃত বাংলাদেশি নাগরিকদের নিকট হতে অনলাইনে আবেদনপত্র আহ্বান করা যাচ্ছে।

পদের নাম: অফিস সহায়ক
পদের সংখ্যা: ১২টি
বেতন স্কেল: ৮,২৫০-২০,০১০ টাকা (গ্রেড-২০)
শিক্ষাগত যোগ্যতা: এসএসসি বা সমমান পরীক্ষায় উত্তীর্ণ।
বয়সসীমা: ০১/১২/২০২৬ তারিখে ১৮ থেকে ৩২ বছর।

১. অনলাইনে আবেদন শুরু: ২০ ডিসেম্বর ২০২৬, সকাল ১০টা।
২. আবেদনের শেষ তারিখ: ১৯ জানুয়ারি ২০২৭, বিকাল ৫টা।
৩. আবেদন ফি বাবদ ১১২ টাকা টেলিটক প্রিপেইড মোবাইল থেকে এসএমএস এর মাধ্যমে ৭২ ঘণ্টার মধ্যে জমা দিতে হবে।
৪. আবেদনের ওয়েবসাইট: http://dcnamunapur.teletalk.com.bd

মৌখিক পরীক্ষার সময় যা যা লাগবে:
ক) সকল শিক্ষাগত যোগ্যতার মূল সনদ ও সত্যায়িত ফটোকপি
খ) জাতীয় পরিচয়পত্রের সত্যায়িত কপি
গ) ইউনিয়ন পরিষদ/পৌরসভা থেকে নেওয়া নাগরিকত্ব সনদ
ঘ) প্রথম শ্রেণির গেজেটেড কর্মকর্তার দেওয়া চারিত্রিক সনদ
ঙ) অনলাইনে পূরণকৃত আবেদনপত্রের কপি

বিশেষ দ্রষ্টব্য: কোনো ধরনের তদবির প্রার্থীর অযোগ্যতা হিসেবে গণ্য হবে।`,
  },
  {
    id: 'admission-en',
    fileName: 'Shapla University admission notice.pdf',
    title: { en: 'University admission notice', bn: 'বিশ্ববিদ্যালয় ভর্তি বিজ্ঞপ্তি' },
    text: `Shapla University — Admission Notice 2026-27 (Undergraduate)
Ref: SU/ADM/2026/417
Date: 12 December 2026

Online applications are invited for admission to first-year undergraduate programmes for the session 2026-27.

Application period: 15 December 2026 to 10 January 2027 (11:59 PM).
Application fee: Tk. 1,000 (to be paid through bKash, Rocket or Nagad after submitting the form).
Admission test (Science unit): 7 February 2027, 10:00 AM.
Admit card download: from 25 January 2027.

Eligibility:
- SSC or equivalent passed in 2023 or 2024 and HSC or equivalent passed in 2026
- Minimum total GPA of 8.00 in SSC and HSC (including 4th subject)

Documents required at the time of admission:
1. Original SSC and HSC mark sheets and testimonial
2. Two recent passport-size photographs
3. Printed copy of the admit card
4. Birth registration certificate or NID

Website: admission.shapla-university.ac.bd
Helpdesk: admission.help@shapla-university.ac.bd`,
  },
  {
    id: 'bill-en',
    fileName: 'Electricity bill November 2026.pdf',
    title: { en: 'Electricity bill', bn: 'বিদ্যুৎ বিল' },
    text: `Meghna Electric Supply Co. (sample)
Electricity Bill — November 2026
Account No: 41027789
Meter No: 551200873
Customer: Rahima Begum, House 12, Road 4, Nomunanagar

Present reading: 12,480   Previous reading: 12,215   Units used: 265 kWh
Energy charge: Tk 2,034.50
Demand charge: Tk 84.00
VAT (5%): Tk 105.93
Total amount payable: Tk 2,224.43

Last date of payment (without surcharge): 20/12/2026
Surcharge after due date: Tk 111.22
Pay through bKash, Nagad, Rocket or any listed bank branch.`,
  },
  {
    id: 'loan-en',
    fileName: 'Personal loan agreement.pdf',
    title: { en: 'Loan agreement', bn: 'ঋণ চুক্তিপত্র' },
    text: `PERSONAL LOAN AGREEMENT

This Agreement is made on 1 December 2026 between Rupkotha Finance Ltd. (hereinafter "the Lender") and Mr. Karim Uddin (hereinafter "the Borrower").

1. Loan amount: BDT 3,00,000 (three lakh taka).
2. Interest rate: 14.5% per annum (reducing balance). Processing fee: Tk 3,000 (non-refundable).
3. Repayment: 24 monthly EMIs of Tk 14,480, payable on the 5th of every month; first EMI due on 5 January 2027.
4. Late payment: a penalty of 2% of the overdue installment per month.
5. Guarantor: Mrs. Salma Khatun.
6. Prepayment is allowed after 6 EMIs with a fee of 2% on the outstanding principal.
7. Termination: the Lender may terminate this agreement and demand full repayment if two consecutive EMIs are missed.
8. Arbitration: any dispute shall be settled by arbitration in Dhaka.`,
  },
];
