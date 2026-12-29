<div align="center">

<img src="public/icons/icon-192.png" width="88" alt="Kagoj logo" />

# Kagoj · কাগজ

**Your documents, made simple — a free, private document assistant for Bangladesh.**

Add a job circular, admission notice, bill, certificate or agreement (PDF, photo or text).
Kagoj finds the **deadlines, fees and required papers**, explains **hard official words** in plain
Bangla or English, **reminds you** before the last date, and answers questions across all your documents.

[**Open the web app**](https://kagoj-bd.vercel.app) ·
[**Download for Android (APK)**](https://github.com/1804091Sadia/kagoj/releases/latest/download/Kagoj.apk) ·
[Report an issue](https://github.com/1804091Sadia/kagoj/issues)

</div>

| Your documents | Everything in one view | Deadlines | Ask your documents |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/home.png" width="200" alt="Library" /> | <img src="docs/screenshots/document.png" width="200" alt="Document view" /> | <img src="docs/screenshots/deadlines.png" width="200" alt="Deadlines" /> | <img src="docs/screenshots/ask.png" width="200" alt="Ask" /> |

## Why

Important papers in Bangladesh are long, formal and often in dense official Bangla: “স্মারক নং”,
“সত্যায়িত ফটোকপি”, “যথাযথ কর্তৃপক্ষের মাধ্যমে”, “অফেরতযোগ্য”. People miss application deadlines,
pay late fees on bills, or arrive at a viva without the right certificate. Kagoj reads the paper
for you and turns it into: what it is, what to do, by when, how much, and what to bring.

## Features

- **Add anything:** PDFs (text PDFs instantly; scanned PDFs and old Bijoy/SutonnyMJ PDFs via on-device OCR), photos/screenshots, pasted text, or share straight from another app on Android.
- **Key facts, automatically:** Bangla and English dates in any common format (১৫ই জানুয়ারি ২০২৭, 15/01/2027, Jan 15, ২০২৭ সালের ১৫ জানুয়ারি …), classified as deadline, payment due, exam/event, expiry, start or issue date — with times like “বিকাল ৫টা”.
- **Money:** fees, salary ranges, totals, late fees (with lakh/crore support).
- **Checklists:** “প্রয়োজনীয় কাগজপত্র / Documents required / যোগ্যতা” lists become tickable checklists.
- **Plain-language summary** in Bangla or English, plus **65 hard words explained** (official, legal, banking), with risky contract terms flagged.
- **Deadlines dashboard** across all documents, **calendar export (.ics)** and **Android reminders** (3 days, 1 day and on the day).
- **Ask your documents** in Bangla or English: cross-language search (BM25 + synonyms) with direct answers — a date for “কবে?”, an amount for “কত টাকা?”, a list for “কী কী কাগজ লাগবে?” — always with the source sentence.
- **Private by design:** everything is stored in IndexedDB on the device; backup/restore to a file.
- **Optional AI** (off by default): “Explain simply” and “Ask AI”, grounded — every AI point must quote your document word-for-word, and anything that doesn't is removed and counted.
- Installable PWA (works offline), light/dark themes, Android app.

## How it works

```
PDF ─► pdf.js text layer ──┐  (garbled/scanned? ─► render pages ─► tesseract.js ben+eng)
photo ─► tesseract.js ─────┼─► normalise (Bangla digits, nukta letters, ZWJ) with a map back to the text
text ──────────────────────┘        │
                                    ├─► date finder (5 patterns, BN/EN months, ordinals) ─► context classifier
                                    ├─► money, contacts, reference numbers, requirement lists, document type
                                    ├─► glossary (65 terms) and plain summary
                                    └─► chunks ─► BM25 index with BN↔EN synonyms ─► extractive answers
```

Everything above runs offline in the browser/app. The optional AI is only called when the user taps an AI button,
and only receives the passages needed for that request.

### Turning on AI (optional)

- **For everyone (server):** in Vercel → Project → Settings → Environment Variables, add `ANTHROPIC_API_KEY` (Claude; model via `ANTHROPIC_MODEL`, default `claude-opus-5-5`) or `GEMINI_API_KEY` (free tier available; model via `GEMINI_MODEL`).
- **Per user (bring your own key):** in the app, More → AI help → paste a free Gemini API key. It is stored only on that device and requests go directly to Google.

## Run it yourself

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine tests (dates, money, checklists, Q&A) — Node 22+
npm run build      # type-check + production build
```

**Android:** JDK 21 + Android SDK (API 37), then `npm run cap:sync` and `cd android && ./gradlew assembleDebug`.

## Project structure

```
src/engine/     dates, facts, glossary, search/answers, summaries — pure TypeScript, no UI
src/lib/        pdf.js + OCR import, IndexedDB store, calendar/.ics + reminders, AI client
src/components/ React UI (library, document view, deadlines, ask, settings)
api/ai.ts       optional grounded AI endpoint (Vercel function)
android/        Capacitor Android project (share target for PDFs/images/text, reminders)
```

## Roadmap

- Bijoy → Unicode conversion for legacy PDFs (faster than OCR)
- Detect missing papers by matching a circular's checklist against documents already in the library
- Family sharing of deadlines

## Disclaimer

Kagoj helps you read documents; it does not replace the official notice. Always confirm dates and fees on the
issuing office's official website. Sample documents in this repository are invented.

## License

[MIT](LICENSE) © 2026 Sadia Islam Nova
