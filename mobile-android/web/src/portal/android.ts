// MainActivity delivers this port to the top-level school origin on page load.
let port: MessagePort | undefined;
let callback: ((text: string) => void) | undefined;
let admobRewardCallback:
  | ((res: { supported: boolean; rewarded: boolean; error?: string }) => void)
  | undefined;
let admobRewardTimeout: number | undefined;
let pendingBind: { userId: string; deviceId: string; logoUrl?: string; baseUrl?: string } | null = null;

function post(data: object) {
  if (!port) return false;
  port.postMessage(JSON.stringify(data));
  return true;
}

export function isAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const win = window as any;
  return Boolean(port) || Boolean(win.__MARKIT_ANDROID__) || Boolean(win.AndroidBridge) || Boolean(win.markitAndroid) || /MarkItAndroid/i.test(ua);
}

export function isNativeAppWrapper(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const win = window as any;
  const isAndroid = Boolean(port) || Boolean(win.__MARKIT_ANDROID__) || Boolean(win.AndroidBridge) || Boolean(win.markitAndroid) || /MarkItAndroid/i.test(ua) || /;\s*wv\)/i.test(ua);
  const isDesktop = Boolean(win.markitDesktop) || /Electron\//i.test(ua) || /MarkItWindows/i.test(ua);
  return isAndroid || isDesktop;
}

export function bindAndroidAlerts(
  userId: string,
  deviceId: string,
  logoUrl = '',
  baseUrl = ''
): boolean {
  pendingBind = { userId, deviceId, logoUrl, baseUrl };
  return post({ type: 'bind', userId, deviceId, logo: logoUrl, baseUrl });
}

export function showAndroidAlert(
  tag: string,
  title: string,
  body: string,
  logoUrl = '',
  vibrate: number[] = [800, 250, 800, 250, 1000, 250, 800]
): boolean {
  return post({ type: 'alert', tag, title, body, logo: logoUrl, vibrate, priority: 'high' });
}

export function requestAndroidRewardedAd(
  appIdRaw: string,
  rewardedUnitIdsRaw: string,
  sessionId: string,
  onDone: (res: { supported: boolean; rewarded: boolean; error?: string }) => void,
  blockAdultAds = true
): boolean {
  const appIds = appIdRaw
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);
  const appId = appIds[0] || '';
  const unitIds = rewardedUnitIdsRaw
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
  const primaryUnitId = unitIds[0] || '';
  if (typeof window === 'undefined' || !primaryUnitId) return false;
  const win = window as any;
  const finish = (res: { supported: boolean; rewarded: boolean; error?: string }) => {
    if (admobRewardTimeout) {
      window.clearTimeout(admobRewardTimeout);
      admobRewardTimeout = undefined;
    }
    const cb = admobRewardCallback;
    admobRewardCallback = undefined;
    cb?.(res);
  };
  admobRewardCallback = onDone;

  // Bind global callback so either WebMessagePort or AndroidBridge JavascriptInterface can resolve it
  win.admobRewardResult = (
    raw: string | { supported?: boolean; rewarded?: boolean; loading?: boolean; error?: string }
  ) => {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (parsed?.loading) {
        if (admobRewardTimeout) window.clearTimeout(admobRewardTimeout);
        admobRewardTimeout = window.setTimeout(() => {
          finish({ supported: false, rewarded: false });
        }, 16000);
        return;
      }
      finish({
        supported: Boolean(parsed?.supported ?? parsed?.rewarded),
        rewarded: Boolean(parsed?.rewarded),
        error: typeof parsed?.error === 'string' ? parsed.error : undefined,
      });
    } catch {
      finish({ supported: false, rewarded: false });
    }
  };

  if (typeof win.AndroidBridge?.showRewardedAd === 'function') {
    try {
      win.AndroidBridge.showRewardedAd(appId, primaryUnitId, sessionId);
      return true;
    } catch {
      // fall through to MessagePort or fallback
    }
  }
  if (typeof win.markitAndroid?.showRewardedAd === 'function') {
    try {
      win.markitAndroid.showRewardedAd(appId, primaryUnitId, sessionId);
      return true;
    } catch {
      // fall through
    }
  }
  if (!port) {
    finish({ supported: false, rewarded: false });
    return false;
  }

  // Allow enough time for Android SDK to load or report unsupported immediately (~20ms when absent)
  admobRewardTimeout = window.setTimeout(() => {
    finish({ supported: false, rewarded: false });
  }, 6500);
  port.postMessage(
    JSON.stringify({
      type: 'admob_rewarded',
      appId,
      appIds,
      unitId: primaryUnitId,
      unitIds,
      blockAdultAds,
      maxAdContentRating: blockAdultAds ? 'G' : 'MA',
      sessionId,
    })
  );
  return true;
}

