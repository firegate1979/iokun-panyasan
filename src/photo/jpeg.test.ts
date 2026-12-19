import { describe, expect, it } from 'vitest';
import { centerSquare, containsExifSignature, jpegHasMetadata, stripJpegMetadata } from './jpeg';

const seg = (marker: number, payload: number[]) => [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 255, ...payload];
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** A small synthetic JPEG with EXIF (incl. GPS), XMP, ICC and a comment. */
export function jpegWithMetadata() {
  const exif = [...ascii('Exif'), 0, 0, ...ascii('MM'), 0, 42, 0, 0, 0, 8, ...ascii('GPSLatitude 35.0;GPSLongitude 139.0;Make Phone')];
  const scan = [0x12, 0x34, 0xff, 0x00, 0x56, 0x78, 0x9a];
  return new Uint8Array([
    0xff, 0xd8,
    ...seg(0xe0, [...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    ...seg(0xe1, exif),
    ...seg(0xe1, ascii('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>location</x:xmpmeta>')),
    ...seg(0xe2, ascii('ICC_PROFILE\0profile')),
    ...seg(0xfe, ascii('taken at home')),
    ...seg(0xdb, [0, ...Array(64).fill(1)]),
    ...seg(0xc0, [8, 0, 1, 0, 1, 1, 1, 0x11, 0]),
    ...seg(0xda, [1, 1, 0, 0, 0x3f, 0]),
    ...scan,
    0xff, 0xd9,
  ]);
}

const text = (b: Uint8Array) => String.fromCharCode(...b);

describe('JPEG metadata strip (EXIF/GPS removal)', () => {
  it('removes EXIF, GPS, XMP, ICC and comments, keeps the image data', () => {
    const src = jpegWithMetadata();
    expect(jpegHasMetadata(src)).toBe(true);
    expect(containsExifSignature(src)).toBe(true);
    const out = stripJpegMetadata(src);
    expect(jpegHasMetadata(out)).toBe(false);
    expect(containsExifSignature(out)).toBe(false);
    for (const word of ['Exif', 'GPS', 'xmpmeta', 'ICC_PROFILE', 'taken at home', 'Phone']) expect(text(out)).not.toContain(word);
    expect(text(out)).toContain('JFIF');
    // scan data and EOI untouched
    expect([...out.slice(-9)]).toEqual([...src.slice(-9)]);
    expect(out[0]).toBe(0xff);
    expect(out[1]).toBe(0xd8);
  });
  it('is idempotent and rejects non-JPEG input', () => {
    const once = stripJpegMetadata(jpegWithMetadata());
    expect(stripJpegMetadata(once)).toEqual(once);
    expect(() => stripJpegMetadata(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toThrow();
    expect(() => stripJpegMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00]))).toThrow();
  });
  it('crops the largest centred square', () => {
    expect(centerSquare(4000, 3000)).toEqual({ sx: 500, sy: 0, size: 3000 });
    expect(centerSquare(1080, 1920)).toEqual({ sx: 0, sy: 420, size: 1080 });
    expect(centerSquare(512, 512)).toEqual({ sx: 0, sy: 0, size: 512 });
  });
});
