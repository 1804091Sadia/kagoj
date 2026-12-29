import { useEffect, useMemo, useState } from 'react';
import type { DocRecord, Lang } from '../engine/index.ts';
import { AMOUNT_LABEL, DATE_LABEL, SearchIndex, answer, formatDate, formatMoney, relDays, tokenize } from '../engine/index.ts';
import type { T } from '../i18n.ts';
import { pick } from '../i18n.ts';
import { aiMode, runAi } from '../lib/ai.ts';
import type { AskResult } from '../lib/ai.ts';
import { Icon } from './Icon.tsx';

interface Props {
  t: T;
  lang: Lang;
  docs: DocRecord[];
  seed: { q: string; docId?: string } | null;
  onOpen: (id: string) => void;
  onAdd: () => void;
}

const SUGGEST: Record<Lang, string[]> = {
  bn: ['আবেদনের শেষ তারিখ কবে?', 'কী কী কাগজ লাগবে?', 'ফি কত টাকা?', 'পরীক্ষা কবে?', 'বিল কত টাকা?'],
  en: ['When is the last date to apply?', 'What documents do I need?', 'How much is the fee?', 'When is the exam?', 'How much is my bill?'],
};

function Snippet({ text, terms }: { text: string; terms: string[] }) {
  const set = new Set(terms);
  const parts = text.split(/([\p{L}\p{M}\p{N}]+)/u);
  return (
    <>
      {parts.map((p, i) => {
        const tok = tokenize(p)[0];
        return tok && set.has(tok) ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>;
      })}
    </>
  );
}

