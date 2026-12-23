import type { QueuedReaction } from './reactionSync';

// IndexedDB table for reactions that could not be sent (Bonus A1). One object store keyed by
// clientRequestId. If IndexedDB is unavailable (private mode in some browsers, tests), it falls back
// to memory for this tab, so posting still works; only the survive-a-reload part is lost.

const DB_NAME = 's3t-pulse';
const STORE = 'pending-reactions';
const VERSION = 1;

const memory = new Map<string, QueuedReaction>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function promisify<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  dbPromise ??= new Promise<IDBDatabase | null>((resolve) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'clientRequestId' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null); // fall back to memory
    req.onblocked = () => resolve(null);
  });
  return dbPromise;
}

// null means "no IndexedDB here": the caller uses the in-memory map instead.
async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<{ value: T } | null> {
  const db = await openDb();
  if (!db) return null;
  return { value: await promisify(run(db.transaction(STORE, mode).objectStore(STORE))) };
}

export async function listQueued(): Promise<QueuedReaction[]> {
  const rows = await withStore('readonly', (s) => s.getAll() as IDBRequest<QueuedReaction[]>);
  return rows ? rows.value : [...memory.values()];
}

export async function putQueued(item: QueuedReaction): Promise<void> {
  if (!(await withStore('readwrite', (s) => s.put(item)))) memory.set(item.clientRequestId, item);
}

export async function removeQueued(clientRequestId: string): Promise<void> {
  if (!(await withStore('readwrite', (s) => s.delete(clientRequestId)))) memory.delete(clientRequestId);
}
