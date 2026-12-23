// Browser / Mobile Web Push (VAPID PushManager) & Audio Alert Helper
import {
  areAndroidNotificationsEnabled,
  bindAndroidAlerts,
  isAndroidApp,
  requestAndroidNotificationPermission,
  showAndroidAlert,
} from '../portal/android';

let swRegistration: ServiceWorkerRegistration | null = null;

function urlBase64ToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

function buildUrl(apiBaseUrl: string, path: string): string {
  const clean = apiBaseUrl.trim().replace(/\/+$/, '');
  return clean ? `${clean}${path}` : path;
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    swRegistration = await navigator.serviceWorker.register('/sw.js');
    return swRegistration;
  } catch {
    return null;
  }
}

export function isCustomSchoolLogo(customLogo?: string): boolean {
  const raw = (customLogo || '').trim();
  if (!raw) return false;
  if (raw === '/assets/markit-logo.jpg' || raw.endsWith('/assets/markit-logo.jpg')) return false;
  if (/^data:image\/svg/i.test(raw)) return false;
  return true;
}

export function resolveEffectiveApiBase(apiBaseUrl = ''): string {
  const clean = apiBaseUrl.trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(clean)) return clean;
  if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)) {
    return window.location.origin;
  }
  return '';
}

export function logoVersionTag(customLogo?: string): string {
  const raw = (customLogo || '').trim();
  if (!raw) return '0';
  const head = raw.slice(12, 24).replace(/[^a-zA-Z0-9]/g, '');
  const tail = raw.slice(-12).replace(/[^a-zA-Z0-9]/g, '');
  return `${raw.length}-${head}-${tail}`;
}

export function resolveSchoolLogoIconUrl(
  schoolId?: string,
  customLogo?: string,
  apiBaseUrl = ''
): string {
  const base = resolveEffectiveApiBase(apiBaseUrl);
  if (schoolId && isCustomSchoolLogo(customLogo)) {
    const raw = customLogo!.trim();
    return buildUrl(
      base,
      `/api/device/school-logo?schoolId=${encodeURIComponent(schoolId)}&v=${logoVersionTag(raw)}`
    );
  }
  return '/assets/markit-logo.jpg';
}

export function resolveAndroidNotificationLogo(
  schoolId?: string,
  customLogo?: string,
  apiBaseUrl = ''
): string {
  if (!isCustomSchoolLogo(customLogo)) return '';
  const raw = customLogo!.trim();
  if (raw.startsWith('data:image/') && raw.length <= 380_000) {
    return raw;
  }
  const base = resolveEffectiveApiBase(apiBaseUrl);
  if (schoolId) {
    return buildUrl(
      base,
      `/api/device/school-logo?schoolId=${encodeURIComponent(schoolId)}&v=${logoVersionTag(raw)}`
    );
  }
  if (/^https?:\/\//i.test(raw)) return raw;
  return raw.startsWith('/') ? buildUrl(base, raw) : '';
}

export async function syncDeviceUserToServiceWorker(
  deviceId: string,
  userId: string,
  apiBaseUrl = '',
  schoolLogoUrl = '',
  androidLogoUrl?: string
) {
  const effectiveBase = resolveEffectiveApiBase(apiBaseUrl);
  const forAndroid =
    androidLogoUrl !== undefined
      ? androidLogoUrl
      : isCustomSchoolLogo(schoolLogoUrl)
      ? schoolLogoUrl
      : '';
  // Always bind native Android APK Alerts service immediately on login/session restore
  bindAndroidAlerts(userId, deviceId, forAndroid, effectiveBase);
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = swRegistration || (await navigator.serviceWorker.ready);
    reg?.active?.postMessage({
      type: 'SET_ACTIVE_DEVICE_USER',
      deviceId,
      userId,
      apiBaseUrl,
      schoolLogoUrl,
    });
    const regAny = reg as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
      periodicSync?: { register: (tag: string, opts?: { minInterval: number }) => Promise<void> };
    };
    try {
      await regAny?.periodicSync?.register('markit-notif-periodic', { minInterval: 15 * 60 * 1000 });
    } catch {
      // periodicSync unsupported on this browser
    }
    try {
      await regAny?.sync?.register('markit-notif-sync');
    } catch {
      // background sync unsupported
    }
  } catch {
    // ignore
  }
}

