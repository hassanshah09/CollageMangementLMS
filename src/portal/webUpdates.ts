// Strictly isolated, one-time-per-version update prompts:
// 1. Website / Browser users -> ONLY web restart prompt (ZERO file downloads).
// 2. Android APK users -> ONLY APK update prompt (once per versionCode).
// 3. Desktop Windows EXE users -> ONLY EXE update prompt (once per desktopVersion).

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const ua = navigator.userAgent || '';
  const win = window as unknown as Record<string, unknown>;

  const isAndroidApp = /MarkItAndroid/i.test(ua) || Boolean(win.__MARKIT_ANDROID__);
  const isDesktopApp = /MarkItWindows/i.test(ua) || Boolean(win.markitDesktop) || /Electron\//i.test(ua);

  const KEY_OTA_SEEN = 'markit_ota_seen_src';
  const KEY_OTA_APPLIED = 'markit_ota_applied_src';
  const KEY_APK_SEEN = 'markit_seen_apk_version';
  const KEY_EXE_SEEN = 'markit_seen_exe_version';

  function readStore(key: string): string {
    try {
      return localStorage.getItem(key) || '';
    } catch {
      return '';
    }
  }

  function writeStore(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage restrictions
    }
  }

  const script = document.querySelector<HTMLScriptElement>('script[type=module][src*="/assets/"]')?.src;
  let checking = false;
  let detectedNextUrl = '';
  const changed = new Set<Element>();

  for (const ev of ['input', 'change']) {
    document.addEventListener(
      ev,
      (e) => {
        if (e.target instanceof Element) changed.add(e.target);
      },
      { passive: true },
    );
  }

  function hasUnsavedInput(): boolean {
    for (const el of changed) {
      if (!el.isConnected) changed.delete(el);
    }
    return changed.size > 0;
  }

  // --- 1. WEB / LIVE ASSET RESTART PROMPT (Strictly once per new bundle URL) ---
  function showRestartUpdatePrompt(nextUrl: string) {
    if (!nextUrl || document.getElementById('web-update-prompt')) return;
    if (readStore(KEY_OTA_SEEN) === nextUrl || readStore(KEY_OTA_APPLIED) === nextUrl) return;

    const bar = document.createElement('aside');
    bar.id = 'web-update-prompt';
    bar.role = 'status';
    bar.style.cssText =
      'position:fixed;z-index:2147483646;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#071947,#14367a);border:1px solid #71ebd4;color:white;width:min(94vw,420px);box-shadow:0 12px 44px rgba(7,25,71,0.52);padding:14px 18px;border-radius:16px;font:14px system-ui,-apple-system,sans-serif';

    const platformLabel = isAndroidApp
      ? 'MarkIt App'
      : isDesktopApp
      ? 'MarkIt Desktop'
      : 'MarkIt Campus';

    bar.innerHTML = `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
        <div style="min-width:0;flex:1">
          <b style="color:#71ebd4;font-size:14px;display:block">${platformLabel} Update Ready</b>
          <p style="margin:4px 0 11px;font-size:12px;opacity:0.9;line-height:1.45">A new update is ready. Restart once to apply it — your login session stays active.</p>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <button id="btn-web-apply" style="background:#71ebd4;color:#071947;padding:7px 16px;border-radius:10px;font-weight:700;cursor:pointer;border:none;font-size:12px">Restart to Update</button>
            <button id="btn-web-later" style="background:transparent;border:1px solid rgba(255,255,255,0.3);color:white;padding:7px 12px;border-radius:10px;cursor:pointer;font-size:12px">Later</button>
          </div>
        </div>
        <button id="btn-web-close" aria-label="Dismiss" style="background:transparent;border:none;color:white;cursor:pointer;font-size:18px;opacity:0.75;padding:0 4px;line-height:1">&times;</button>
      </div>
    `;

    const dismissOnce = () => {
      writeStore(KEY_OTA_SEEN, nextUrl);
      bar.remove();
    };

    const btnApply = bar.querySelector<HTMLButtonElement>('#btn-web-apply');
    const btnLater = bar.querySelector<HTMLButtonElement>('#btn-web-later');
    const btnClose = bar.querySelector<HTMLButtonElement>('#btn-web-close');

    if (btnApply) {
      btnApply.onclick = () => {
        if (hasUnsavedInput() && !confirm('Restart now to apply the update? Unsaved form edits will clear.')) {
          return;
        }
        writeStore(KEY_OTA_SEEN, nextUrl);
        writeStore(KEY_OTA_APPLIED, nextUrl);
        bar.remove();
        const desktop = win.markitDesktop as { triggerOtaUpdate?: () => Promise<boolean> } | undefined;
        if (desktop?.triggerOtaUpdate) {
          desktop
            .triggerOtaUpdate()
            .then((done) => {
              if (!done) location.reload();
            })
            .catch(() => location.reload());
        } else {
          location.reload();
        }
      };
    }

    if (btnLater) btnLater.onclick = dismissOnce;
    if (btnClose) btnClose.onclick = dismissOnce;

    document.body.append(bar);
  }

  async function checkWebAssetUpdates() {
    if (document.hidden || checking || !script) return;
    checking = true;
    try {
      if (!detectedNextUrl) {
        const res = await fetch('/?markit-update=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) return;
        const next = new DOMParser()
          .parseFromString(await res.text(), 'text/html')
          .querySelector('script[type=module][src*="/assets/"]')
          ?.getAttribute('src');
        if (!next) return;
        const url = new URL(next, location.origin);
        if (url.origin !== location.origin || url.href === script) return;
        if (readStore(KEY_OTA_SEEN) === url.href || readStore(KEY_OTA_APPLIED) === url.href) return;
        const available = await fetch(url, { method: 'HEAD', cache: 'no-store' });
        if (!available.ok || !/javascript/i.test(available.headers.get('content-type') || '')) return;
        detectedNextUrl = url.href;
      }

      if (!document.hidden && detectedNextUrl) {
        showRestartUpdatePrompt(detectedNextUrl);
      }
    } catch {
      /* Silent during offline/background */
    } finally {
      checking = false;
    }
  }

  setTimeout(checkWebAssetUpdates, 15000);
  setInterval(checkWebAssetUpdates, 5 * 60000);
  document.addEventListener('visibilitychange', checkWebAssetUpdates);
  window.addEventListener('online', checkWebAssetUpdates);

  // --- 2. ANDROID ONLY: Native APK Binary Update (Strictly once per versionCode) ---
  if (isAndroidApp) {
    const androidMatch = ua.match(/MarkItAndroid\/(\d+)/);
    const installedVersionCode = Number(androidMatch?.[1] || 0);

    async function checkAndroidApkUpdate() {
      if (document.hidden || document.querySelector('#android-apk-update-prompt')) return;
      try {
        const r = await fetch('/downloads/version.json', { cache: 'no-store' });
        if (!r.ok) return;
        const m = await r.json();
        if (m.applicationId !== 'com.markit.campus') return;

        const serverCode = Number(m.versionCode || 0);
        if (!serverCode) return;
        if (installedVersionCode > 0 && serverCode <= installedVersionCode) return;
        if (Number(readStore(KEY_APK_SEEN) || 0) >= serverCode) return;

        const versionLabel = String(m.versionName || serverCode);
        const modal = document.createElement('aside');
        modal.id = 'android-apk-update-prompt';
        modal.role = 'status';
        modal.style.cssText =
          'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:14px 18px;border-radius:16px;background:linear-gradient(135deg,#071947,#14367a);color:white;width:min(94vw,400px);box-shadow:0 12px 40px rgba(7,25,71,0.52);border:1px solid #71ebd4;font:14px system-ui,-apple-system,sans-serif';
        modal.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
            <div style="min-width:0;flex:1">
              <b style="font-size:13px;color:#71ebd4;display:block">APK Update Ready (v${versionLabel})</b>
              <p style="margin:3px 0 0;font-size:11px;opacity:0.9">Tap once to install the latest Android update.</p>
            </div>
            <a id="btn-apk-update" href="/downloads/MarkIt.apk" download="MarkIt.apk" style="background:#71ebd4;color:#071947;padding:7px 14px;border-radius:10px;font-weight:700;text-decoration:none;white-space:nowrap;font-size:12px">Update APK</a>
            <button id="btn-apk-close" aria-label="Dismiss" style="background:transparent;border:none;color:white;cursor:pointer;font-size:18px;opacity:0.75;padding:0 4px">&times;</button>
          </div>
        `;
        const markSeen = () => {
          writeStore(KEY_APK_SEEN, String(serverCode));
          modal.remove();
        };
        modal.querySelector<HTMLAnchorElement>('#btn-apk-update')?.addEventListener('click', () => {
          writeStore(KEY_APK_SEEN, String(serverCode));
          setTimeout(() => modal.remove(), 400);
        });
        modal.querySelector<HTMLButtonElement>('#btn-apk-close')?.addEventListener('click', markSeen);
        document.body.append(modal);
      } catch {
        /* Ignore */
      }
    }

    setTimeout(checkAndroidApkUpdate, 30000);
  }

  // --- 3. DESKTOP WINDOWS ONLY: Native EXE Binary Update (Strictly once per desktopVersion) ---
  if (isDesktopApp) {
    const winMatch = ua.match(/MarkItWindows\/([\d.]+)/);
    const installedDesktopVersion = winMatch?.[1] || '1.0.0';

    async function checkDesktopExeUpdate() {
      if (document.hidden || document.querySelector('#desktop-exe-update-prompt')) return;
      try {
        const r = await fetch('/downloads/version.json', { cache: 'no-store' });
        if (!r.ok) return;
        const m = await r.json();
        if (m.applicationId !== 'com.markit.campus' || !m.desktopAvailable) return;

        const serverVer = String(m.desktopVersion || '').trim();
        if (!serverVer || serverVer.localeCompare(installedDesktopVersion, 'en', { numeric: true }) <= 0) {
          return;
        }
        if (readStore(KEY_EXE_SEEN) === serverVer) return;

        const modal = document.createElement('aside');
        modal.id = 'desktop-exe-update-prompt';
        modal.role = 'status';
        modal.style.cssText =
          'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:14px 18px;border-radius:16px;background:linear-gradient(135deg,#071947,#14367a);color:white;width:min(94vw,400px);box-shadow:0 12px 40px rgba(7,25,71,0.52);border:1px solid #71ebd4;font:14px system-ui,-apple-system,sans-serif';
        modal.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
            <div style="min-width:0;flex:1">
              <b style="font-size:13px;color:#71ebd4;display:block">Desktop Update Ready (v${serverVer})</b>
              <p style="margin:3px 0 0;font-size:11px;opacity:0.9">Tap once to download and restart with the new setup.</p>
            </div>
            <a id="btn-exe-update" href="/downloads/MarkIt-Setup-x64.exe" download="MarkIt-Setup-x64.exe" style="background:#71ebd4;color:#071947;padding:7px 14px;border-radius:10px;font-weight:700;text-decoration:none;white-space:nowrap;font-size:12px">Update EXE</a>
            <button id="btn-exe-close" aria-label="Dismiss" style="background:transparent;border:none;color:white;cursor:pointer;font-size:18px;opacity:0.75;padding:0 4px">&times;</button>
          </div>
        `;
        const markSeen = () => {
          writeStore(KEY_EXE_SEEN, serverVer);
          modal.remove();
        };
        modal.querySelector<HTMLAnchorElement>('#btn-exe-update')?.addEventListener('click', () => {
          writeStore(KEY_EXE_SEEN, serverVer);
          setTimeout(() => modal.remove(), 400);
        });
        modal.querySelector<HTMLButtonElement>('#btn-exe-close')?.addEventListener('click', markSeen);
        document.body.append(modal);
      } catch {
        /* Ignore */
      }
    }

    setTimeout(checkDesktopExeUpdate, 30000);
  }
}
