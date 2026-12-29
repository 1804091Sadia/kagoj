import { useRef, useState } from 'react';
import type { DocRecord, Lang } from '../engine/index.ts';
import type { T } from '../i18n.ts';
import { pick } from '../i18n.ts';
import { SAMPLE_DOCS } from '../data/samples.ts';
import { Icon } from './Icon.tsx';
import type { IconName } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
import { sampleDoc } from './DocsView.tsx';

interface Props {
  t: T;
  lang: Lang;
  onClose: () => void;
  onFile: (file: Blob, name: string, mime: string) => void;
  onText: (text: string, title: string) => void;
  onSample: (d: DocRecord) => void;
}

export function AddSheet({ t, lang, onClose, onFile, onText, onSample }: Props) {
  const pdfRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'menu' | 'text'>('menu');
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');

  const pick1 = (input: HTMLInputElement | null) => {
    const f = input?.files?.[0];
    if (input) input.value = '';
    if (f) onFile(f, f.name, f.type || (f.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : ''));
  };

  const Option = ({ icon, title: ttl, sub, onClick }: { icon: IconName; title: string; sub: string; onClick: () => void }) => (
    <button className="add-option" onClick={onClick}>
      <span className="add-ico">
        <Icon name={icon} size={24} />
      </span>
      <span className="add-text">
        <strong>{ttl}</strong>
        <small>{sub}</small>
      </span>
      <Icon name="chevronRight" size={18} />
    </button>
  );

  return (
    <Sheet title={t('addDoc')} onClose={onClose} closeLabel={t('close')}>
      {mode === 'menu' ? (
        <>
          <Option icon="book" title={t('addPdf')} sub={t('addPdfSub')} onClick={() => pdfRef.current?.click()} />
          <Option icon="image" title={t('addPhoto')} sub={t('addPhotoSub')} onClick={() => imgRef.current?.click()} />
          <Option icon="clipboard" title={t('addText')} sub={t('addTextSub')} onClick={() => setMode('text')} />
          <input ref={pdfRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => pick1(e.currentTarget)} />
          <input ref={imgRef} type="file" accept="image/*" hidden onChange={(e) => pick1(e.currentTarget)} />
          <p className="privacy-line">
            <Icon name="lock" size={14} /> {t('privacy')}
          </p>
          <h3 className="mini-head">{t('addSample')}</h3>
          <div className="sample-grid">
            {SAMPLE_DOCS.map((s) => (
              <button key={s.id} className="sample" onClick={() => onSample(sampleDoc(s.id))}>
                <Icon name="play" size={14} />
                {pick(s.title, lang)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('titlePh')} />
          <textarea className="textarea tall" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('pastePh')} dir="auto" autoFocus />
          <div className="row">
            <button className="btn btn-ghost" onClick={() => setMode('menu')}>
              {t('cancel')}
            </button>
            <button className="btn btn-primary grow" disabled={!text.trim()} onClick={() => onText(text, title)}>
              <Icon name="check" size={18} />
              {t('save')}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