export function AskView({ t, lang, docs, seed, onOpen, onAdd }: Props) {
  const [only, setOnly] = useState<string | undefined>(seed?.docId);
  const [q, setQ] = useState(seed?.q ?? '');
  const [asked, setAsked] = useState('');
  const [ai, setAi] = useState<'off' | 'on' | 'loading'>('off');
  const [aiRes, setAiRes] = useState<AskResult | null>(null);
  const pool = useMemo(() => (only ? docs.filter((d) => d.id === only) : docs), [docs, only]);
  const index = useMemo(() => new SearchIndex(pool), [pool]);
  const res = useMemo(() => (asked ? answer(asked, pool, index) : null), [asked, pool, index]);

  useEffect(() => {
    void aiMode().then((m) => setAi(m === 'off' ? 'off' : 'on'));
  }, []);

  // A question passed in (deep link or "Ask about this") is answered right away.
  useEffect(() => {
    if (seed?.q && docs.length && !asked) setAsked(seed.q.trim());
  }, [seed, docs.length, asked]);

  const ask = (text: string) => {
    setQ(text);
    setAsked(text.trim());
    setAiRes(null);
  };

  if (!docs.length) {
    return (
      <div className="stack">
        <section className="section-head">
          <h1>{t('askTitle')}</h1>
          <p className="muted">{t('askSub')}</p>
        </section>
        <div className="empty">
          <Icon name="message" size={42} />
          <p>{t('askNoDocs')}</p>
          <button className="btn btn-primary" onClick={onAdd}>
            <Icon name="download" size={18} /> {t('addDoc')}
          </button>
        </div>
      </div>
    );
  }

  const onlyDoc = only ? docs.find((d) => d.id === only) : undefined;
  const runAiAsk = async () => {
    if (!res) return;
    setAi('loading');
    try {
      const passages = res.hits.slice(0, 5).map((h, i) => ({ id: `p${i + 1}`, text: h.chunk.text.slice(0, 1800) }));
      setAiRes(await runAi('ask', lang, passages, asked));
    } catch {
      setAiRes({ task: 'ask', found: false, answer: '', citations: [], dropped: 0, model: '' });
    } finally {
      setAi('on');
    }
  };

  return (
    <div className="stack">
      <section className="section-head">
        <h1>{t('askTitle')}</h1>
        <p className="muted">{t('askSub')}</p>
      </section>
      {onlyDoc && (
        <div className="chips">
          <button className="chip on" onClick={() => setOnly(undefined)}>
            {onlyDoc.title.slice(0, 40)} <Icon name="x" size={14} />
          </button>
        </div>
      )}
      <form
        className="ask-box"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('askPh')} aria-label={t('askTitle')} dir="auto" />
        <button className="btn btn-primary" type="submit" disabled={!q.trim()}>
          {t('askBtn')}
        </button>
      </form>
      <div className="chips">
        {SUGGEST[lang].map((s) => (
          <button key={s} className="chip" onClick={() => ask(s)}>
            {s}
          </button>
        ))}
      </div>

      {res && (
        <section className="stack rise" aria-live="polite">
          {!res.hits.length ? (
            <p className="muted">{t('askNone')}</p>
          ) : (
            <div className="card answer-card">
              <h3 className="card-title">
                <Icon name="checkCircle" size={18} /> {t('answer')}
              </h3>
              {res.date && (
                <p className="big-answer">
                  {formatDate(res.date.iso, lang)}
                  {res.date.time ? `, ${res.date.time}` : ''} <span className="badge info">{relDays(res.date.iso, lang)}</span>
                  <small className="muted"> · {pick(DATE_LABEL[res.date.kind], lang)}</small>
                </p>
              )}
              {res.amount && (
                <p className="big-answer">
                  {res.amount.raw.includes('-') ? res.amount.raw : formatMoney(res.amount.value, lang)} <small className="muted">· {pick(AMOUNT_LABEL[res.amount.kind], lang)}</small>
                </p>
              )}
              {res.list && (
                <ul className="check-list plain">
                  {res.list.map((x) => (
                    <li key={x}>
                      <Icon name="check" size={14} /> <span dir="auto">{x}</span>
                    </li>
                  ))}
                </ul>
              )}
              {res.contacts && (
                <ul className="contact-list">
                  {res.contacts.map((c) => (
                    <li key={c}>
                      <Icon name="phone" size={15} /> {c}
                    </li>
                  ))}
                </ul>
              )}
              {res.sentence && (
                <blockquote className="evidence" dir="auto">
                  <Snippet text={res.sentence.text} terms={res.hits[0].terms} />
                </blockquote>
              )}
              {res.doc && (
                <button className="link-btn" onClick={() => onOpen(res.doc!.id)}>
                  <Icon name="book" size={15} /> {t('fromDoc')}: {res.doc.title} <Icon name="chevronRight" size={14} />
                </button>
              )}
              {ai !== 'off' && !aiRes && (
                <button className="btn btn-secondary btn-sm" onClick={runAiAsk} disabled={ai === 'loading'}>
                  {ai === 'loading' ? <span className="spinner sm" /> : <Icon name="sparkles" size={16} />}
                  {ai === 'loading' ? t('aiWorking') : t('askAi')}
                </button>
              )}
              {aiRes && (
                <div className="ai-box rise">
                  {aiRes.found ? (
                    <>
                      <p>{aiRes.answer}</p>
                      {aiRes.citations.map((c, i) => (
                        <q key={i} dir="auto">
                          {c.quote}
                        </q>
                      ))}
                      <p className="fine">
                        {t('aiGrounded')} {aiRes.dropped > 0 && t('aiDropped', { n: aiRes.dropped })} · {aiRes.model}
                      </p>
                    </>
                  ) : (
                    <p className="muted">{aiRes.model ? t('aiNotFound') : t('aiFail')}</p>
                  )}
                </div>
              )}
            </div>
          )}
          {res.hits.length > 1 && (
            <div>
              <h2 className="mini-head">{t('otherMatches')}</h2>
              <ul className="hit-list">
                {res.hits.slice(1, 6).map((h, i) => {
                  const doc = pool.find((d) => d.id === h.chunk.docId);
                  return (
                    <li key={i}>
                      <button className="hit" onClick={() => doc && onOpen(doc.id)}>
                        <span className="hit-doc">{doc?.title}</span>
                        <span className="hit-text" dir="auto">
                          <Snippet text={h.chunk.text.slice(0, 260)} terms={h.terms} />
                          {h.chunk.text.length > 260 ? '…' : ''}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
