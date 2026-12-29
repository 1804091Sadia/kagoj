// Document library stored in IndexedDB on the device.

import { useCallback, useEffect, useState } from 'react';
import type { DocRecord } from '../engine/index.ts';
import { KV } from './idb.ts';

const STORES = ['docs', 'files'];
const docsStore = new KV<DocRecord>('kagoj', 'docs', STORES);
const filesStore = new KV<Blob>('kagoj', 'files', STORES);

export function useDocs() {
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void docsStore.all().then((all) => {
      setDocs(all.sort((a, b) => b.addedAt - a.addedAt));
      setLoaded(true);
    });
  }, []);

  const put = useCallback(async (doc: DocRecord, file?: Blob) => {
    await docsStore.set(doc.id, doc);
    if (file) await filesStore.set(doc.id, file).catch(() => {});
    setDocs((d) => [doc, ...d.filter((x) => x.id !== doc.id)].sort((a, b) => b.addedAt - a.addedAt));
  }, []);

  const remove = useCallback(async (id: string) => {
    await docsStore.del(id);
    await filesStore.del(id).catch(() => {});
    setDocs((d) => d.filter((x) => x.id !== id));
  }, []);

  const clear = useCallback(async () => {
    await docsStore.clear();
    await filesStore.clear().catch(() => {});
    setDocs([]);
  }, []);

  const restore = useCallback(async (items: DocRecord[]) => {
    for (const d of items) await docsStore.set(d.id, d);
    const all = await docsStore.all();
    setDocs(all.sort((a, b) => b.addedAt - a.addedAt));
  }, []);

  return { docs, loaded, put, remove, clear, restore };
}

export async function getOriginal(id: string): Promise<Blob | undefined> {
  return filesStore.get(id);
}

export function isDocRecord(x: unknown): x is DocRecord {
  const d = x as DocRecord;
  return Boolean(d && typeof d.id === 'string' && Array.isArray(d.pages) && d.facts && Array.isArray(d.facts.dates));
}
