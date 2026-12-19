import 'fake-indexeddb/auto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { containsExifSignature, jpegHasMetadata } from './jpeg';
import { jpegWithMetadata } from './jpeg.test';
import { firstFreeSlot, PHOTO_DB, PhotoStore, SLOT_COUNT } from './photoStore';

describe('なかま写真スロット: IndexedDB only', () => {
  it('stores up to 6 photos without metadata, lists, deletes one and erases all', async () => {
    const store = new PhotoStore(indexedDB);
    await store.clear();
    expect(SLOT_COUNT).toBe(6);
    await store.put(2, jpegWithMetadata(), 1);
    await store.put(0, jpegWithMetadata(), 2);
    const list = await store.list();
    expect(list.map((r) => r.slot)).toEqual([0, 2]);
    for (const r of list) {
      const bytes = new Uint8Array(r.data);
      expect(r.type).toBe('image/jpeg');
      expect(jpegHasMetadata(bytes)).toBe(false);
      expect(containsExifSignature(bytes)).toBe(false);
      expect(String.fromCharCode(...bytes)).not.toContain('GPS');
    }
    expect(firstFreeSlot(list)).toBe(1);
    await store.remove(0);
    expect((await store.list()).map((r) => r.slot)).toEqual([2]);
    await store.clear();
    expect(await store.list()).toEqual([]);
    await expect(store.put(6, jpegWithMetadata())).rejects.toThrow();
    await expect(store.put(-1, jpegWithMetadata())).rejects.toThrow();
  });
  it('uses its own database name', () => {
    expect(PHOTO_DB).toBe('iokun-photo-slots');
    expect(firstFreeSlot([0, 1, 2, 3, 4, 5].map((slot) => ({ slot })))).toBe(-1);
  });
  it('photo code has no network, sync, export or other storage path', () => {
    const dir = join(__dirname);
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts'))) {
      const src = readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      for (const bad of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'caches.', 'download', 'navigator.share'])
        expect(src.includes(bad), `${f} uses ${bad}`).toBe(false);
    }
  });
});
