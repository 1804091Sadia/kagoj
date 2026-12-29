import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { DocRecord, FoundDate, Lang } from '../engine/index.ts';
import {
  ACTIONABLE,
  AMOUNT_LABEL,
  DATE_LABEL,
  GLOSSARY,
  KIND_LABEL,
  daysUntil,
  findGlossary,
  formatDate,
  formatMoney,
  plainSummary,
  refreshDoc,
  relDays,
} from '../engine/index.ts';
import type { T } from '../i18n.ts';
import { pick } from '../i18n.ts';
import { aiMode, passagesFor, runAi } from '../lib/ai.ts';
import type { ExplainResult } from '../lib/ai.ts';
import { buildIcs } from '../lib/calendar.ts';
import { getOriginal } from '../lib/docs.ts';
import { isNative, saveFile, shareText, writeClipboard } from '../lib/native.ts';
import { Icon } from './Icon.tsx';
import { KIND_ICON, urgency } from './kind.ts';
import { Sheet } from './Sheet.tsx';

interface Props {
  t: T;
  lang: Lang;
  doc: DocRecord;
  onClose: () => void;
  onSave: (d: DocRecord) => void;
  onDelete: () => void;
  onAsk: (q: string) => void;
  toast: (m: string) => void;
}

type Mark = { start: number; end: number; cls: string; title?: string };

function Highlighted({ text, marks }: { text: string; marks: Mark[] }) {
  const sorted = [...marks].sort((a, b) => a.start - b.start).filter((m, i, arr) => i === 0 || m.start >= arr[i - 1].end);
  const out: ReactNode[] = [];
  let pos = 0;
  sorted.forEach((m, i) => {
    if (m.start > pos) out.push(<span key={`t${i}`}>{text.slice(pos, m.start)}</span>);
    out.push(
      <mark key={`m${i}`} className={m.cls} title={m.title}>
        {text.slice(m.start, m.end)}
      </mark>,
    );
    pos = m.end;
  });
  if (pos < text.length) out.push(<span key="end">{text.slice(pos)}</span>);
  return <>{out}</>;
}

