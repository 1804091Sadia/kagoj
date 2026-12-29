import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DocRecord, Lang } from './engine/index.ts';
import { initialLang, makeT } from './i18n.ts';
import type { UIKey } from './i18n.ts';
import { load, save } from './lib/storage.ts';
import { dataUrlToBlob, exitApp, isNative, listenForShares, onBackButton, setSystemBars } from './lib/native.ts';
import { useDocs } from './lib/docs.ts';
import { importFile, importText } from './lib/importer.ts';
import type { Progress } from './lib/importer.ts';
import { scheduleReminders, upcomingDates } from './lib/calendar.ts';
import { Icon, Logo } from './components/Icon.tsx';
import type { IconName } from './components/Icon.tsx';
import { DocsView } from './components/DocsView.tsx';
import { AddSheet } from './components/AddSheet.tsx';
import { DocSheet } from './components/DocSheet.tsx';
import { DatesView } from './components/DatesView.tsx';
import { AskView } from './components/AskView.tsx';
import { MoreView } from './components/MoreView.tsx';
import { daysUntil } from './engine/index.ts';

export type Tab = 'docs' | 'dates' | 'ask' | 'more';
export type ThemePref = 'system' | 'light' | 'dark';

const TABS: { id: Tab; icon: IconName; label: UIKey }[] = [
  { id: 'docs', icon: 'book', label: 'navDocs' },
  { id: 'dates', icon: 'history', label: 'navDates' },
  { id: 'ask', icon: 'message', label: 'navAsk' },
  { id: 'more', icon: 'monitor', label: 'navMore' },
];

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [theme, setTheme] = useState<ThemePref>(() => load<ThemePref>('kagoj.theme', 'system'));
  const [tab, setTab] = useState<Tab>('docs');
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [askSeed, setAskSeed] = useState<{ q: string; docId?: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [reminders, setReminders] = useState<boolean>(() => load('kagoj.reminders', false));
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const { docs, loaded, put, remove, clear, restore } = useDocs();
  const t = useMemo(() => makeT(lang), [lang]);

  useEffect(() => {
    save('kagoj.lang', lang);
    document.documentElement.lang = lang;
    document.title = lang === 'bn' ? 'কাগজ · আপনার কাগজপত্র, সহজ ভাষায়' : 'Kagoj · Your documents, made simple';
  }, [lang]);

  useEffect(() => {
    save('kagoj.theme', theme);
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    const apply = () => setSystemBars(theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches));
    apply();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [theme]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  // Keep Android reminders in sync with the library.
  useEffect(() => {
    if (!isNative || !reminders || !loaded) return;
    void scheduleReminders(upcomingDates(docs, 0), lang);
  }, [docs, reminders, loaded, lang]);

  const addDoc = useCallback(
    async (doc: DocRecord, file?: Blob) => {
      await put(doc, file);
      setAdding(false);
      setOpenId(doc.id);
      setTab('docs');
      showToast(t('added', { t: doc.title }));
    },
    [put, showToast, t],
  );

  const handleFile = useCallback(
    async (file: Blob, name: string, mime: string) => {
      setProgress({ stage: 'analyzing' });
      try {
        const doc = await importFile(file, name, mime, setProgress);
        await addDoc(doc, file.size < 8 * 1024 * 1024 ? file : undefined);
      } catch (e) {
        showToast(String((e as Error)?.message) === 'too-big' ? t('tooBig') : t('importFail'));
      } finally {
        setProgress(null);
      }
    },
    [addDoc, showToast, t],
  );

  const live = useRef({ openId, adding, tab, handleFile, addDoc, showToast, t });
  live.current = { openId, adding, tab, handleFile, addDoc, showToast, t };

  // Shares from other Android apps, PWA share target and deep links.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const shared = [p.get('title'), p.get('text'), p.get('url')].filter((x): x is string => Boolean(x?.trim())).join('\n').trim();
    const tabParam = p.get('tab') as Tab | null;
    const askParam = p.get('ask');
    if (shared) void live.current.addDoc(importText(shared));
    else if (askParam) {
      setAskSeed({ q: askParam });
      setTab('ask');
    } else if (tabParam && TABS.some((x) => x.id === tabParam)) setTab(tabParam);
    if (shared || tabParam || askParam) window.history.replaceState(null, '', window.location.pathname);

    return listenForShares(async (d) => {
      const s = live.current;
      if (d.kind === 'text' && d.text) {
        await s.addDoc(importText(d.text));
        s.showToast(s.t('sharedIn'));
      } else if (d.dataUrl) {
        const blob = await dataUrlToBlob(d.dataUrl);
        await s.handleFile(blob, d.name ?? 'shared', d.mime ?? blob.type);
      }
    });
  }, []);

  useEffect(() => {
    let off = () => {};
    void onBackButton(() => {
      const s = live.current;
      if (s.openId) setOpenId(null);
      else if (s.adding) setAdding(false);
      else if (s.tab !== 'docs') setTab('docs');
      else void exitApp();
    }).then((f) => (off = f));
    return () => off();
  }, []);

  const openDoc = docs.find((d) => d.id === openId) ?? null;
  const dueSoon = useMemo(() => upcomingDates(docs, 0).filter((u) => daysUntil(u.date.iso) <= 7).length, [docs]);

  const progressText = progress
    ? progress.stage === 'pdf'
      ? t('readingPdf', { d: progress.done, t: progress.total })
      : progress.stage === 'ocr-loading'
        ? t('ocrLoading')
        : progress.stage === 'ocr-page'
          ? t('ocrPage', { d: progress.done, t: progress.total })
          : progress.stage === 'ocr-image'
            ? t('ocrImage')
            : t('analyzing')
    : '';
  const pct = progress
    ? progress.stage === 'pdf' || progress.stage === 'ocr-page'
      ? (progress.done / progress.total) * 100
      : progress.stage === 'ocr-image'
        ? progress.progress * 100
        : 90
    : 0;

  const goTab = (id: Tab) => {
    setTab(id);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" onClick={() => goTab('docs')} aria-label={t('appName')}>
            <Logo size={32} />
            <span className="brand-text">
              <strong>{lang === 'bn' ? 'কাগজ' : 'Kagoj'}</strong>
              <small>{t('tagline')}</small>
            </span>
          </button>
          <nav className="tabs-desktop" aria-label="Main">
            {TABS.map((x) => (
              <button key={x.id} className={`tab-pill${tab === x.id ? ' active' : ''}`} onClick={() => goTab(x.id)}>
                <Icon name={x.icon} size={18} />
                {t(x.label)}
              </button>
            ))}
          </nav>
          <div className="top-actions">
            <div className="seg" role="group" aria-label={t('language')}>
              <button className={lang === 'bn' ? 'on' : ''} onClick={() => setLang('bn')} lang="bn">
                বাং
              </button>
              <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} lang="en">
                EN
              </button>
            </div>
          </div>
        </div>
      </header>

      {!online && (
        <div className="offline-bar" role="status">
          <Icon name="wifiOff" size={16} /> {t('offline')}
        </div>
      )}

      <main className="main">
        {tab === 'docs' && <DocsView t={t} lang={lang} docs={docs} loaded={loaded} onOpen={setOpenId} onAdd={() => setAdding(true)} onSample={(d) => void addDoc(d)} />}
        {tab === 'dates' && (
          <DatesView
            t={t}
            lang={lang}
            docs={docs}
            onOpen={setOpenId}
            reminders={reminders}
            setReminders={(v) => {
              setReminders(v);
              save('kagoj.reminders', v);
            }}
            toast={showToast}
          />
        )}
        {tab === 'ask' && <AskView t={t} lang={lang} docs={docs} seed={askSeed} onOpen={setOpenId} onAdd={() => setAdding(true)} />}
        {tab === 'more' && (
          <MoreView t={t} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} docs={docs} onClear={clear} onRestore={restore} toast={showToast} />
        )}
      </main>

      {tab === 'docs' && docs.length > 0 && (
        <button className="fab" onClick={() => setAdding(true)}>
          <Icon name="download" size={20} />
          {t('add')}
        </button>
      )}

      <nav className="bottom-nav" aria-label="Main">
        {TABS.map((x) => (
          <button key={x.id} className={tab === x.id ? 'active' : ''} onClick={() => goTab(x.id)}>
            <span className="nav-ico">
              <Icon name={x.icon} size={22} />
              {x.id === 'dates' && dueSoon > 0 && <span className="dot">{dueSoon}</span>}
            </span>
            <span>{t(x.label)}</span>
          </button>
        ))}
      </nav>

      {adding && <AddSheet t={t} lang={lang} onClose={() => setAdding(false)} onFile={handleFile} onText={(text, title) => void addDoc(importText(text, title))} onSample={(d) => void addDoc(d)} />}

      {openDoc && (
        <DocSheet
          key={openDoc.id}
          t={t}
          lang={lang}
          doc={openDoc}
          onClose={() => setOpenId(null)}
          onSave={(d) => void put(d)}
          onDelete={async () => {
            await remove(openDoc.id);
            setOpenId(null);
            showToast(t('deleted'));
          }}
          onAsk={(q) => {
            setAskSeed({ q, docId: openDoc.id });
            setOpenId(null);
            setTab('ask');
          }}
          toast={showToast}
        />
      )}

      {progress && (
        <div className="busy-overlay" role="status" aria-live="polite">
          <div className="busy-card">
            <div className="spinner" />
            <p>{progressText}</p>
            <div className="progress">
              <i style={{ width: `${Math.max(6, Math.min(100, pct))}%` }} />
            </div>
          </div>
        </div>
      )}

      <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
