export type Lang = 'en' | 'bn';

export interface L10n {
  en: string;
  bn: string;
}

export interface Span {
  start: number;
  end: number;
}

export type DateKind = 'deadline' | 'payment' | 'event' | 'expiry' | 'start' | 'issue' | 'birth' | 'other';

export interface FoundDate {
  /** YYYY-MM-DD */
  iso: string;
  kind: DateKind;
  span: Span;
  /** The sentence/line around the date, for display. */
  context: string;
  time?: string;
  /** Year was missing and had to be inferred. */
  inferredYear?: boolean;
}

export type AmountKind = 'fee' | 'salary' | 'due' | 'fine' | 'balance' | 'other';

export interface FoundAmount {
  value: number;
  raw: string;
  kind: AmountKind;
  span: Span;
  context: string;
}

export interface Contact {
  kind: 'phone' | 'email' | 'web';
  value: string;
  span: Span;
}

export interface RefNo {
  label: string;
  value: string;
  span: Span;
}

export type DocKind =
  | 'job'
  | 'admission'
  | 'scholarship'
  | 'bill'
  | 'bank'
  | 'certificate'
  | 'contract'
  | 'notice'
  | 'receipt'
  | 'medical'
  | 'letter'
  | 'other';

export interface Facts {
  kind: DocKind;
  dates: FoundDate[];
  amounts: FoundAmount[];
  contacts: Contact[];
  refs: RefNo[];
  requirements: string[];
  /** Short title guessed from the text (subject line, post name, first heading). */
  title: string;
  lang: 'bn' | 'en' | 'mixed';
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface DocRecord {
  id: string;
  title: string;
  addedAt: number;
  updatedAt: number;
  source: 'pdf' | 'image' | 'text';
  fileName?: string;
  mime?: string;
  pages: string[];
  facts: Facts;
  checklist: ChecklistItem[];
  /** Dates the user dismissed from the deadline list (iso|start). */
  dismissed: string[];
  pinned?: boolean;
  note?: string;
  thumb?: string;
}