export function syncAndroidAdMobConfig(
  appIdRaw: string,
  bannerUnitId: string,
  enabled: boolean,
  blockAdultAds = true,
  appOpenUnitId = ''
): boolean {
  if (typeof window === 'undefined') return false;
  const appIds = appIdRaw
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);
  const appId = appIds[0] || '';
  const win = window as any;
  if (typeof win.AndroidBridge?.configureAdMob === 'function') {
    try {
      win.AndroidBridge.configureAdMob(appId, bannerUnitId, enabled);
    } catch {
      // ignore
    }
  }
  return post({
    type: 'admob_config',
    appId,
    appIds,
    bannerUnitId,
    appOpenUnitId,
    enabled,
    blockAdultAds,
    maxAdContentRating: blockAdultAds ? 'G' : 'MA',
  });
}

export function startAndroidVoice(lang: string, done: (text: string) => void) {
  if (!port) return false;
  callback = done;
  port.postMessage(JSON.stringify({ type: 'voice', lang }));
  return true;
}
export function cancelAndroidVoice() {
  callback = undefined;
}

window.addEventListener('message', (event) => {
  if (event.data !== 'campus-port' || event.source || !event.ports.length || port || window.top !== window)
    return;
  port = event.ports[0];
  Object.assign(window, {
    voiceResult: (text: string) => {
      const done = callback;
      callback = undefined;
      done?.(text);
    },
  });
  const send = (data: object) => port?.postMessage(JSON.stringify(data));
  // Flush any bind call that ran before the WebMessagePort handshake completed
  if (pendingBind) {
    send({
      type: 'bind',
      userId: pendingBind.userId,
      deviceId: pendingBind.deviceId,
      logo: pendingBind.logoUrl || '',
      baseUrl: pendingBind.baseUrl || '',
    });
  }
  window.print = () => send({ type: 'print' });
  document.addEventListener(
    'click',
    (event) => {
      const link = (event.target as Element)?.closest?.('a[download]');
      if (link instanceof HTMLAnchorElement && /^(blob:|data:)/.test(link.href)) {
        event.preventDefault();
        void save(link);
      }
    },
    true,
  );
  function inferMime(fileName: string, rawMime: string): string {
    if (rawMime && rawMime !== 'application/octet-stream') return rawMime;
    const lower = (fileName || '').toLowerCase();
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.pdf')) return 'application/pdf';
    return rawMime || 'application/octet-stream';
  }
  async function save(link: HTMLAnchorElement) {
    try {
      const fileName = link.download || 'MarkIt';
      let data = '';
      let mime = '';
      if (link.href.startsWith('data:')) {
        const commaIdx = link.href.indexOf(',');
        if (commaIdx === -1) throw Error('Invalid data URL');
        const header = link.href.slice(5, commaIdx);
        mime = header.split(';')[0] || '';
        const payload = link.href.slice(commaIdx + 1);
        data = /;base64/i.test(header) ? payload : btoa(decodeURIComponent(payload));
        if (data.length > 44 * 1024 * 1024) throw Error('Too large');
      } else {
        const blob = await (await fetch(link.href)).blob();
        if (blob.size > 32 * 1024 * 1024) throw Error('Too large');
        mime = blob.type || '';
        data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
      send({ type: 'file', name: fileName, mime: inferMime(fileName, mime) });
      for (let i = 0; i < data.length; i += 65536) send({ type: 'part', data: data.slice(i, i + 65536) });
      send({ type: 'save' });
    } catch {
      alert('Could not export file. Maximum size is 32 MB.');
    }
  }
  // Downloads generated by detached anchors never bubble to document.
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.isConnected && this.download && /^(blob:|data:)/.test(this.href)) void save(this);
    else click.call(this);
  };
});