export async function clearDeviceUserInServiceWorker() {
  bindAndroidAlerts('', '');
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = swRegistration || (await navigator.serviceWorker.ready);
    reg?.active?.postMessage({ type: 'CLEAR_DEVICE_USER' });
  } catch {
    // ignore
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined') return 'unsupported';
  if (isAndroidApp()) {
    const win = window as any;
    if (typeof win.AndroidAlertsBridge?.areNotificationsEnabled === 'function') {
      return areAndroidNotificationsEnabled() ? 'granted' : 'default';
    }
    return 'granted';
  }
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function hasActivePushSubscription(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (isAndroidApp()) {
    return getNotificationPermissionState() === 'granted';
  }
  if (
    !('Notification' in window) ||
    Notification.permission !== 'granted' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false;
  }
  try {
    const reg = swRegistration || (await navigator.serviceWorker.getRegistration());
    if (!reg?.pushManager) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function subscribeToWebPush(
  apiBaseUrl: string,
  authToken: string | null,
  deviceId: string
): Promise<{ ok: boolean; permission: NotificationPermission | 'unsupported'; error?: string }> {
  if (typeof window === 'undefined') {
    return { ok: false, permission: 'unsupported', error: 'Notifications are not supported here.' };
  }
  if (isAndroidApp()) {
    const alreadyGranted = getNotificationPermissionState() === 'granted';
    if (!alreadyGranted) {
      requestAndroidNotificationPermission();
    }
    const perm = getNotificationPermissionState();
    return {
      ok: true,
      permission: perm === 'unsupported' ? 'default' : perm,
    };
  }
  if (!('Notification' in window)) {
    return { ok: false, permission: 'unsupported', error: 'Notifications are not supported in this browser.' };
  }
  let permission: NotificationPermission = Notification.permission;
  if (permission !== 'granted') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      error: permission === 'denied' ? 'Notifications are blocked in browser settings.' : 'Permission was not granted.',
    };
  }

  const reg = (await registerNotificationServiceWorker()) || (await navigator.serviceWorker.ready);
  if (!reg) {
    return { ok: false, permission, error: 'Service Worker unavailable.' };
  }

  if (!('PushManager' in window) || !reg.pushManager || !authToken) {
    return { ok: true, permission };
  }

  try {
    const keyResp = await fetch(buildUrl(apiBaseUrl, '/api/push/vapid-key'));
    const keyData = (await keyResp.json().catch(() => ({}))) as { publicKey?: string };
    if (!keyResp.ok || !keyData.publicKey) {
      return { ok: true, permission };
    }

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const appKey = urlBase64ToUint8Array(keyData.publicKey);
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appKey.buffer.slice(
          appKey.byteOffset,
          appKey.byteOffset + appKey.byteLength
        ) as ArrayBuffer,
      });
    }

    const subJson = sub.toJSON();
    if (subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
      await fetch(buildUrl(apiBaseUrl, '/api/push/subscribe'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          deviceId,
          subscription: {
            endpoint: subJson.endpoint,
            keys: {
              p256dh: subJson.keys.p256dh,
              auth: subJson.keys.auth,
            },
          },
        }),
      });
    }
    return { ok: true, permission };
  } catch {
    return { ok: true, permission };
  }
}

export async function unsubscribeFromWebPush(apiBaseUrl: string, deviceId: string) {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = swRegistration || (await navigator.serviceWorker.getRegistration());
    const sub = await reg?.pushManager?.getSubscription();
    const endpoint = sub?.endpoint;
    await fetch(buildUrl(apiBaseUrl, '/api/push/unsubscribe'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint, deviceId }),
    }).catch(() => undefined);
  } catch {
    // ignore
  }
}

export async function requestPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined') return 'unsupported';
  if (isAndroidApp()) {
    const granted = getNotificationPermissionState() === 'granted';
    if (!granted) {
      requestAndroidNotificationPermission();
    }
    return getNotificationPermissionState();
  }
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    const res = await Notification.requestPermission();
    if (res === 'granted') {
      await registerNotificationServiceWorker();
    }
    return res;
  } catch {
    return Notification.permission;
  }
}

export function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // audio autoplay blocked until user gesture
  }
}

export const LONG_ALERT_VIBRATION = [800, 250, 800, 250, 1000, 250, 800];

export function vibrateAlert() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(LONG_ALERT_VIBRATION);
    }
  } catch {
    // vibration not supported or blocked
  }
}

export async function triggerDeviceNotification(
  title: string,
  body: string,
  tag?: string,
  iconUrl?: string
) {
  playAlertChime();
  vibrateAlert();

  const resolvedTag = tag || `markit-${Date.now()}`;
  const hasCustom = isCustomSchoolLogo(iconUrl);
  const resolvedIcon = hasCustom ? iconUrl!.trim() : '/assets/markit-logo.jpg';
  const androidIcon = hasCustom ? iconUrl!.trim() : '';
  // Forward immediately to Android APK native Alerts bridge when running inside the app
  showAndroidAlert(resolvedTag, title, body, androidIcon);

  // Forward immediately to Windows Desktop (.exe) Electron bridge if running in desktop app
  const desktopBridge = (
    window as unknown as {
      markitDesktop?: {
        showNotification?: (payload: {
          title: string;
          body: string;
          icon?: string;
          tag?: string;
        }) => Promise<void>;
      };
    }
  ).markitDesktop;
  if (desktopBridge?.showNotification) {
    void desktopBridge.showNotification({
      title,
      body,
      icon: resolvedIcon,
      tag: resolvedTag,
    });
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if (!swRegistration && 'serviceWorker' in navigator) {
      swRegistration = (await navigator.serviceWorker.getRegistration()) || null;
    }
    if (swRegistration && typeof swRegistration.showNotification === 'function') {
      await swRegistration.showNotification(title, {
        body,
        tag: resolvedTag,
        icon: resolvedIcon,
        badge: '/assets/notif-badge.png',
        requireInteraction: true,
        renotify: true,
        vibrate: LONG_ALERT_VIBRATION,
      } as NotificationOptions);
      return;
    }
    new Notification(title, {
      body,
      tag: resolvedTag,
      icon: resolvedIcon,
    });
  } catch {
    // fallback silently when restricted in embedded iframe
  }
}

