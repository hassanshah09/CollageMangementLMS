import type { PhotoOriginalMeta } from '../types/markit';
const maximum = 2 * 1024 * 1024;
export function documentType(name: string) {
  if (/\.mp3$/i.test(name)) return 'audio/mpeg';
  if (/\.pdf$/i.test(name)) return 'application/pdf';
  if (/\.docx$/i.test(name)) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (/\.txt$/i.test(name)) return 'text/plain';
  return 'application/octet-stream';
}

export async function pack(file: File) {
  if (file.size > (32 * maximum) / 2) throw Error('Maximum input size is 32 MB.');
  const raw = new Uint8Array(await file.arrayBuffer());
  const { gzip } = await import('fflate');
  const compressed = await new Promise<Uint8Array>((resolve, reject) =>
    gzip(raw, { level: 9 }, (err, data) => (err ? reject(err) : resolve(data))),
  );
  return compressed.length < file.size
    ? new Blob([new Uint8Array(compressed)], { type: 'application/gzip' })
    : file;
}

export async function prepare(
  file: File,
  photo: (
    f: File,
    max: number,
    target: number,
  ) => Promise<{ dataUrl: string; photoOriginalMeta: PhotoOriginalMeta }>,
) {
  if (file.type.startsWith('image/')) {
    const result = await photo(file, 100 * 1024 * 1024, 750000);
    if (result.dataUrl.length > 2796200) throw Error('Unable to reduce photo to 2 MB.');
    return { ...result, text: '' };
  }
  const type = documentType(file.name);
  if (type === 'application/octet-stream') throw Error('Use a photo, MP3, PDF, DOCX or TXT file.');
  let packed: Blob = await pack(file);
  let name = file.name;
  if (type === 'audio/mpeg' && packed.size > maximum) {
    if (
      !confirm(
        'This MP3 exceeds 2 MB after lossless compression. Upload a smaller, lower-quality speech copy? Only the copy will be available to download. Cancel to keep the original and use a link.',
      )
    )
      throw Error('Audio upload cancelled.');
    packed = await (await import('./audio')).compactAudio(file);
    name = file.name.replace(/\.mp3$/i, '-compact.mp3');
  }
  if (packed.size > maximum)
    throw Error('Still larger than 2 MB after compression. Split the document or share a Drive link.');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(packed === file ? new Blob([file], { type }) : packed);
  });
  let text = '';
  try {
    if (type !== 'audio/mpeg') text = (await (await import('./cv')).extract(file)).trim().slice(0, 20000);
  } catch {}
  return {
    dataUrl,
    text,
    photoOriginalMeta: {
      fileName: name,
      width: 0,
      height: 0,
      sizeBytes: name === file.name ? file.size : packed.size,
      mimeType: type,
    },
  };
}

export async function unpack(blob: Blob, name: string) {
  if (!blob.type.startsWith('application/gzip')) return blob;
  const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let size = 0;
  const chunks: BlobPart[] = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32 * 1024 * 1024) {
      await reader.cancel();
      throw Error('Document exceeds safe size.');
    }
    chunks.push(new Uint8Array(value));
  }
  return new Blob(chunks, { type: documentType(name) });
}
