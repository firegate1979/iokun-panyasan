// なかま写真スロット: 6 slots in a dedicated IndexedDB database on this device.
// Photos are never put in localStorage, never synced, never cached by the
// service worker, and there is no export. Delete one slot or erase them all.
import { stripJpegMetadata } from './jpeg';

export const PHOTO_DB = 'iokun-photo-slots';
export const SLOT_COUNT = 6;
const STORE = 'slots';

export type PhotoRecord = { slot: number; type: 'image/jpeg'; data: ArrayBuffer; addedAt: number };

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(PHOTO_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'slot' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(factory: IDBFactory, mode: IDBTransactionMode, body: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open(factory).then((db) => new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = body(tx.objectStore(STORE));
    let value: T | undefined;
    if (req) req.onsuccess = () => { value = req.result; };
    tx.oncomplete = () => { db.close(); resolve(value); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  }));
}

export class PhotoStore {
  constructor(private readonly factory: IDBFactory = globalThis.indexedDB) {}

  get available() {
    return !!this.factory;
  }

  async list(): Promise<PhotoRecord[]> {
    if (!this.factory) return [];
    const all = (await run<PhotoRecord[]>(this.factory, 'readonly', (s) => s.getAll() as IDBRequest<PhotoRecord[]>)) ?? [];
    return all.filter((r) => r.slot >= 0 && r.slot < SLOT_COUNT).sort((a, b) => a.slot - b.slot);
  }

  /** Stores already-processed JPEG bytes; metadata is stripped again on the way in. */
  async put(slot: number, jpeg: Uint8Array, now = Date.now()): Promise<void> {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) throw new Error('bad slot');
    const clean = stripJpegMetadata(jpeg);
    const data = clean.buffer.slice(clean.byteOffset, clean.byteOffset + clean.byteLength) as ArrayBuffer;
    const record: PhotoRecord = { slot, type: 'image/jpeg', data, addedAt: now };
    await run(this.factory, 'readwrite', (s) => { s.put(record); });
  }

  async remove(slot: number): Promise<void> {
    await run(this.factory, 'readwrite', (s) => { s.delete(slot); });
  }

  async clear(): Promise<void> {
    await run(this.factory, 'readwrite', (s) => { s.clear(); });
  }
}

/** First empty slot, or -1 when all six are used. */
export function firstFreeSlot(records: readonly Pick<PhotoRecord, 'slot'>[]): number {
  for (let i = 0; i < SLOT_COUNT; i++) if (!records.some((r) => r.slot === i)) return i;
  return -1;
}
