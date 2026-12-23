import type { PhotoOriginalMeta, SubmissionFileMeta } from '../types/markit';

const MAXIMUM_STORED_BYTES = 2 * 1024 * 1024;
const MAXIMUM_INPUT_BYTES = 32 * 1024 * 1024;

export const ACCEPTED_SUBMISSION_ACCEPT =
  '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.zip,.txt,.mp3';

export function documentType(name: string): string {
  if (/\.mp3$/i.test(name)) return 'audio/mpeg';
  if (/\.pdf$/i.test(name)) return 'application/pdf';
  if (/\.docx$/i.test(name))
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (/\.doc$/i.test(name)) return 'application/msword';
  if (/\.zip$/i.test(name)) return 'application/zip';
  if (/\.jpe?g$/i.test(name)) return 'image/jpeg';
  if (/\.png$/i.test(name)) return 'image/png';
  if (/\.webp$/i.test(name)) return 'image/webp';
  if (/\.txt$/i.test(name)) return 'text/plain';
  return 'application/octet-stream';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function computeSha256Hex(buffer: ArrayBuffer | Uint8Array): Promise<string> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

async function createImageThumbnail(file: File, maxDim = 420): Promise<string | undefined> {
  if (!file.type.startsWith('image/')) return undefined;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(undefined);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/webp', 0.68));
      } catch {
        resolve(undefined);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(undefined);
    };
    img.src = url;
  });
}

export async function pack(file: File): Promise<Blob> {
  if (file.size > MAXIMUM_INPUT_BYTES) throw Error('Maximum input size is 32 MB.');
  const raw = new Uint8Array(await file.arrayBuffer());
  const { gzip } = await import('fflate');
  const compressed = await new Promise<Uint8Array>((resolve, reject) =>
    gzip(raw, { level: 9 }, (err, data) => (err ? reject(err) : resolve(data))),
  );
  return compressed.length < file.size
    ? new Blob([new Uint8Array(compressed)], { type: 'application/gzip' })
    : file;
}

