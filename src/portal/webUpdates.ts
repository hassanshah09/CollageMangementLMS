// WebView, desktop and browser share the deployed web shell.
if (import.meta.env.PROD && location.protocol === 'https:') {
  const script = document.querySelector<HTMLScriptElement>('script[type=module][src*="/assets/"]')?.src;
  let last = Date.now(),
    pending = false,
    checking = false,
    remind = 0;
  const changed = new Set<Element>();
  for (const ev of ['keydown', 'pointerdown', 'input', 'change'])
    document.addEventListener(
      ev,
      (e) => {
        last = Date.now();
        if ((ev === 'input' || ev === 'change') && e.target instanceof Element) changed.add(e.target);
      },
      { passive: true },
    );
  function busy() {
    for (const el of changed) if (!el.isConnected) changed.delete(el);
    return (
      changed.size > 0 ||
      Array.from(document.querySelectorAll('audio,video')).some((el) => !(el as HTMLMediaElement).paused) ||
      !!document.querySelector(
        'dialog[open],form:focus-within,[aria-modal=true],[data-ocr-field],#teacher-upload-course-form,#teacher-create-assignment-form,#teacher-exam-paper-form',
      )
    );
  }
  function notify() {
    if (document.getElementById('update-prompt') || Date.now() < remind) return;
    const bar = document.createElement('aside');
    bar.id = 'update-prompt';
    bar.role = 'status';
    bar.style.cssText =
      'position:fixed;z-index:2147483646;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:linear-gradient(120deg,#172347,#24357b);border:1px solid #6189e9;color:white;width:min(94vw,410px);box-shadow:0 8px 44px #0e16386b;padding:16px;border-radius:18px;font:14px system-ui';
    bar.innerHTML =
      '<b>MarkIt update ready</b><p style="margin:6px 0 12px">Save your work, then refresh. No reinstall needed.</p><button style="background:#76ebd4;color:#102542;padding:8px 14px;border-radius:10px;font-weight:bold">Refresh now</button><button style="margin-left:20px;color:white">Later</button>';
    const [update, later] = bar.querySelectorAll('button');
    update.onclick = () => {
      if (!busy() || confirm('Reload now? Unsaved changes will be lost.')) location.reload();
    };
    later.onclick = () => {
      remind = Date.now() + 900000;
      bar.remove();
    };
    document.body.append(bar);
  }
  async function refresh() {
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
      if (!busy() && Date.now() - last >= 60000) {
        const desktop = (window as any).markitDesktop;
        if (desktop?.triggerOtaUpdate) {
          if (!(await desktop.triggerOtaUpdate())) location.reload();
        } else location.reload();
      } else notify();
    } catch {
      /* A failed check should not interrupt an active class. */
    } finally {
      checking = false;
    }
  }
  setTimeout(refresh, 15000);
  setInterval(refresh, 90000);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', refresh);
}
if (import.meta.env.PROD && location.protocol === 'https:') {
  const android = navigator.userAgent.match(/MarkItAndroid\/(\d+)/);
  const windows = navigator.userAgent.match(/MarkItWindows\/([\d.]+)/);
  async function checkNative() {
    if (Number(android?.[1]) >= 3 || (windows && windows[1].localeCompare('1.1.0','en',{numeric:true}) >= 0)) return;
    if (document.hidden || document.querySelector('#native-update')) return;
    try {
      const r = await fetch('/downloads/version.json', { cache: 'no-store' });
      if (!r.ok) return;
      const m = await r.json();
      if (m.applicationId !== 'com.markit.campus') return;
      const onAndroid = !!android || typeof (window as any).voiceResult === 'function';
      const newer = onAndroid
        ? Number(m.versionCode) > Number(android?.[1] || 2)
        : m.desktopAvailable &&
          /^\d+\.\d+\.\d+$/.test(m.desktopVersion) &&
          m.desktopVersion.localeCompare(windows?.[1] || '1.0.0', 'en', { numeric: true }) > 0;
      if (!newer) return;
      const url = onAndroid ? '/downloads/MarkIt.apk' : '/downloads/MarkIt-Setup-x64.exe';
      const head = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (
        !head.ok ||
        Number(head.headers.get('content-length')) !== Number(onAndroid ? m.sizeBytes : m.desktopSizeBytes)
      )
        return;
      const el = document.createElement('aside');
      el.id = 'native-update';
      el.role = 'status';
      el.style.cssText =
        'position:fixed;bottom:100px;left:50%;transform:translateX(-50%);z-index:99999;padding:18px;border-radius:16px;background:#142657;color:white;width:min(92vw,390px);box-shadow:0 12px 36px #06123166';
      el.innerHTML =
        '<b>MarkIt update available</b><p>Save your work and open the installer to update in place.</p><a style="color:#77ead3" href="' +
        url +
        '">Download update</a><button style="float:right">Later</button>';
      el.querySelector('button')!.onclick = () => el.remove();
      document.body.append(el);
    } catch {
      /* retry on next visit */
    }
  }
  function checkApp() {
    if (
      android ||
      windows ||
      (window as any).markitDesktop ||
      typeof (window as any).voiceResult === 'function'
    )
      void checkNative();
  }
  setTimeout(checkApp, 10000);
  setInterval(checkApp, 6 * 3600000);
}
