import type { PhotoOriginalMeta } from '../types/markit';
export async function compressPhotoSilently(
  file: File,
  maxRawBytes = 100 * 1024 * 1024,
  targetChars = 140_000,
  dimensions?: number,
): Promise<{ dataUrl: string; photoOriginalMeta: PhotoOriginalMeta }> {
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    throw new Error('PDF uploads are disabled. Please attach a photo (JPG, PNG, or WebP).');
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid photo (JPG, PNG, or WebP).');
  }
  if (file.size > maxRawBytes) throw Error('Choose a photo up to 100 MB.');
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
    const width = img.naturalWidth,
      height = img.naturalHeight;
    const photoOriginalMeta: PhotoOriginalMeta = {
      fileName: file.name || 'photo.jpg',
      width,
      height,
      sizeBytes: file.size,
      mimeType: file.type === 'image/png' ? 'image/png' : 'image/jpeg',
    };
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw Error('Image compression unavailable on this device.');
    let maxSide = dimensions || (targetChars > 200000 ? 2600 : 1440);
    for (let pass = 0; pass < 6; pass++) {
      const scale = Math.min(1, maxSide / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (dimensions && file.type === 'image/png') {
        const png = canvas.toDataURL('image/png');
        if (png.length <= targetChars) return { dataUrl: png, photoOriginalMeta };
      }
      for (const quality of [0.94, 0.86, 0.76, 0.66]) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.startsWith('data:image/jpeg;') && dataUrl.length <= targetChars)
          return { dataUrl, photoOriginalMeta };
      }
      maxSide = Math.round(maxSide * 0.8);
    }
    throw Error('Unable to fit the image. Try cropping the page.');
  } finally {
    URL.revokeObjectURL(url);
    img.removeAttribute('src');
  }
}