export async function prepareLosslessSubmission(
  file: File,
  photo: (
    f: File,
    max: number,
    target: number,
  ) => Promise<{ dataUrl: string; photoOriginalMeta: PhotoOriginalMeta }>,
  ownerId = '',
  assignmentId = '',
): Promise<{
  dataUrl: string;
  text: string;
  photoOriginalMeta: PhotoOriginalMeta;
  fileMeta: SubmissionFileMeta;
}> {
  if (file.size > MAXIMUM_INPUT_BYTES) {
    throw Error('Maximum upload size is 32 MB per file.');
  }
  const type = file.type && file.type !== 'application/octet-stream' ? file.type : documentType(file.name);
  if (type === 'application/octet-stream') {
    throw Error('Supported formats: PDF, DOC, DOCX, JPG, JPEG, PNG, WEBP, ZIP, TXT, MP3.');
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const sha256 = await computeSha256Hex(rawBytes);

  // Images: attempt lossless retention first if within 2 MB, otherwise safely compress preview
  if (type.startsWith('image/')) {
    const previewDataUrl = await createImageThumbnail(file);
    if (rawBytes.length <= MAXIMUM_STORED_BYTES) {
      const { gzip } = await import('fflate');
      const gz = await new Promise<Uint8Array>((resolve, reject) =>
        gzip(rawBytes, { level: 9 }, (err, data) => (err ? reject(err) : resolve(data))),
      );
      const useGzip = gz.length < rawBytes.length;
      const storedBytes = useGzip ? gz : rawBytes;
      const storedMime = useGzip ? 'application/gzip' : type;
      const dataUrl = bytesToDataUrl(storedBytes, storedMime);
      const ratio = Number((storedBytes.length / Math.max(1, rawBytes.length)).toFixed(3));
      return {
        dataUrl,
        text: '',
        photoOriginalMeta: {
          fileName: file.name,
          width: 0,
          height: 0,
          sizeBytes: rawBytes.length,
          mimeType: type,
        },
        fileMeta: {
          fileId: `F-${Date.now().toString(36).toUpperCase()}-${sha256.slice(0, 6).toUpperCase()}`,
          originalName: file.name,
          mimeType: type,
          originalSizeBytes: rawBytes.length,
          compressedSizeBytes: storedBytes.length,
          compressionRatio: ratio,
          sha256,
          isLosslessCompressed: true,
          ownerId,
          assignmentId,
          uploadedAt: new Date().toISOString(),
          downloadCount: 0,
          previewDataUrl,
        },
      };
    }
    // Over 2 MB: fall back to clearly-marked optimized copy via photo compressor
    const result = await photo(file, 100 * 1024 * 1024, 900000);
    if (result.dataUrl.length > 2796200) throw Error('Unable to reduce photo to 2 MB.');
    const approxBytes = Math.floor((result.dataUrl.split(',')[1] || '').length * 0.75);
    return {
      ...result,
      text: '',
      fileMeta: {
        fileId: `F-${Date.now().toString(36).toUpperCase()}-${sha256.slice(0, 6).toUpperCase()}`,
        originalName: file.name,
        mimeType: 'image/jpeg',
        originalSizeBytes: rawBytes.length,
        compressedSizeBytes: approxBytes,
        compressionRatio: Number((approxBytes / Math.max(1, rawBytes.length)).toFixed(3)),
        sha256,
        isLosslessCompressed: false,
        ownerId,
        assignmentId,
        uploadedAt: new Date().toISOString(),
        downloadCount: 0,
        previewDataUrl,
      },
    };
  }

  // Non-image documents/audio/zip: always preserve exact original bytes losslessly via gzip when smaller
  const { gzip } = await import('fflate');
  const gz = await new Promise<Uint8Array>((resolve, reject) =>
    gzip(rawBytes, { level: 9 }, (err, data) => (err ? reject(err) : resolve(data))),
  );
  const useGzip = gz.length < rawBytes.length;
  let storedBytes = useGzip ? gz : rawBytes;
  let storedMime = useGzip ? 'application/gzip' : type;
  let storedName = file.name;
  let isLossless = true;

  if (type === 'audio/mpeg' && storedBytes.length > MAXIMUM_STORED_BYTES) {
    if (
      !confirm(
        'This MP3 exceeds 2 MB after lossless compression. Upload a smaller, lower-quality speech copy? Only the smaller copy will be downloadable. Cancel to keep your original file.',
      )
    ) {
      throw Error('Audio upload cancelled.');
    }
    const compact = await (await import('./audio')).compactAudio(file);
    storedBytes = new Uint8Array(await compact.arrayBuffer());
    storedMime = 'audio/mpeg';
    storedName = file.name.replace(/\.mp3$/i, '-compact.mp3');
    isLossless = false;
  }

  if (storedBytes.length > MAXIMUM_STORED_BYTES) {
    throw Error('Still larger than 2 MB after lossless compression. Split the document or share a Drive link.');
  }

  const dataUrl = bytesToDataUrl(storedBytes, storedMime);
  let text = '';
  try {
    if (type !== 'audio/mpeg' && type !== 'application/zip' && type !== 'application/msword') {
      text = (await (await import('./cv')).extract(file)).trim().slice(0, 20000);
    }
  } catch {
    // Non-fatal text preview extraction
  }

  return {
    dataUrl,
    text,
    photoOriginalMeta: {
      fileName: storedName,
      width: 0,
      height: 0,
      sizeBytes: isLossless ? rawBytes.length : storedBytes.length,
      mimeType: type,
    },
    fileMeta: {
      fileId: `F-${Date.now().toString(36).toUpperCase()}-${sha256.slice(0, 6).toUpperCase()}`,
      originalName: storedName,
      mimeType: type,
      originalSizeBytes: rawBytes.length,
      compressedSizeBytes: storedBytes.length,
      compressionRatio: Number((storedBytes.length / Math.max(1, rawBytes.length)).toFixed(3)),
      sha256,
      isLosslessCompressed: isLossless,
      ownerId,
      assignmentId,
      uploadedAt: new Date().toISOString(),
      downloadCount: 0,
    },
  };
}

// Backward-compatible wrapper used by existing course & assignment upload flows
export async function prepare(
  file: File,
  photo: (
    f: File,
    max: number,
    target: number,
  ) => Promise<{ dataUrl: string; photoOriginalMeta: PhotoOriginalMeta }>,
) {
  return prepareLosslessSubmission(file, photo);
}

export async function unpack(blob: Blob, name: string): Promise<Blob> {
  if (!blob.type.startsWith('application/gzip')) return blob;
  const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let size = 0;
  const chunks: BlobPart[] = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAXIMUM_INPUT_BYTES) {
      await reader.cancel();
      throw Error('Document exceeds safe size.');
    }
    chunks.push(new Uint8Array(value));
  }
  return new Blob(chunks, { type: documentType(name) });
}

export async function unpackDataUrlToOriginal(
  dataUrl: string,
  fileName: string,
  expectedSha256?: string,
): Promise<{ blob: Blob; verified: boolean | null; sha256: string }> {
  const res = await fetch(dataUrl);
  const rawBlob = await res.blob();
  const unpacked = await unpack(rawBlob, fileName);
  const sha256 = await computeSha256Hex(await unpacked.arrayBuffer());
  const verified = expectedSha256 ? sha256.toLowerCase() === expectedSha256.toLowerCase() : null;
  return { blob: unpacked, verified, sha256 };
}
