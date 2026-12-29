import { useEffect, useMemo, useState } from 'react';
import type { DocRecord, Lang } from '../engine/index.ts';
import { DATE_LABEL, daysUntil, formatDate, relDays } from '../engine/index.ts';
import type { T } from '../i18n.ts';
import { pick } from '../i18n.ts';
import { buildIcs, cancelReminders, scheduleReminders, upcomingDates } from '../lib/calendar.ts';
import type { Upcoming } from '../lib/calendar.ts';
import { isNative, saveFile } from '../lib/native.ts';
import { Icon } from './Icon.tsx';
import { urgency } from './kind.ts';

interface Props {
  t: T;
  lang: Lang;
  docs: DocRecord[];
  onOpen: (id: string) => void;
  reminders: boolean;
  setReminders: (v: boolean) => void;
  toast: (m: string) => void;
}

export function DatesView({ t, lang, docs, onOpen, reminders, setReminders, toast }: Props) {
  const items = useMemo(() => upcomingDates(docs, 30), [docs]);
  const [denied, setDenied] = useState(false);
  const groups: [string, Upcoming[]][] = [
    [t('overdue'), items.filter((i) => daysUntil(i.date.iso) < 0).reverse()],
    [t('thisWeek'), items.filter((i) => daysUntil(i.date.iso) >= 0 && daysUntil(i.date.iso) <= 7)],
    [t('later'), items.filter((i) => daysUntil(i.date.iso) > 7)],
  ];
  const future = items.filter((i) => daysUntil(i.date.iso) >= 0);

  useEffect(() => setDenied(false), [reminders]);

  const toggleReminders = async (on: boolean) => {
    if (!on) {
      await cancelReminders();
      setReminders(false);
      return;
    }
    const r = await scheduleReminders(future, lang);
    if (r === 'denied') {
      setDenied(true);
      setReminders(false);
    } else {
      setReminders(true);
      toast(t('remindersOn'));
    }
  };

  return (
    <div className="stack">
      <section className="section-head">
        <h1>{t('datesTitle')}</h1>
        <p className="muted">{t('datesSub')}</p>
      </section>

      {items.length === 0 ? (
        <div className="empty">
          <Icon name="history" size={42} />
          <p>{t('datesEmpty')}</p>
        </div>
      ) : (
        <>
          <div className="card reminder-card">
            <div className="row">
              <span className="grow">
                <strong>{t('reminders')}</strong>
                <br />
                <small className="muted">{isNative ? t('remindersSub') : t('remindersWeb')}</small>
              </span>
              {isNative && <input type="checkbox" className="switch" checked={reminders} onChange={(e) => void toggleReminders(e.target.checked)} aria-label={t('reminders')} />}
            </div>
            {denied && <p className="small warn-text">{t('remindersDenied')}</p>}
            {future.length > 0 && (
              <button className="btn btn-secondary btn-block" onClick={() => void saveFile('kagoj-deadlines.ics', 'text/calendar', buildIcs(future, lang))}>
                <Icon name="download" size={18} />
                {t('exportIcs')}
              </button>
            )}
          </div>

          {groups.map(([label, list]) =>
            list.length ? (
              <section key={label} className="date-group">
                <h2 className="mini-head">{label}</h2>
                <ul className="timeline">
                  {list.map((it) => {
                    const n = daysUntil(it.date.iso);
                    const u = n < 0 ? 'past' : urgency(n);
                    const [day, mon] = formatDate(it.date.iso, lang).split(' ');
                    return (
                      <li key={`${it.doc.id}-${it.key}`}>
                        <button className={`tl-item u-${u}`} onClick={() => onOpen(it.doc.id)}>
                          <span className="cal-chip">
                            <b>{day}</b>
                            <span>{mon}</span>
                          </span>
                          <span className="grow tl-main">
                            <span className="tl-kind">
                              {pick(DATE_LABEL[it.date.kind], lang)} · <b>{relDays(it.date.iso, lang)}</b>
                              {it.date.time && <span className="faint"> · {it.date.time}</span>}
                            </span>
                            <span className="tl-title" dir="auto">
                              {it.doc.title}
                            </span>
                          </span>
                          <Icon name="chevronRight" size={18} className="chev-r" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null,
          )}
        </>
      )}
    </div>
  );
}
