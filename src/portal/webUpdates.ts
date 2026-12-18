// Strictly isolated platform-specific update mechanics:
// 1. Website / Browser users -> ONLY get web updates (1-click refresh, ZERO file downloads).
// 2. Android APK users -> ONLY get APK updates (In-app WebView OTA or APK update).
// 3. Desktop Windows EXE users -> ONLY get Windows EXE updates (Electron OTA or EXE update).

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const ua = navigator.userAgent || '';
  const win = window as unknown as Record<string, unknown>;

  // Strict runtime platform identification:
  const isAndroidApp = /MarkItAndroid/i.test(ua) || Boolean(win.__MARKIT_ANDROID__);
  const isDesktopApp = /MarkItWindows/i.test(ua) || Boolean(win.markitDesktop) || /Electron\//i.test(ua);
  const isWebBrowser = !isAndroidApp && !isDesktopApp;

  const script = document.querySelector<HTMLScriptElement>('script[type=module][src*="/assets/"]')?.src;
  let last = Date.now(),
    pending = false,
    checking = false,
    remind = 0;
  const changed = new Set<Element>();

  for (const ev of ['keydown', 'pointerdown', 'input', 'change']) {
    document.addEventListener(
      ev,
      (e) => {
        last = Date.now();
        if ((ev === 'input' || ev === 'change') && e.target instanceof Element) changed.add(e.target);
      },
      { passive: true },
    );
  }

  function isUserBusy() {
    for (const el of changed) {
      if (!el.isConnected) changed.delete(el);
    }
    return (
      changed.size > 0 ||
      Array.from(document.querySelectorAll('audio,video')).some((el) => !(el as HTMLMediaElement).paused) ||
      !!document.querySelector(
        'dialog[open],form:focus-within,[aria-modal=true],[data-ocr-field],#teacher-upload-course-form,#teacher-create-assignment-form,#teacher-exam-paper-form',
      )
    );
  }

  // --- 1. WEB / OTA UPDATE (Shared across platforms to reload updated assets) ---
  function showWebUpdatePrompt() {
    if (document.getElementById('web-update-prompt') || Date.now() < remind) return;

    const bar = document.createElement('aside');
    bar.id = 'web-update-prompt';
    bar.role = 'status';
    bar.style.cssText =
      'position:fixed;z-index:2147483646;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#0a2463,#1e3a8a);border:1px solid #71ebd4;color:white;width:min(94vw,420px);box-shadow:0 12px 44px rgba(10,36,99,0.5);padding:14px 18px;border-radius:18px;font:14px system-ui';

    const platformLabel = isAndroidApp ? 'MarkIt Android App' : isDesktopApp ? 'MarkIt Desktop' : 'MarkIt Campus Web';

    bar.innerHTML = `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
        <div>
          <b style="color:#71ebd4;font-size:14px;display:block">${platformLabel} Update Ready</b>
          <p style="margin:4px 0 10px;font-size:12px;opacity:0.9">A new update is available. Refresh to apply updates instantly without closing your session.</p>
          <div style="display:flex;align-items:center;gap:10px">
            <button id="btn-web-apply" style="background:#71ebd4;color:#071947;padding:7px 16px;border-radius:10px;font-weight:bold;cursor:pointer;border:none;font-size:12px">Refresh Now</button>
            <button id="btn-web-later" style="background:transparent;border:1px solid rgba(255,255,255,0.3);color:white;padding:7px 12px;border-radius:10px;cursor:pointer;font-size:12px">Later</button>
          </div>
        </div>
        <button id="btn-web-close" style="background:transparent;border:none;color:white;cursor:pointer;font-size:18px;opacity:0.7;padding:0 4px">&times;</button>
      </div>
    `;

    const btnApply = bar.querySelector<HTMLButtonElement>('#btn-web-apply');
    const btnLater = bar.querySelector<HTMLButtonElement>('#btn-web-later');
    const btnClose = bar.querySelector<HTMLButtonElement>('#btn-web-close');

    if (btnApply) {
      btnApply.onclick = () => {
        if (!isUserBusy() || confirm('Refresh now to load update? Unsaved work will reload.')) {
          const desktop = win.markitDesktop as { triggerOtaUpdate?: () => Promise<boolean> } | undefined;
          if (desktop?.triggerOtaUpdate) {
            desktop.triggerOtaUpdate().then((done) => {
              if (!done) location.reload();
            }).catch(() => location.reload());
          } else {
            location.reload();
          }
        }
      };
    }

    const dismiss = () => {
      remind = Date.now() + 600000; // 10 minutes snooze
      bar.remove();
    };

    if (btnLater) btnLater.onclick = dismiss;
    if (btnClose) btnClose.onclick = dismiss;

    document.body.append(bar);
  }

  async function checkWebAssetUpdates() {
    if (document.hidden || checking || !script || Date.now() < remind) return;
    checking = true;
    try {
      if (!pending) {
        const res = await fetch('/?markit-update=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) return;
        const next = new DOMParser()
          .parseFromString(await res.text(), 'text/html')
          .querySelector('script[type=module][src*="/assets/"]')
          ?.getAttribute('src');
        if (!next) return;
        const url = new URL(next, location.origin);
        if (url.origin !== location.origin || url.href === script) return;
        const available = await fetch(url, { method: 'HEAD', cache: 'no-store' });
        pending = available.ok && /javascript/i.test(available.headers.get('content-type') || '');
      }

      if (!pending || document.hidden) return;

      // When user is idle for >= 1 minute, auto-refresh smoothly
      if (!isUserBusy() && Date.now() - last >= 60000) {
        const desktop = win.markitDesktop as { triggerOtaUpdate?: () => Promise<boolean> } | undefined;
        if (desktop?.triggerOtaUpdate) {
          if (!(await desktop.triggerOtaUpdate())) location.reload();
        } else {
          location.reload();
        }
      } else {
        showWebUpdatePrompt();
      }
    } catch {
      /* Silent error suppression during offline/background */
    } finally {
      checking = false;
    }
  }

  setTimeout(checkWebAssetUpdates, 12000);
  setInterval(checkWebAssetUpdates, 60000);
  document.addEventListener('visibilitychange', checkWebAssetUpdates);
  window.addEventListener('online', checkWebAssetUpdates);

  // --- 2. ANDROID ONLY: Native APK Binary Update ---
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

        // Strictly check if server version code is higher than installed version
        if (installedVersionCode > 0 && Number(m.versionCode) <= installedVersionCode) return;

        const modal = document.createElement('aside');
        modal.id = 'android-apk-update-prompt';
        modal.role = 'status';
        modal.style.cssText =
          'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:14px 18px;border-radius:18px;background:linear-gradient(135deg,#0a2463,#1e3a8a);color:white;width:min(94vw,400px);box-shadow:0 12px 40px rgba(10,36,99,0.5);border:1px solid #71ebd4;font:14px system-ui';
        modal.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
            <div>
              <b style="font-size:14px;color:#71ebd4">New Android APK (v${m.versionName || 'Update'}) Ready</b>
              <p style="margin:4px 0 0;font-size:11px;opacity:0.9">Tap to install latest Android APK update directly.</p>
            </div>
            <a href="/downloads/MarkIt.apk" download="MarkIt.apk" style="background:#71ebd4;color:#071947;padding:7px 14px;border-radius:10px;font-weight:bold;text-decoration:none;white-space:nowrap;font-size:12px">Update APK</a>
            <button style="background:transparent;border:none;color:white;cursor:pointer;font-size:18px;padding:0 4px">&times;</button>
          </div>
        `;
        modal.querySelector('button')!.onclick = () => modal.remove();
        document.body.append(modal);
      } catch {
        /* Ignore */
      }
    }

    setTimeout(checkAndroidApkUpdate, 30000);
    setInterval(checkAndroidApkUpdate, 4 * 3600000);
  }

  // --- 3. DESKTOP WINDOWS ONLY: Native Desktop EXE Binary Update ---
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

        // Strictly check if server desktopVersion is higher than installed version
        if (
          !m.desktopVersion ||
          m.desktopVersion.localeCompare(installedDesktopVersion, 'en', { numeric: true }) <= 0
        ) {
          return;
        }

        const modal = document.createElement('aside');
        modal.id = 'desktop-exe-update-prompt';
        modal.role = 'status';
        modal.style.cssText =
          'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:14px 18px;border-radius:18px;background:linear-gradient(135deg,#0a2463,#1e3a8a);color:white;width:min(94vw,400px);box-shadow:0 12px 40px rgba(10,36,99,0.5);border:1px solid #71ebd4;font:14px system-ui';
        modal.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
            <div>
              <b style="font-size:14px;color:#71ebd4">New Windows Desktop Setup Ready</b>
              <p style="margin:4px 0 0;font-size:11px;opacity:0.9">New desktop release (v${m.desktopVersion}). Tap to update installer.</p>
            </div>
            <a href="/downloads/MarkIt-Setup-x64.exe" download="MarkIt-Setup-x64.exe" style="background:#71ebd4;color:#071947;padding:7px 14px;border-radius:10px;font-weight:bold;text-decoration:none;white-space:nowrap;font-size:12px">Update EXE</a>
            <button style="background:transparent;border:none;color:white;cursor:pointer;font-size:18px;padding:0 4px">&times;</button>
          </div>
        `;
        modal.querySelector('button')!.onclick = () => modal.remove();
        document.body.append(modal);
      } catch {
        /* Ignore */
      }
    }

    setTimeout(checkDesktopExeUpdate, 30000);
    setInterval(checkDesktopExeUpdate, 4 * 3600000);
  }
}
