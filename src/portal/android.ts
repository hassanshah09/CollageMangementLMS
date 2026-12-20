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
  appId: string,
  rewardedUnitId: string,
  sessionId: string,
  onDone: (res: { supported: boolean; rewarded: boolean; error?: string }) => void
): boolean {
  if (typeof window === 'undefined' || !rewardedUnitId) return false;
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
  win.admobRewardResult = (raw: string | { supported?: boolean; rewarded?: boolean; error?: string }) => {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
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
      win.AndroidBridge.showRewardedAd(appId, rewardedUnitId, sessionId);
      return true;
    } catch {
      // fall through to MessagePort or fallback
    }
  }
  if (typeof win.markitAndroid?.showRewardedAd === 'function') {
    try {
      win.markitAndroid.showRewardedAd(appId, rewardedUnitId, sessionId);
      return true;
    } catch {
      // fall through
    }
  }
  if (!port) {
    finish({ supported: false, rewarded: false });
    return false;
  }

  // Timeout gracefully if APK does not implement native AdMob SDK handler yet
  admobRewardTimeout = window.setTimeout(() => {
    finish({ supported: false, rewarded: false });
  }, 1800);
  port.postMessage(JSON.stringify({ type: 'admob_rewarded', appId, unitId: rewardedUnitId, sessionId }));
  return true;
}

export function syncAndroidAdMobConfig(appId: string, bannerUnitId: string, enabled: boolean): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as any;
  if (typeof win.AndroidBridge?.configureAdMob === 'function') {
    try {
      win.AndroidBridge.configureAdMob(appId, bannerUnitId, enabled);
    } catch {
      // ignore
    }
  }
  return post({ type: 'admob_config', appId, bannerUnitId, enabled });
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
  async function save(link: HTMLAnchorElement) {
    try {
      const blob = await (await fetch(link.href)).blob();
      if (blob.size > 32 * 1024 * 1024) throw Error();
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      send({ type: 'file', name: link.download || 'MarkIt', mime: blob.type || 'application/octet-stream' });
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
