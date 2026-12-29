import { useEffect, useRef, useState } from 'react';
import type { DocRecord, Lang } from '../engine/index.ts';
import type { T } from '../i18n.ts';
import type { ThemePref } from '../App.tsx';
import { APK_URL, APP_VERSION, REPO_URL } from '../config.ts';
import { aiMode, getUserKey, setUserKey } from '../lib/ai.ts';
import type { AiMode } from '../lib/ai.ts';
import { isDocRecord } from '../lib/docs.ts';
import { isNative, saveFile } from '../lib/native.ts';
import { canInstall, isIos, isStandalone, onInstallChange, promptInstall } from '../lib/pwa.ts';
import { Icon } from './Icon.tsx';

interface Props {
  t: T;
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: ThemePref;
  setTheme: (t: ThemePref) => void;
  docs: DocRecord[];
  onClear: () => Promise<void>;
  onRestore: (d: DocRecord[]) => Promise<void>;
  toast: (m: string) => void;
}

export function MoreView({ t, lang, setLang, theme, setTheme, docs, onClear, onRestore, toast }: Props) {
  const [mode, setMode] = useState<AiMode>('off');
  const [key, setKey] = useState(getUserKey());
  const [installable, setInstallable] = useState(canInstall());
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => void aiMode().then(setMode), [key]);
  useEffect(() => onInstallChange(() => setInstallable(canInstall())), []);

  const exportAll = () => {
    const blob = JSON.stringify({ app: 'kagoj', version: 1, exportedAt: new Date().toISOString(), docs }, null, 0);
    void saveFile(`kagoj-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json', blob);
  };

  const importAll = async (f: File) => {
    try {
      const data = JSON.parse(await f.text()) as { app?: string; docs?: unknown[] };
      const items = (data.docs ?? []).filter(isDocRecord);
      if (data.app !== 'kagoj' || !items.length) throw new Error('bad');
      await onRestore(items);
      toast(t('restored', { n: items.length }));
    } catch {
      toast(t('badBackup'));
    }
  };

  return (
    <div className="stack">
      <section className="section-head">
        <h1>{t('moreTitle')}</h1>
      </section>

      <div className="card">
        <h3 className="card-title">
          <Icon name="monitor" size={18} /> {t('settings')}
        </h3>
        <div className="setting">
          <span>{t('language')}</span>
          <div className="seg">
            <button className={lang === 'bn' ? 'on' : ''} onClick={() => setLang('bn')}>
              বাংলা
            </button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>
              English
            </button>
          </div>
        </div>
        <div className="setting">
          <span>{t('theme')}</span>
          <div className="seg">
            {(['system', 'light', 'dark'] as ThemePref[]).map((th) => (
              <button key={th} className={theme === th ? 'on' : ''} onClick={() => setTheme(th)}>
                {t(th === 'system' ? 'themeSystem' : th === 'light' ? 'themeLight' : 'themeDark')}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">
          <Icon name="sparkles" size={18} /> {t('aiTitle')}
        </h3>
        <p className="small">
          <span className={`badge ${mode === 'off' ? '' : 'ok'}`}>{mode === 'off' ? 'OFF' : 'ON'}</span> {mode === 'off' ? t('aiOff') : mode === 'server' ? t('aiServer') : t('aiByok')}
        </p>
        <p className="muted small">{t('aiKeyHelp')}</p>
        <div className="row wrap">
          <input className="input grow" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={t('aiKeyPh')} autoComplete="off" />
          <button
            className="btn btn-secondary"
            onClick={() => {
              setUserKey(key);
              setKey(getUserKey());
            }}
          >
            {t('aiKeySave')}
          </button>
          {getUserKey() && (
            <button
              className="btn btn-ghost"
              onClick={() => {
                setUserKey('');
                setKey('');
              }}
            >
              {t('aiKeyRemove')}
            </button>
          )}
        </div>
        <a className="link-btn" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">
          <Icon name="external" size={14} /> {t('aiKeyGet')}
        </a>
      </div>

      <div className="card">
        <h3 className="card-title">
          <Icon name="download" size={18} /> {t('backup')}
        </h3>
        <p className="muted small">{t('backupSub')}</p>
        <div className="row wrap">
          <button className="btn btn-secondary" onClick={exportAll} disabled={!docs.length}>
            <Icon name="download" size={18} /> {t('exportBtn')}
          </button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            <Icon name="rotate" size={18} /> {t('importBtn')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importAll(f);
            }}
          />
        </div>
        {docs.length > 0 && (
          <button
            className="link-btn danger-text"
            onClick={() => {
              if (window.confirm(t('confirmClear'))) void onClear();
            }}
          >
            <Icon name="trash" size={15} /> {t('clearAll')}
          </button>
        )}
      </div>

      {!isNative && (
        <div className="card">
          <h3 className="card-title">
            <Icon name="smartphone" size={18} /> {t('getApp')}
          </h3>
          <p className="muted small">{t('getAppSub')}</p>
          <div className="stack-sm">
            <a className="btn btn-primary btn-block" href={APK_URL}>
              <Icon name="download" size={18} /> {t('androidApk')}
            </a>
            {installable && !isStandalone() && (
              <button className="btn btn-secondary btn-block" onClick={() => void promptInstall()}>
                <Icon name="download" size={18} /> {t('installPwa')}
              </button>
            )}
            {isIos() && !isStandalone() && <p className="muted small">{t('iosHint')}</p>}
          </div>
        </div>
      )}

      <div className="card card-soft">
        <h3 className="card-title">
          <Icon name="lock" size={18} /> {t('privacyTitle')}
        </h3>
        <p>{t('privacyBody')}</p>
      </div>

      <div className="card">
        <h3 className="card-title">
          <Icon name="info" size={18} /> {t('aboutTitle')}
        </h3>
        <p>{t('aboutBody')}</p>
        <a className="btn btn-ghost" href={REPO_URL} target="_blank" rel="noopener noreferrer">
          <Icon name="code" size={18} /> {t('source')} <Icon name="external" size={14} />
        </a>
        <p className="fine">v{APP_VERSION}</p>
      </div>
    </div>
  );
}
