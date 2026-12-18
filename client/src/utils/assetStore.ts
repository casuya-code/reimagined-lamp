const DB_NAME = '3d-studio-assets';
const DB_VERSION = 1;
const STORE = 'assets';
const DRAFT_STORE = 'drafts';

type AssetRecord = { id: string; name: string; mime: string; createdAt: number; blob: Blob };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(DRAFT_STORE)) db.createObjectStore(DRAFT_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

async function withStore<T>(storeName: string, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let req: IDBRequest<T> | void;
    try { req = fn(store); } catch (e) { db.close(); reject(e); return; }
    tx.oncomplete = () => { db.close(); resolve((req as IDBRequest<T> | undefined)?.result as T); };
    tx.onerror = () => { const err = tx.error || req && (req as IDBRequest<T>).error; db.close(); reject(err || new Error('IndexedDB transaction failed')); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('IndexedDB transaction aborted')); };
  });
}

export function isAssetRef(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('asset:');
}

export function makeAssetRef(id: string) { return `asset:${id}`; }
export function parseAssetRef(ref: string) { return ref.slice('asset:'.length); }

export async function putAssetBlob(name: string, blob: Blob): Promise<string> {
  const id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const rec: AssetRecord = { id, name, mime: blob.type || 'application/octet-stream', createdAt: Date.now(), blob };
  await withStore(STORE, 'readwrite', (s) => s.put(rec));
  return makeAssetRef(id);
}

export async function putAssetFile(file: File): Promise<string> {
  return putAssetBlob(file.name || 'asset', file);
}

export async function getAssetBlob(ref: string): Promise<Blob | null> {
  if (!isAssetRef(ref)) return null;
  const id = parseAssetRef(ref);
  const rec = await withStore<AssetRecord | undefined>(STORE, 'readonly', (s) => s.get(id));
  return rec?.blob || null;
}

const urlCache = new Map<string, string>();
export async function resolveAssetUrl(value: string | undefined | null): Promise<string | undefined> {
  if (!value) return undefined;
  if (!isAssetRef(value)) return value;
  const cached = urlCache.get(value);
  if (cached) return cached;
  const blob = await getAssetBlob(value);
  if (!blob) return undefined;
  const url = URL.createObjectURL(blob);
  urlCache.set(value, url);
  return url;
}

export async function resolveAssetMap(values: Record<string, string | undefined>): Promise<Record<string, string | undefined>> {
  const entries = await Promise.all(Object.entries(values).map(async ([k, v]) => [k, await resolveAssetUrl(v)] as const));
  return Object.fromEntries(entries);
}

export async function assetRefToDataUrl(ref: string): Promise<string | null> {
  const blob = await getAssetBlob(ref);
  if (!blob) return null;
  return await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Failed to read asset blob'));
    r.readAsDataURL(blob);
  });
}

export async function saveDraftRecord<T>(id: string, value: T): Promise<void> {
  await withStore(DRAFT_STORE, 'readwrite', (s) => s.put({ id, value, savedAt: Date.now() }));
}
export async function loadDraftRecord<T>(id: string): Promise<T | null> {
  const rec = await withStore<{ id: string; value: T } | undefined>(DRAFT_STORE, 'readonly', (s) => s.get(id));
  return rec?.value ?? null;
}
export async function deleteDraftRecord(id: string): Promise<void> {
  await withStore(DRAFT_STORE, 'readwrite', (s) => s.delete(id));
}
export async function inlineAssetValue(value: unknown): Promise<unknown> {
  if (typeof value === 'string' && value.startsWith('asset:')) {
    return (await assetRefToDataUrl(value)) || value;
  }
  if (Array.isArray(value)) return Promise.all(value.map((v) => inlineAssetValue(v)));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = await inlineAssetValue(v);
    return out;
  }
  return value;
}
