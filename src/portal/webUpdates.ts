// The installed clients (Desktop EXE, Android APK, and Web) load the live web shell and auto-update when idle.
if (import.meta.env.PROD && location.protocol === 'https:') {
  const script = document.querySelector<HTMLScriptElement>('script[type=module][src*="/assets/"]')?.src;
  let lastActivity = Date.now();
  for (const event of ['keydown', 'pointerdown', 'input'])
    document.addEventListener(
      event,
      () => {
        lastActivity = Date.now();
      },
      { passive: true },
    );

  async function refresh() {
    if (
      !script ||
      document.hidden ||
      Date.now() - lastActivity < 25000 ||
      document.querySelector('dialog[open],form:focus-within,textarea:not(:empty)')
    )
      return;
    if (
      Array.from(document.forms).some((f) =>
        Array.from(f.elements).some((el) =>
          el instanceof HTMLInputElement
            ? el.type === 'checkbox' || el.type === 'radio'
              ? el.checked !== el.defaultChecked
              : el.value !== el.defaultValue
            : el instanceof HTMLTextAreaElement && el.value !== el.defaultValue,
        ),
      )
    )
      return;
    try {
      const resp = await fetch('/', { cache: 'no-store' });
      if (!resp.ok) return;
      const html = new DOMParser().parseFromString(await resp.text(), 'text/html');
      const next = html.querySelector('script[type=module][src*="/assets/"]')?.getAttribute('src');
      if (next && new URL(next, location.href).href !== script && Date.now() - lastActivity >= 25000) {
        location.reload();
      }
    } catch {
      /* Keep the current app while offline. */
    }
  }

  setInterval(refresh, 90000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh();
  });
}
