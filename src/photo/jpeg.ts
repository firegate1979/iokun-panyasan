// JPEG metadata removal. The canvas re-encode already drops EXIF; this pass is
// a second, verifiable guarantee: APP1-APP15 (EXIF, GPS, XMP, ICC, maker notes)
// and COM segments are cut before anything is written to IndexedDB.

const SOI = 0xd8;
const SOS = 0xda;
const EOI = 0xd9;

function isStandalone(marker: number) {
  return marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
}

function isMetadata(marker: number) {
  return (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
}

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === SOI;
}

type Segment = { marker: number; start: number; end: number };

function headerSegments(bytes: Uint8Array): { segments: Segment[]; scanStart: number } {
  if (!isJpeg(bytes)) throw new Error('not a jpeg');
  const segments: Segment[] = [];
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) throw new Error('corrupt jpeg header');
    while (bytes[i] === 0xff) i++; // fill bytes
    const marker = bytes[i];
    const start = i - 1;
    i++;
    if (marker === EOI) return { segments, scanStart: start };
    if (isStandalone(marker)) {
      segments.push({ marker, start, end: i });
      continue;
    }
    if (i + 1 >= bytes.length) throw new Error('truncated jpeg');
    const len = (bytes[i] << 8) | bytes[i + 1];
    if (len < 2) throw new Error('corrupt jpeg segment');
    const end = i + len;
    if (end > bytes.length) throw new Error('truncated jpeg segment');
    if (marker === SOS) return { segments, scanStart: start };
    segments.push({ marker, start, end });
    i = end;
  }
  throw new Error('jpeg without image data');
}

/** Returns a copy of the JPEG without EXIF/GPS/XMP/ICC/comment segments. */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  const { segments, scanStart } = headerSegments(bytes);
  const keep = segments.filter((s) => !isMetadata(s.marker));
  const size = 2 + keep.reduce((n, s) => n + (s.end - s.start), 0) + (bytes.length - scanStart);
  const out = new Uint8Array(size);
  out[0] = 0xff;
  out[1] = SOI;
  let o = 2;
  for (const s of keep) {
    out.set(bytes.subarray(s.start, s.end), o);
    o += s.end - s.start;
  }
  out.set(bytes.subarray(scanStart), o);
  return out;
}

/** True when any EXIF/GPS/XMP/ICC/comment segment is present. */
export function jpegHasMetadata(bytes: Uint8Array): boolean {
  return headerSegments(bytes).segments.some((s) => isMetadata(s.marker));
}

/** Searches the header for an "Exif" or GPS identifier (used by tests). */
export function containsExifSignature(bytes: Uint8Array): boolean {
  const { segments } = headerSegments(bytes);
  return segments.some((s) => {
    if (s.marker !== 0xe1) return false;
    const id = String.fromCharCode(...bytes.subarray(s.start + 4, s.start + 10));
    return id.startsWith('Exif') || id.startsWith('http');
  });
}

/** Largest centred square inside a w x h image. */
export function centerSquare(w: number, h: number) {
  const size = Math.min(w, h);
  return { sx: Math.floor((w - size) / 2), sy: Math.floor((h - size) / 2), size };
}