export function DocSheet({ t, lang, doc, onClose, onSave, onDelete, onAsk, toast }: Props) {
  const text = useMemo(() => doc.pages.join('\n\n'), [doc]);
  const summary = useMemo(() => plainSummary(doc), [doc]);
  const glossary = useMemo(() => findGlossary(text), [text]);
  const [term, setTerm] = useState<number | null>(null);
  const [showText, setShowText] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const [newItem, setNewItem] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(doc.title);
  const [ai, setAi] = useState<'off' | 'on' | 'loading' | 'error'>('off');
  const [explain, setExplain] = useState<ExplainResult | null>(null);
  const [original, setOriginal] = useState<string | null>(null);

  useEffect(() => {
    void aiMode().then((m) => setAi(m === 'off' ? 'off' : 'on'));
    if (!isNative) void getOriginal(doc.id).then((b) => b && setOriginal(URL.createObjectURL(b)));
  }, [doc.id]);
  useEffect(() => () => void (original && URL.revokeObjectURL(original)), [original]);

  const dates = [...doc.facts.dates].sort((a, b) => {
    const pa = ACTIONABLE.includes(a.kind) ? 0 : 1;
    const pb = ACTIONABLE.includes(b.kind) ? 0 : 1;
    return pa - pb || a.iso.localeCompare(b.iso);
  });
  const visibleDates = dates.filter((d) => !doc.dismissed.includes(`${d.iso}|${d.span.start}`) && d.kind !== 'birth');
  const done = doc.checklist.filter((c) => c.done).length;

  const marks: Mark[] = [
    ...doc.facts.dates.map((d) => ({ ...d.span, cls: ACTIONABLE.includes(d.kind) ? 'mk-date' : 'mk-date soft', title: pick(DATE_LABEL[d.kind], lang) })),
    ...doc.facts.amounts.map((a) => ({ ...a.span, cls: 'mk-money', title: pick(AMOUNT_LABEL[a.kind], lang) })),
    ...glossary.flatMap((g) => g.spans.map((s) => ({ ...s, cls: 'mk-term', title: pick(GLOSSARY[g.index].meaning, lang) }))),
  ];

  const calOne = async (d: FoundDate) => {
    const ics = buildIcs([{ doc, date: d, key: `${d.iso}|${d.span.start}` }], lang);
    await saveFile(`${doc.title.slice(0, 40).replace(/[^\p{L}\p{N} _-]/gu, '') || 'deadline'}.ics`, 'text/calendar', ics);
  };

  const shareSum = async () => {
    const body = [doc.title, '', ...summary.map((l) => `• ${pick(l, lang)}`), ...(doc.checklist.length ? ['', `${t('checklist')}:`, ...doc.checklist.map((c) => `${c.done ? '☑' : '☐'} ${c.text}`)] : [])].join('\n');
    const r = await shareText(doc.title, body);
    if (r === 'copied') toast(t('copied'));
  };

  const runExplain = async () => {
    setAi('loading');
    try {
      setExplain(await runAi('explain', lang, passagesFor(text)));
      setAi('on');
    } catch (e) {
      setAi('error');
      toast(String((e as Error).message) === 'key' ? t('aiKeyBad') : t('aiFail'));
    }
  };

  const toggle = (id: string) => onSave({ ...doc, checklist: doc.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)), updatedAt: Date.now() });

  const head = (
    <>
      <button className="icon-btn plain" onClick={shareSum} aria-label={t('shareSummary')} title={t('shareSummary')}>
        <Icon name="share" size={20} />
      </button>
    </>
  );

  return (
    <Sheet title={doc.title} onClose={onClose} closeLabel={t('close')} actions={head}>
      <div className="doc-hero">
        <span className="doc-thumb lg" aria-hidden="true">
          {doc.thumb ? <img src={doc.thumb} alt="" /> : <Icon name={KIND_ICON[doc.facts.kind]} size={30} />}
        </span>
        <div className="grow">
          {renaming ? (
            <div className="row">
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onSave({ ...doc, title: title.trim() || doc.title, updatedAt: Date.now() });
                  setRenaming(false);
                }}
              >
                {t('save')}
              </button>
            </div>
          ) : (
            <h2 className="doc-h" dir="auto">
              {doc.title}{' '}
              <button className="link-btn inline" onClick={() => setRenaming(true)}>
                {t('rename')}
              </button>
            </h2>
          )}
          <p className="muted small">
            <span className="badge info">
              <Icon name={KIND_ICON[doc.facts.kind]} size={12} /> {pick(KIND_LABEL[doc.facts.kind], lang)}
            </span>{' '}
            {doc.fileName && <span className="faint">{doc.fileName}</span>} {doc.pages.length > 1 && <span className="faint">· {t('pages', { n: doc.pages.length })}</span>}
          </p>
        </div>
      </div>

      <div className="card summary-card">
        <h3 className="card-title">
          <Icon name="sparkles" size={18} /> {t('summary')}
        </h3>
        <ul className="summary">
          {summary.map((l) => (
            <li key={l.en}>{pick(l, lang)}</li>
          ))}
        </ul>
        {ai !== 'off' && !explain && (
          <button className="btn btn-secondary btn-sm" onClick={runExplain} disabled={ai === 'loading'}>
            {ai === 'loading' ? <span className="spinner sm" /> : <Icon name="sparkles" size={16} />}
            {ai === 'loading' ? t('aiWorking') : t('explainAi')}
          </button>
        )}
        {explain && (
          <div className="ai-box rise">
            <ul className="summary">
              {explain.points.map((p, i) => (
                <li key={i}>
                  {p.text}
                  <q dir="auto">{p.quote}</q>
                </li>
              ))}
            </ul>
            {explain.actions.length > 0 && (
              <>
                <h4>{t('aiSteps')}</h4>
                <ol className="steps-sm">
                  {explain.actions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ol>
              </>
            )}
            <p className="fine">
              {t('aiGrounded')} {explain.dropped > 0 && t('aiDropped', { n: explain.dropped })} · {explain.model}
            </p>
          </div>
        )}
      </div>

      {visibleDates.length > 0 && (
        <div className="card">
          <h3 className="card-title">
            <Icon name="history" size={18} /> {t('keyDates')}
          </h3>
          <ul className="date-list">
            {visibleDates.map((d) => {
              const n = daysUntil(d.iso);
              const actionable = ACTIONABLE.includes(d.kind);
              const u = actionable && n >= 0 ? urgency(n) : 'none';
              return (
                <li key={`${d.iso}-${d.span.start}`} className={`date-item u-${u}`}>
                  <div className="cal-chip" aria-hidden="true">
                    <b>{formatDate(d.iso, lang).split(' ')[0]}</b>
                    <span>{formatDate(d.iso, lang).split(' ')[1]}</span>
                  </div>
                  <div className="grow">
                    <div className="date-kind">
                      {pick(DATE_LABEL[d.kind], lang)}
                      {actionable && <span className={`badge ${n < 0 ? '' : u === 'urgent' ? 'danger' : u === 'soon' ? 'warn' : 'info'}`}>{relDays(d.iso, lang)}</span>}
                      {d.inferredYear && <span className="faint small"> ({t('inferred')})</span>}
                    </div>
                    <div className="date-ctx" dir="auto">
                      {formatDate(d.iso, lang)}
                      {d.time ? ` · ${d.time}` : ''} — {d.context}
                    </div>
                    {actionable && n >= 0 && (
                      <div className="row wrap gap-sm">
                        <button className="link-btn" onClick={() => void calOne(d)}>
                          <Icon name="download" size={15} /> {t('addCal')}
                        </button>
                        <button className="link-btn muted-link" onClick={() => onSave({ ...doc, dismissed: [...doc.dismissed, `${d.iso}|${d.span.start}`] })}>
                          <Icon name="x" size={15} /> {t('dismiss')}
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {doc.facts.amounts.length > 0 && (
        <div className="card">
          <h3 className="card-title">
            <Icon name="banknote" size={18} /> {t('money')}
          </h3>
          <ul className="money-list">
            {doc.facts.amounts.slice(0, 10).map((a, i) => (
              <li key={i}>
                <span className="money-v">{a.raw.includes('-') || a.raw.includes('–') ? a.raw : formatMoney(a.value, lang)}</span>
                <span className="grow">
                  <b>{pick(AMOUNT_LABEL[a.kind], lang)}</b>
                  <span className="muted small" dir="auto">
                    {' '}
                    — {a.context}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <h3 className="card-title">
          <Icon name="checkCircle" size={18} /> {t('checklist')}
          {doc.checklist.length > 0 && <span className="badge ok">{t('ready', { d: done, t: doc.checklist.length })}</span>}
        </h3>
        {doc.checklist.length > 0 ? (
          <>
            <div className="progress">
              <i style={{ width: `${(done / doc.checklist.length) * 100}%` }} />
            </div>
            <ul className="check-list">
              {doc.checklist.map((c) => (
                <li key={c.id}>
                  <label className={c.done ? 'done' : ''}>
                    <input type="checkbox" checked={c.done} onChange={() => toggle(c.id)} />
                    <span dir="auto">{c.text}</span>
                  </label>
                  <button
                    className="icon-btn plain sm"
                    aria-label={t('delete')}
                    onClick={() => onSave({ ...doc, checklist: doc.checklist.filter((x) => x.id !== c.id) })}
                  >
                    <Icon name="x" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted small">{t('checklistEmpty')}</p>
        )}
        <form
          className="row add-item"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newItem.trim()) return;
            onSave({ ...doc, checklist: [...doc.checklist, { id: `u${Date.now()}`, text: newItem.trim(), done: false }] });
            setNewItem('');
          }}
        >
          <input className="input" value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder={t('addItem')} />
          <button className="btn btn-secondary btn-sm" type="submit" disabled={!newItem.trim()}>
            <Icon name="check" size={16} />
          </button>
        </form>
      </div>

      {(doc.facts.contacts.length > 0 || doc.facts.refs.length > 0) && (
        <div className="card">
          <h3 className="card-title">
            <Icon name="phone" size={18} /> {t('contacts')}
          </h3>
          <ul className="contact-list">
            {doc.facts.contacts.map((c) => (
              <li key={c.value}>
                <Icon name={c.kind === 'phone' ? 'phone' : c.kind === 'email' ? 'mail' : 'link'} size={16} />
                <a
                  href={c.kind === 'phone' ? `tel:${c.value.replace(/[^\d+]/g, '')}` : c.kind === 'email' ? `mailto:${c.value}` : c.value.startsWith('http') ? c.value : `https://${c.value}`}
                  target={c.kind === 'web' ? '_blank' : undefined}
                  rel="noopener noreferrer"
                >
                  {c.value}
                </a>
              </li>
            ))}
            {doc.facts.refs.map((r) => (
              <li key={r.value}>
                <Icon name="badge" size={16} />
                <span className="muted">{r.label}:</span> <code>{r.value}</code>
                <button
                  className="link-btn"
                  onClick={async () => {
                    await writeClipboard(r.value);
                    toast(t('copied'));
                  }}
                >
                  <Icon name="copy" size={14} /> {t('copy')}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {glossary.length > 0 && (
        <div className="card">
          <h3 className="card-title">
            <Icon name="book" size={18} /> {t('hardWords')}
          </h3>
          <div className="chips">
            {glossary.map((g) => (
              <button key={g.index} className={`chip${term === g.index ? ' on' : ''}${GLOSSARY[g.index].watch ? ' watch' : ''}`} onClick={() => setTerm(term === g.index ? null : g.index)}>
                {GLOSSARY[g.index].watch && <Icon name="alert" size={13} />}
                {text.slice(g.spans[0].start, g.spans[0].end)}
              </button>
            ))}
          </div>
          {term !== null && <p className="term-meaning rise">{pick(GLOSSARY[term].meaning, lang)}</p>}
        </div>
      )}

      <div className="card">
        <button className="card-title as-btn" onClick={() => setShowText(!showText)} aria-expanded={showText}>
          <Icon name="message" size={18} /> {t('fullText')}
          <Icon name="chevronDown" size={18} className={`push-right${showText ? ' flip' : ''}`} />
        </button>
        {showText &&
          (editing ? (
            <>
              <p className="muted small">{t('editHint')}</p>
              <textarea className="textarea tall" value={draft} onChange={(e) => setDraft(e.target.value)} dir="auto" />
              <div className="row">
                <button className="btn btn-ghost" onClick={() => setEditing(false)}>
                  {t('cancel')}
                </button>
                <button
                  className="btn btn-primary grow"
                  onClick={() => {
                    onSave(refreshDoc(doc, [draft]));
                    setEditing(false);
                  }}
                >
                  {t('save')}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="doc-text" dir="auto">
                <Highlighted text={text} marks={marks} />
              </div>
              <div className="row wrap">
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
                  <Icon name="clipboard" size={16} /> {t('editText')}
                </button>
                {original && (
                  <a className="btn btn-ghost btn-sm" href={original} target="_blank" rel="noopener noreferrer">
                    <Icon name="external" size={16} /> {t('openOriginal')}
                  </a>
                )}
              </div>
            </>
          ))}
      </div>

      <div className="row wrap doc-actions">
        <button className="btn btn-secondary" onClick={() => onAsk('')}>
          <Icon name="message" size={18} /> {t('askAbout')}
        </button>
        <button className="btn btn-ghost" onClick={shareSum}>
          <Icon name="share" size={18} /> {t('shareSummary')}
        </button>
        <button
          className="btn btn-ghost danger-text"
          onClick={() => {
            if (window.confirm(t('confirmDelete'))) onDelete();
          }}
        >
          <Icon name="trash" size={18} /> {t('delete')}
        </button>
      </div>
    </Sheet>
  );
}
