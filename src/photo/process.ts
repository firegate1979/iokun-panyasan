// Device-only photo import: square crop -> 512px -> JPEG re-encode -> metadata
// strip. Nothing here touches the network; the result goes only to IndexedDB.
import { centerSquare, isJpeg, stripJpegMetadata } from './jpeg';

export const PHOTO_SIZE = 512;
export const MAX_INPUT_BYTES = 40 * 1024 * 1024;

async function decode(file: Blob): Promise<{ source: CanvasImageSource; w: number; h: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall back to <img> (older Safari) */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, w: img.naturalWidth, h: img.naturalHeight, close: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', 0.86));
}

export async function processPhoto(file: Blob): Promise<Uint8Array> {
  if (file.size > MAX_INPUT_BYTES) throw new Error('too large');
  if (file.type && !file.type.startsWith('image/')) throw new Error('not an image');
  const img = await decode(file);
  try {
    const { sx, sy, size } = centerSquare(img.w, img.h);
    if (!size) throw new Error('empty image');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.fillStyle = '#fff6e6';
    ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.source, sx, sy, size, size, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    const bytes = new Uint8Array(await (await toJpeg(canvas)).arrayBuffer());
    if (!isJpeg(bytes)) throw new Error('encode failed');
    return stripJpegMetadata(bytes);
  } finally {
    img.close();
  }
}
