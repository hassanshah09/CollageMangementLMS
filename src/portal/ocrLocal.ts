// Zero-API client-side image preprocessor and multi-engine OCR extractor
// Uses native browser TextDetector first, then lazy Tesseract.js OCR fallback (with safe timeout)
// so marks sheets & student assignment photos read automatically without requiring cloud API keys.

interface DetectedTextBlock {
  rawValue?: string;
  boundingBox?: { x: number; y: number; width: number; height: number };
}

interface TextDetectorInstance {
  detect(image: ImageBitmapSource): Promise<DetectedTextBlock[]>;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode uploaded image'));
    img.src = src;
  });
}

function enhanceImageCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const maxWidth = 1800;
  const scale =
    img.naturalWidth > 0 && img.naturalWidth < 1100
      ? Math.min(2, 1400 / img.naturalWidth)
      : img.naturalWidth > maxWidth
      ? maxWidth / img.naturalWidth
      : 1;
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.filter = 'grayscale(100%) contrast(155%) brightness(106%)';
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = 'none';
  return canvas;
}

function groupBlocksIntoLines(blocks: DetectedTextBlock[]): string {
  const valid = blocks
    .filter((b) => typeof b.rawValue === 'string' && b.rawValue.trim().length > 0 && b.boundingBox)
    .map((b) => ({
      text: b.rawValue!.trim(),
      x: b.boundingBox!.x,
      y: b.boundingBox!.y,
      h: Math.max(8, b.boundingBox!.height),
    }));

  if (valid.length === 0) return '';

  valid.sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: Array<typeof valid> = [];

  for (const item of valid) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow) {
      rows.push([item]);
      continue;
    }
    const rowAvgY = lastRow.reduce((sum, r) => sum + r.y, 0) / lastRow.length;
    const rowAvgH = lastRow.reduce((sum, r) => sum + r.h, 0) / lastRow.length;
    if (Math.abs(item.y - rowAvgY) <= Math.max(14, rowAvgH * 0.65)) {
      lastRow.push(item);
    } else {
      rows.push([item]);
    }
  }

  return rows
    .map((row) =>
      row
        .sort((a, b) => a.x - b.x)
        .map((cell) => cell.text)
        .join('  ')
    )
    .filter((line) => line.trim().length > 0)
    .join('\n');
}

async function runTesseractBrowserOcr(canvas: HTMLCanvasElement): Promise<string> {
  try {
    const modUrl = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js';
    const timeoutPromise = new Promise<string>((resolve) => setTimeout(() => resolve(''), 16000));
    const ocrPromise = (async () => {
      const mod = (await import(/* @vite-ignore */ modUrl)) as {
        createWorker?: (lang: string) => Promise<{
          recognize: (img: string | HTMLCanvasElement) => Promise<{ data?: { text?: string } }>;
          terminate: () => Promise<void>;
        }>;
      };
      if (!mod?.createWorker) return '';
      const worker = await mod.createWorker('eng');
      try {
        const res = await worker.recognize(canvas);
        return (res?.data?.text || '').trim();
      } finally {
        await worker.terminate().catch(() => {});
      }
    })();
    return await Promise.race([ocrPromise, timeoutPromise]);
  } catch {
    return '';
  }
}

export async function extractLocalTextFromImageDataUrl(dataUrl: string): Promise<string> {
  if (!dataUrl || typeof window === 'undefined') return '';

  try {
    const img = await loadImageElement(dataUrl);
    const enhanced = enhanceImageCanvas(img);

    const DetectorCtor = (window as unknown as { TextDetector?: new () => TextDetectorInstance }).TextDetector;
    if (DetectorCtor) {
      try {
        const detector = new DetectorCtor();
        let blocks = await detector.detect(enhanced);
        if (!blocks || blocks.length === 0) {
          blocks = await detector.detect(img);
        }
        const nativeText = groupBlocksIntoLines(blocks || []);
        if (nativeText.trim()) return nativeText;
      } catch {
        // Proceed to universal browser Tesseract OCR
      }
    }

    return await runTesseractBrowserOcr(enhanced);
  } catch {
    return '';
  }
}
