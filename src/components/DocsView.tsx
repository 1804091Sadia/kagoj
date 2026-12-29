import { useMemo, useState } from 'react';
import type { DocKind, DocRecord, Lang } from '../engine/index.ts';
import { DATE_LABEL, KIND_LABEL, formatDate, makeDoc, relDays } from '../engine/index.ts';
import type { T } from '../i18n.ts';
import { pick } from '../i18n.ts';
import { SAMPLE_DOCS } from '../data/samples.ts';
import { Icon } from './Icon.tsx';
import { KIND_ICON, nextAction, urgency } from './kind.ts';

interface Props {
  t: T;
  lang: Lang;
  docs: DocRecord[];
  loaded: boolean;
  onOpen: (id: string) => void;
  onAdd: () => void;
  onSample: (d: DocRecord) => void;
}

export function sampleDoc(id: string): DocRecord {
  const s = SAMPLE_DOCS.find((x) => x.id === id) ?? SAMPLE_DOCS[0];
  return makeDoc([s.text], { source: 'pdf', fileName: s.fileName });
}

export function DocsView({ t, lang, docs, loaded, onOpen, onAdd, onSample }: Props) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<DocKind | 'all'>('all');
  const kinds = useMemo(() => [...new Set(docs.map((d) => d.facts.kind))], [docs]);
  const shown = docs.filter(
    (d) => (kind === 'all' || d.facts.kind === kind) && (!q.trim() || `${d.title} ${d.fileName ?? ''} ${d.pages.join(' ').slice(0, 4000)}`.toLowerCase().includes(q.trim().toLowerCase())),
  );

  if (loaded && docs.length === 0) {
    return (
      <div className="stack">
        <section className="hero-empty rise">
          <div className="hero-art" aria-hidden="true">
            <Icon name="book" size={40} />
          </div>
          <h1>{t('emptyTitle')}</h1>
          <p className="muted">{t('emptySub')}</p>
          <button className="btn btn-primary btn-lg btn-block" onClick={onAdd}>
            <Icon name="download" size={20} />
            {t('addDoc')}
          </button>
          <p className="privacy-line">
            <Icon name="lock" size={14} /> {t('privacy')}
          </p>
        </section>
        <section>
          <h2 className="mini-head">{t('addSample')}</h2>
          <div className="sample-grid">
            {SAMPLE_DOCS.map((s) => (
              <button key={s.id} className="sample" onClick={() => onSample(sampleDoc(s.id))}>
                <Icon name="play" size={14} />
                {pick(s.title, lang)}
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="stack">
      <section className="section-head">
        <h1>{t('navDocs')}</h1>
      </section>
      <div className="search-box">
        <Icon name="scan" size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchDocs')} aria-label={t('searchDocs')} />
      </div>
      {kinds.length > 1 && (
        <div className="chips scroll">
          <button className={`chip${kind === 'all' ? ' on' : ''}`} onClick={() => setKind('all')}>
            {t('kindAll')}
          </button>
          {kinds.map((k) => (
            <button key={k} className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>
              <Icon name={KIND_ICON[k]} size={14} />
              {pick(KIND_LABEL[k], lang)}
            </button>
          ))}
        </div>
      )}
      <ul className="doc-list">
        {shown.map((d) => {
          const next = nextAction(d);
          const u = urgency(next?.n);
          const done = d.checklist.filter((c) => c.done).length;
          return (
            <li key={d.id}>
              <button className={`doc-card u-${u}`} onClick={() => onOpen(d.id)}>
                <span className="doc-thumb" aria-hidden="true">
                  {d.thumb ? <img src={d.thumb} alt="" /> : <Icon name={KIND_ICON[d.facts.kind]} size={26} />}
                </span>
                <span className="doc-main">
                  <span className="doc-title" dir="auto">
                    {d.title}
                  </span>
                  <span className="doc-meta">
                    <Icon name={KIND_ICON[d.facts.kind]} size={13} />
                    {pick(KIND_LABEL[d.facts.kind], lang)}
                    {d.checklist.length > 0 && <span className="dotsep">· {t('ready', { d: done, t: d.checklist.length })}</span>}
                  </span>
                  {next ? (
                    <span className={`due due-${u}`}>
                      <Icon name="history" size={13} />
                      {pick(DATE_LABEL[next.d.kind], lang)}: {formatDate(next.d.iso, lang)} · <b>{relDays(next.d.iso, lang)}</b>
                    </span>
                  ) : (
                    <span className="due due-none">{t('noDates')}</span>
                  )}
                </span>
                <Icon name="chevronRight" size={18} className="chev-r" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
