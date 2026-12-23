import type { CompressedFilePayload } from '../types/markit';

const MAX_ORIGINAL_BYTES = 5 * 1024 * 1024; // 5 MB raw input cap
const MAX_COMPRESSED_BYTES = 240 * 1024; // ~240 KB stored payload cap

export function formatByteSize(bytes: number): string {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(',') ? b64.split(',')[1] || '' : b64;
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function compressImageElement(
  file: File,
  maxDim: number,
  targetBytes: number
): Promise<{ dataUrl: string; mime: string; byteLength: number }> {
  const bitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image file.'));
    };
    img.src = url;
  });

  let width = bitmap.naturalWidth || bitmap.width || 800;
  let height = bitmap.naturalHeight || bitmap.height || 800;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image compressor unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);

  const mime = 'image/jpeg';
  let quality = 0.82;
  let dataUrl = canvas.toDataURL(mime, quality);
  let byteLength = Math.floor(((dataUrl.split(',')[1] || '').length * 3) / 4);

  while (byteLength > targetBytes && quality > 0.36) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL(mime, quality);
    byteLength = Math.floor(((dataUrl.split(',')[1] || '').length * 3) / 4);
  }

  // If still slightly large, resize down once more
  if (byteLength > targetBytes && Math.max(width, height) > 560) {
    const canvas2 = document.createElement('canvas');
    canvas2.width = Math.round(width * 0.72);
    canvas2.height = Math.round(height * 0.72);
    const ctx2 = canvas2.getContext('2d');
    if (ctx2) {
      ctx2.fillStyle = '#ffffff';
      ctx2.fillRect(0, 0, canvas2.width, canvas2.height);
      ctx2.drawImage(canvas, 0, 0, canvas2.width, canvas2.height);
      dataUrl = canvas2.toDataURL(mime, 0.7);
      byteLength = Math.floor(((dataUrl.split(',')[1] || '').length * 3) / 4);
    }
  }

  return { dataUrl, mime, byteLength };
}

async function gzipCompressBytes(raw: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    const copy = new Uint8Array(raw.byteLength);
    copy.set(raw);
    void writer.write(copy);
    void writer.close();
    const ab = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(ab);
  } catch {
    return null;
  }
}

async function gzipDecompressBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot decompress this file.');
  }
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  void writer.write(copy);
  void writer.close();
  const ab = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Automatically compresses photos (smart canvas JPEG) and documents (lossless gzip)
 * so uploads stay tiny in the database while restoring cleanly to original format on view/download.
 */
export async function compressFileForForm(
  file: File,
  kind: 'photo' | 'file'
): Promise<CompressedFilePayload> {
  if (file.size > MAX_ORIGINAL_BYTES) {
    throw new Error(`File too large (${formatByteSize(file.size)}). Max allowed is 5 MB.`);
  }
  const isImage = file.type.startsWith('image/');
  if (isImage) {
    const maxDim = kind === 'photo' ? 760 : 1280;
    const targetBytes = kind === 'photo' ? 65 * 1024 : 95 * 1024;
    const compressed = await compressImageElement(file, maxDim, targetBytes);
    const outName = file.name.replace(/\.(png|webp|heic|heif|bmp)$/i, '.jpg') || 'photo.jpg';
    return {
      name: outName,
      mime: compressed.mime,
      encoding: 'image',
      data: compressed.dataUrl,
      originalSize: file.size,
      compressedSize: compressed.byteLength,
    };
  }

  const rawBuf = new Uint8Array(await file.arrayBuffer());
  const gz = await gzipCompressBytes(rawBuf);
  if (gz && gz.byteLength < rawBuf.byteLength && gz.byteLength <= MAX_COMPRESSED_BYTES) {
    return {
      name: file.name,
      mime: file.type || 'application/octet-stream',
      encoding: 'gzip',
      data: bytesToBase64(gz),
      originalSize: rawBuf.byteLength,
      compressedSize: gz.byteLength,
    };
  }
  if (rawBuf.byteLength > MAX_COMPRESSED_BYTES) {
    throw new Error(
      `Compressed file is still ${formatByteSize(gz ? gz.byteLength : rawBuf.byteLength)}. Please upload a smaller PDF/photo (under 240 KB after compression).`
    );
  }
  return {
    name: file.name,
    mime: file.type || 'application/octet-stream',
    encoding: 'none',
    data: bytesToBase64(rawBuf),
    originalSize: rawBuf.byteLength,
    compressedSize: rawBuf.byteLength,
  };
}

/**
 * Restores a stored CompressedFilePayload back into its exact original Blob/format.
 */
export async function decompressFileToBlob(payload: CompressedFilePayload): Promise<Blob> {
  if (payload.encoding === 'image' && payload.data.startsWith('data:')) {
    const bytes = base64ToBytes(payload.data);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return new Blob([copy], { type: payload.mime || 'image/jpeg' });
  }
  const rawBytes = base64ToBytes(payload.data);
  if (payload.encoding === 'gzip') {
    const restored = await gzipDecompressBytes(rawBytes);
    const copy = new Uint8Array(restored.byteLength);
    copy.set(restored);
    return new Blob([copy], { type: payload.mime || 'application/octet-stream' });
  }
  const copy = new Uint8Array(rawBytes.byteLength);
  copy.set(rawBytes);
  return new Blob([copy], { type: payload.mime || 'application/octet-stream' });
}

export async function downloadCompressedFileOriginal(payload: CompressedFilePayload): Promise<void> {
  const blob = await decompressFileToBlob(payload);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = payload.name || 'document';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
