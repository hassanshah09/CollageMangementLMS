// Unified, sleek one-time-per-version update notification bar across Web, Android WebView & Desktop EXE.
// - Checks live bundle mismatch (<script src="/assets/...">) AND clean appVersion in /downloads/version.json (starting at 1.0.0).
// - Shows ONE Navy/Gold "Update Ready · Restart" banner ONLY when a real version/bundle mismatch exists.
// - Once updated or dismissed for that version/bundle, never nags again.
// - Zero sideloaded APK re-download dialogs.

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const ua = navigator.userAgent || '';
  const win = window as unknown as Record<string, unknown>;

  const isAndroidApp = /MarkItAndroid/i.test(ua) || Boolean(win.__MARKIT_ANDROID__);
  const isDesktopApp = /MarkItWindows/i.test(ua) || Boolean(win.markitDesktop) || /Electron\//i.test(ua);

  const KEY_OTA_SEEN = 'markit_ota_seen_src';
  const KEY_OTA_APPLIED = 'markit_ota_applied_src';
  const KEY_APP_VER_SEEN = 'markit_seen_app_version';
  const KEY_APP_VER_APPLIED = 'markit_applied_app_version';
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
  let detectedToken = '';
  let detectedLabel = '';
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

  function showRestartUpdatePrompt(token: string, versionLabel: string, isVersionMismatch: boolean) {
    if (!token || document.getElementById('web-update-prompt')) return;
    const seenKey = isVersionMismatch ? KEY_APP_VER_SEEN : KEY_OTA_SEEN;
    const appliedKey = isVersionMismatch ? KEY_APP_VER_APPLIED : KEY_OTA_APPLIED;
    if (readStore(seenKey) === token || readStore(appliedKey) === token) return;

    const bar = document.createElement('aside');
    bar.id = 'web-update-prompt';
    bar.role = 'status';
    bar.style.cssText =
      'position:fixed;z-index:2147483646;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#081A42,#12306b);border:1px solid #FFBA05;color:#ffffff;width:min(94vw,420px);box-shadow:0 14px 44px rgba(8,26,66,0.55);padding:14px 18px;border-radius:16px;font:14px system-ui,-apple-system,sans-serif';

    const platformLabel = isAndroidApp
      ? 'MarkIt App'
      : isDesktopApp
      ? 'MarkIt Desktop'
      : 'MarkIt Campus';
    const verSuffix = versionLabel ? ` v${versionLabel}` : '';

    bar.innerHTML = `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
        <div style="min-width:0;flex:1">
          <b style="color:#FFBA05;font-size:14px;display:block">${platformLabel}${verSuffix} Update Ready</b>
          <p style="margin:4px 0 11px;font-size:12px;opacity:0.92;line-height:1.45">A newer version is ready. Restart once to apply it — your login and data stay safe.</p>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <button id="btn-web-apply" style="background:#FFBA05;color:#081A42;padding:7px 16px;border-radius:10px;font-weight:800;cursor:pointer;border:none;font-size:12px">Restart &amp; Update</button>
            <button id="btn-web-later" style="background:transparent;border:1px solid rgba(255,255,255,0.3);color:white;padding:7px 12px;border-radius:10px;cursor:pointer;font-size:12px">Later</button>
          </div>
        </div>
        <button id="btn-web-close" aria-label="Dismiss" style="background:transparent;border:none;color:white;cursor:pointer;font-size:18px;opacity:0.75;padding:0 4px;line-height:1">&times;</button>
      </div>
    `;

    const dismissOnce = () => {
      writeStore(seenKey, token);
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
        writeStore(seenKey, token);
        writeStore(appliedKey, token);
        if (detectedToken && detectedToken !== token) {
          writeStore(KEY_OTA_SEEN, detectedToken);
          writeStore(KEY_OTA_APPLIED, detectedToken);
        }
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

  let detectedIsVersion = false;

  async function checkUpdates() {
    if (document.hidden || checking) return;
    checking = true;
    try {
      // 1. Check clean appVersion series from /downloads/version.json (e.g. 1.0.0 -> 1.0.1)
      let liveAppVersion = '';
      try {
        const vr = await fetch('/downloads/version.json?t=' + Date.now(), { cache: 'no-store' });
        if (vr.ok) {
          const vm = await vr.json();
          liveAppVersion = String(vm.appVersion || vm.versionName || '').trim();
        }
      } catch {
        // ignore version.json fetch errors when offline
      }

      const appliedVer = readStore(KEY_APP_VER_APPLIED);
      const seenVer = readStore(KEY_APP_VER_SEEN);
      if (liveAppVersion) {
        if (!appliedVer) {
          // Record initial baseline version on first visit so fresh installs don't show a false update banner
          writeStore(KEY_APP_VER_APPLIED, liveAppVersion);
        } else if (
          appliedVer !== liveAppVersion &&
          seenVer !== liveAppVersion &&
          liveAppVersion.localeCompare(appliedVer, 'en', { numeric: true }) > 0
        ) {
          detectedToken = liveAppVersion;
          detectedLabel = liveAppVersion;
          detectedIsVersion = true;
        }
      }

      // 2. Also check live JS bundle URL mismatch (same origin)
      if (!detectedToken && script) {
        const res = await fetch('/?markit-update=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
          const next = new DOMParser()
            .parseFromString(await res.text(), 'text/html')
            .querySelector('script[type=module][src*="/assets/"]')
            ?.getAttribute('src');
          if (next) {
            const url = new URL(next, location.origin);
            if (
              url.origin === location.origin &&
              url.href !== script &&
              readStore(KEY_OTA_SEEN) !== url.href &&
              readStore(KEY_OTA_APPLIED) !== url.href
            ) {
              const available = await fetch(url, { method: 'HEAD', cache: 'no-store' });
              if (available.ok && /javascript/i.test(available.headers.get('content-type') || '')) {
                detectedToken = url.href;
                detectedLabel = liveAppVersion || '';
                detectedIsVersion = false;
              }
            }
          }
        }
      }

      if (!document.hidden && detectedToken) {
        showRestartUpdatePrompt(detectedToken, detectedLabel, detectedIsVersion);
      }
    } catch {
      /* Silent during offline/background */
    } finally {
      checking = false;
    }
  }

  setTimeout(checkUpdates, 12000);
  setInterval(checkUpdates, 5 * 60000);
  document.addEventListener('visibilitychange', checkUpdates);
  window.addEventListener('online', checkUpdates);

  // Desktop Windows EXE binary update (strictly once per desktopVersion bump)
  if (isDesktopApp) {
    const winMatch = ua.match(/MarkItWindows\/([\d.]+)/);
    const installedDesktopVersion = winMatch?.[1] || '1.0.0';

    async function checkDesktopExeUpdate() {
      if (document.hidden || document.querySelector('#desktop-exe-update-prompt')) return;
      try {
        const r = await fetch('/downloads/version.json?t=' + Date.now(), { cache: 'no-store' });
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
          'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:14px 18px;border-radius:16px;background:linear-gradient(135deg,#081A42,#12306b);color:white;width:min(94vw,400px);box-shadow:0 12px 40px rgba(8,26,66,0.55);border:1px solid #FFBA05;font:14px system-ui,-apple-system,sans-serif';
        modal.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
            <div style="min-width:0;flex:1">
              <b style="font-size:13px;color:#FFBA05;display:block">Desktop Update Ready (v${serverVer})</b>
              <p style="margin:3px 0 0;font-size:11px;opacity:0.9">Tap once to download and restart with the new setup.</p>
            </div>
            <a id="btn-exe-update" href="/downloads/MarkIt-Setup-x64.exe" download="MarkIt-Setup-x64.exe" style="background:#FFBA05;color:#081A42;padding:7px 14px;border-radius:10px;font-weight:800;text-decoration:none;white-space:nowrap;font-size:12px">Update EXE</a>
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
