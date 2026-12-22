const SHELL_CACHE = 'markit-shell-v7';
const DB_NAME = 'markit-sw-db';
const STORE_NAME = 'device_state';

function openDeviceDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readDeviceBinding() {
  try {
    const db = await openDeviceDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('active');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeDeviceBinding(binding) {
  try {
    const db = await openDeviceDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      if (binding) {
        tx.objectStore(STORE_NAME).put(binding, 'active');
      } else {
        tx.objectStore(STORE_NAME).delete('active');
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore IndexedDB errors
  }
}

async function closeAllShownNotifications() {
  try {
    const list = await self.registration.getNotifications();
    list.forEach((n) => n.close());
  } catch {
    // ignore
  }
}

async function checkDeviceNotifications() {
  const binding = await readDeviceBinding();
  if (!binding || !binding.deviceId || !binding.userId) return;

  try {
    const rawBase = typeof binding.apiBaseUrl === 'string' ? binding.apiBaseUrl.trim().replace(/\/+$/, '') : '';
    const base = /^https?:\/\//i.test(rawBase) ? rawBase : '';
    const url = `${base}/api/device/notifications?deviceId=${encodeURIComponent(binding.deviceId)}&userId=${encodeURIComponent(binding.userId)}`;
    const resp = await fetch(url, { cache: 'no-store' });
    if (!resp.ok) return;
    const data = await resp.json();
    if (!data.authorized || !Array.isArray(data.notifications)) {
      // Previous user is no longer active on this device
      return;
    }
    const serverLogoRaw = typeof data.schoolLogoUrl === 'string' && data.schoolLogoUrl.trim()
      ? data.schoolLogoUrl.trim()
      : (typeof binding.schoolLogoUrl === 'string' && binding.schoolLogoUrl.trim() ? binding.schoolLogoUrl.trim() : '/assets/markit-logo.jpg');
    const resolvedIcon = /^https?:\/\//i.test(serverLogoRaw) || /^data:image\//i.test(serverLogoRaw)
      ? serverLogoRaw
      : `${base || self.location.origin}${serverLogoRaw.startsWith('/') ? '' : '/'}${serverLogoRaw}`;
    const shown = await self.registration.getNotifications();
    const activeTags = new Set(shown.map((n) => n.tag));
    for (const item of data.notifications) {
      const tag = `markit-${binding.userId}-${item.id}`;
      if (!activeTags.has(tag)) {
        await self.registration.showNotification(item.title, {
          body: item.message,
          tag,
          icon: resolvedIcon,
          badge: `${base || self.location.origin}/assets/notif-badge.png`,
          requireInteraction: true,
          renotify: true,
          vibrate: [800, 250, 800, 250, 1000, 250, 800],
          data: { url: '/' },
        });
      }
    }
  } catch {
    // offline
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(['/']).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim()).then(() => checkDeviceNotifications())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SET_ACTIVE_DEVICE_USER') {
    event.waitUntil(
      (async () => {
        const prev = await readDeviceBinding();
        if (prev && prev.userId && prev.userId.toLowerCase() !== String(data.userId || '').toLowerCase()) {
          await closeAllShownNotifications();
        }
        await writeDeviceBinding({
          deviceId: data.deviceId,
          userId: data.userId,
          apiBaseUrl: typeof data.apiBaseUrl === 'string' ? data.apiBaseUrl : '',
          schoolLogoUrl: typeof data.schoolLogoUrl === 'string' ? data.schoolLogoUrl : '',
          updatedAt: Date.now(),
        });
        await checkDeviceNotifications();
      })()
    );
  } else if (data.type === 'CLEAR_DEVICE_USER') {
    event.waitUntil(
      (async () => {
        await writeDeviceBinding(null);
        await closeAllShownNotifications();
      })()
    );
  } else if (data.type === 'CHECK_DEVICE_NOTIFICATIONS') {
    event.waitUntil(checkDeviceNotifications());
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'markit-notif-sync') {
    event.waitUntil(checkDeviceNotifications());
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'markit-notif-periodic') {
    event.waitUntil(checkDeviceNotifications());
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/downloads/')) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws') || url.pathname === '/ad-frame') return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req,{cache:'no-store'})
        .then((resp) => {
          const clone = resp.clone();
          caches.open(SHELL_CACHE).then((c) => c.put('/', clone)).catch(() => {});
          return resp;
        })
        .catch(() => caches.match('/'))
    );
  }
});

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let data = {
        title: 'MarkIt Alert',
        body: 'New school attendance update.',
        tag: undefined,
        url: '/',
        icon: '/assets/markit-logo.jpg',
        badge: '/assets/markit-logo.jpg',
      };
      if (event.data) {
        try {
          const parsed = event.data.json();
          data = {
            title: parsed.title || data.title,
            body: parsed.body || data.body,
            tag: parsed.tag || undefined,
            url: parsed.url || '/',
            icon: parsed.icon || '/assets/markit-logo.jpg',
            badge: parsed.badge || '/assets/markit-logo.jpg',
          };
        } catch {
          const txt = event.data.text();
          if (txt) data.body = txt;
        }
      }
      const toAbsIcon = (raw) => {
        const val = typeof raw === 'string' && raw.trim() ? raw.trim() : '/assets/markit-logo.jpg';
        if (/^https?:\/\//i.test(val) || /^data:image\//i.test(val)) return val;
        return `${self.location.origin}${val.startsWith('/') ? '' : '/'}${val}`;
      };
      await self.registration.showNotification(data.title, {
        body: data.body,
        tag: data.tag || `markit-push-${Date.now()}`,
        icon: toAbsIcon(data.icon),
        badge: toAbsIcon(data.badge && !data.badge.endsWith('markit-logo.jpg') ? data.badge : '/assets/notif-badge.png'),
        requireInteraction: true,
        renotify: true,
        vibrate: [800, 250, 800, 250, 1000, 250, 800],
        data: { url: data.url },
      });
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  const n = event.notification;
  n.close();
  const payload = {
    type: 'MARKIT_OPEN_NOTIF',
    title: n.title || '',
    body: n.body || '',
    url: (n.data && n.data.url) || '/',
  };
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      if (clientList.length > 0) {
        const client = clientList[0];
        try {
          client.postMessage(payload);
        } catch {
          // ignore postMessage errors
        }
        return client.focus();
      }
      const sep = payload.url.includes('?') ? '&' : '?';
      const target = `${payload.url}${sep}notifTitle=${encodeURIComponent(payload.title)}&notifBody=${encodeURIComponent(payload.body)}`;
      return self.clients.openWindow(target);
    })
  );
});
