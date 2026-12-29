// Calendar export (.ics, works with Google Calendar, Outlook, phone calendars)
// and on Android, local reminder notifications.

import type { DocRecord, FoundDate } from '../engine/index.ts';
import { ACTIONABLE, DATE_LABEL, daysUntil } from '../engine/index.ts';
import { isNative } from './native.ts';

export interface Upcoming {
  doc: DocRecord;
  date: FoundDate;
  key: string;
}

export function upcomingDates(docs: DocRecord[], includePast = 14, now = new Date()): Upcoming[] {
  const out: Upcoming[] = [];
  for (const doc of docs) {
    for (const date of doc.facts.dates) {
      if (!ACTIONABLE.includes(date.kind)) continue;
      const key = `${date.iso}|${date.span.start}`;
      if (doc.dismissed.includes(key)) continue;
      if (daysUntil(date.iso, now) < -includePast) continue;
      out.push({ doc, date, key });
    }
  }
  return out.sort((a, b) => a.date.iso.localeCompare(b.date.iso));
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

function fold(line: string): string {
  // RFC 5545: lines longer than 75 octets are folded. Keep it simple by characters.
  const parts: string[] = [];
  let s = line;
  while (s.length > 70) {
    parts.push(s.slice(0, 70));
    s = ` ${s.slice(70)}`;
  }
  parts.push(s);
  return parts.join('\r\n');
}

export function buildIcs(items: Upcoming[], lang: 'en' | 'bn'): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kagoj//Document deadlines//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const it of items) {
    const start = it.date.iso.replace(/-/g, '');
    const d = new Date(`${it.date.iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    const end = d.toISOString().slice(0, 10).replace(/-/g, '');
    const label = DATE_LABEL[it.date.kind][lang];
    lines.push(
      'BEGIN:VEVENT',
      `UID:${it.doc.id}-${it.key.replace(/[^0-9a-z]/gi, '')}@kagoj`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      fold(`SUMMARY:${esc(`${label}: ${it.doc.title}`)}`),
      fold(`DESCRIPTION:${esc(`${it.date.context}${it.date.time ? ` (${it.date.time})` : ''}`)}`),
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      fold(`DESCRIPTION:${esc(`${label}: ${it.doc.title}`)}`),
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

// ---------------------------------------------------------------------------
// Android reminders: 3 days before, 1 day before and on the day, at 9:00.
// ---------------------------------------------------------------------------
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 2_000_000_000;
}

export async function remindersSupported(): Promise<boolean> {
  return isNative;
}

export async function scheduleReminders(items: Upcoming[], lang: 'en' | 'bn'): Promise<'ok' | 'denied' | 'unsupported'> {
  if (!isNative) return 'unsupported';
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') return 'denied';
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  const now = Date.now();
  const notifications = [];
  for (const it of items) {
    const [y, m, d] = it.date.iso.split('-').map(Number);
    for (const before of [3, 1, 0]) {
      const at = new Date(y, m - 1, d - before, 9, 0, 0);
      if (at.getTime() <= now) continue;
      const label = DATE_LABEL[it.date.kind][lang];
      const when = before === 0 ? (lang === 'bn' ? 'আজ' : 'Today') : lang === 'bn' ? `${before === 1 ? 'আগামীকাল' : '৩ দিন পর'}` : before === 1 ? 'Tomorrow' : 'In 3 days';
      notifications.push({
        id: hash(`${it.doc.id}|${it.key}|${before}`),
        title: `${when}: ${label}`,
        body: it.doc.title,
        schedule: { at, allowWhileIdle: true },
        extra: { docId: it.doc.id },
      });
    }
  }
  if (notifications.length) await LocalNotifications.schedule({ notifications: notifications.slice(0, 60) });
  return 'ok';
}

export async function cancelReminders(): Promise<void> {
  if (!isNative) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
}
