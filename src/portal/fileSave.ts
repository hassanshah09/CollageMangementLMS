import { hasNativeSaveBridge, isAndroidApp, saveBase64ToAndroidNative } from './android';

function inferMime(fileName: string, rawMime?: string): string {
  const clean = (rawMime || '').split(';')[0].trim();
  if (clean && clean !== 'application/octet-stream') return clean;
  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return clean || 'application/octet-stream';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsDataURL(blob);
  });
}

function isMobileOrWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod|Mobile|;\s*wv\)|MarkItAndroid/i.test(ua);
}

function triggerAnchorDownload(href: string, fileName: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    try {
      document.body.removeChild(a);
    } catch {
      // ignore
    }
  }, 500);
}

/**
 * Bulletproof cross-platform file saver for PNG, PDF, and document downloads.
 * 1. In MarkIt Android APK (new & old): saves silently straight to Gallery / Downloads via native bridge.
 * 2. On mobile browsers, PWAs, or old APKs without bridge: creates an ephemeral HTTPS attachment ticket
 *    (/api/export/download/:token) so the OS DownloadManager saves the real file automatically without
 *    Chromium's 2MB data: URL drop bug.
 * 3. On desktop (and as offline fallback): triggers a standard Blob URL download with a long revoke delay.
 */
export async function saveBlobToDevice(
  blob: Blob,
  rawFileName: string,
  rawMime?: string
): Promise<'native' | 'server' | 'blob'> {
  const fileName = (rawFileName || 'MarkIt.png').replace(/[\\/:*?"<>|]/g, '_');
  const mime = inferMime(fileName, rawMime || blob.type);

  // 1. Native Android WebView bridge (silent direct save to Pictures/MarkIt or Download/MarkIt)
  if (hasNativeSaveBridge()) {
    try {
      const b64 = await blobToBase64(blob);
      if (saveBase64ToAndroidNative(b64, fileName, mime)) {
        return 'native';
      }
    } catch {
      // fall through to HTTPS attachment download
    }
  }

  // 2. Mobile browsers / PWAs / older Android WebView APKs:
  // Use a real HTTPS Content-Disposition: attachment endpoint so Android always saves it to Downloads.
  if ((isMobileOrWebView() || isAndroidApp()) && blob.size > 0 && blob.size <= 10 * 1024 * 1024) {
    try {
      const apiBase = (() => {
        try {
          const saved = window.localStorage.getItem('markit_api_base_url') || '';
          return saved.replace(/\/+$/, '') || window.location.origin;
        } catch {
          return window.location.origin;
        }
      })();
      const b64 = await blobToBase64(blob);
      const resp = await fetch(`${apiBase}/api/export/ticket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName, mime, base64: b64 }),
      });
      if (resp.ok) {
        const json = (await resp.json().catch(() => null)) as { url?: string } | null;
        if (json?.url) {
          const fullUrl = new URL(json.url, `${apiBase}/`).toString();
          if (isAndroidApp()) {
            // In older APKs without AndroidSaveBridge, a target="_blank" link fires onCreateWindow ->
            // external browser -> automatic Content-Disposition: attachment download to Downloads folder.
            const a = document.createElement('a');
            a.href = fullUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            a.download = fileName;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            window.setTimeout(() => {
              try {
                document.body.removeChild(a);
              } catch {
                // ignore
              }
            }, 500);
          } else {
            triggerAnchorDownload(fullUrl, fileName);
          }
          return 'server';
        }
      }
    } catch {
      // offline or unreachable — fall back to Blob URL below
    }
  }

  // 3. Desktop & offline fallback: Blob URL with generous revocation timeout
  const blobUrl = URL.createObjectURL(blob);
  triggerAnchorDownload(blobUrl, fileName);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  return 'blob';
}

export async function saveCanvasAsPngToDevice(
  canvas: HTMLCanvasElement,
  fileName: string
): Promise<'native' | 'server' | 'blob'> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Could not encode PNG'));
      }, 'image/png');
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Could not encode PNG'));
    }
  });
  return saveBlobToDevice(blob, fileName, 'image/png');
}
