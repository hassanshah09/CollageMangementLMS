const { app, BrowserWindow, Menu, Notification, Tray, ipcMain, nativeImage, session, shell } = require('electron');
app.commandLine.appendSwitch('disable-quic');
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_CLOUD_URL = 'https://collagemangementlms.65912.workers.dev';
const LOCAL_DEV_URL = 'http://127.0.0.1:3000';
const LEGACY_HOSTS = ['run.app', 'attandance.65912.workers.dev'];

let mainWindow = null;
let splashWindow = null;
let tray = null;
let bgPollTimer = null;
let portalReadyTimer = null;
let portalRendered = false, retryTimer = null;
const alertedBgNotifIds = new Set();

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    } else if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.focus();
    }
  });
}

function getConfigPath() {
  return path.join(app.getPath('userData'), 'markit-desktop-config.json');
}

function readConfig() {
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeConfig(patch) {
  const prev = readConfig();
  const next = { ...prev, ...patch };
  fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true });
  fs.writeFileSync(getConfigPath(), JSON.stringify(next, null, 2));
  return next;
}

function isLegacyPreviewUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return LEGACY_HOSTS.some(
      (suffix) => parsed.hostname === suffix || parsed.hostname.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

function auditAndMigrateSavedUrls() {
  const cfg = readConfig();
  const patch = {};
  if (cfg.serverUrl && isLegacyPreviewUrl(cfg.serverUrl)) {
    patch.serverUrl = DEFAULT_CLOUD_URL;
  }
  if (cfg.notifBaseUrl && isLegacyPreviewUrl(cfg.notifBaseUrl)) {
    patch.notifBaseUrl = DEFAULT_CLOUD_URL;
  }
  if (Object.keys(patch).length > 0) {
    writeConfig(patch);
  }
}

function isValidHttpUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost'));
  } catch {
    return false;
  }
}

function readServerUrl() {
  const parsed = readConfig();
  if (parsed.serverUrl && isValidHttpUrl(parsed.serverUrl) && !isLegacyPreviewUrl(parsed.serverUrl)) {
    return parsed.serverUrl.replace(/\/+$/, '');
  }
  return DEFAULT_CLOUD_URL;
}

function saveServerUrl(url) {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (!isValidHttpUrl(clean) || isLegacyPreviewUrl(clean)) return readServerUrl();
  writeConfig({ serverUrl: clean });
  return clean;
}

function isTrustedOrigin(targetUrl) {
  if (!targetUrl || typeof targetUrl !== 'string') return false;
  if (targetUrl.startsWith('file://')) return true;
  try {
    const target = new URL(targetUrl);
    const active = new URL(readServerUrl());
    return target.origin === active.origin;
  } catch {
    return false;
  }
}

function validateIpcSender(event) {
  const frameUrl = event?.senderFrame?.url || event?.sender?.getURL() || '';
  if (!frameUrl) return false;
  if (frameUrl.startsWith('file://')) {
    const expectedPrefix = `file://${path.resolve(__dirname).replace(/\\/g, '/')}`;
    const normalized = frameUrl.replace(/^file:\/\/\/([A-Za-z]:)/, 'file://$1');
    return normalized.includes(path.basename(__dirname)) || frameUrl.endsWith('/offline.html') || frameUrl.endsWith('/splash.html') || frameUrl.endsWith('/onboarding.html');
  }
  return isTrustedOrigin(frameUrl);
}

function resolveWindowIcon() {
  const icoPath = path.join(__dirname, 'assets', 'markit_logo.ico');
  const jpgPath = path.join(__dirname, 'assets', 'markit_logo.jpg');
  if (process.platform === 'win32' && fs.existsSync(icoPath)) return icoPath;
  if (fs.existsSync(jpgPath)) return jpgPath;
  return undefined;
}

let cachedLogoKey = '';
let cachedLogoImage = null;

async function resolveSchoolNotificationIcon(logoUrl, baseUrl) {
  const cfg = readConfig();
  const raw = String(logoUrl || cfg.schoolLogoUrl || '').trim();
  const fallbackPath = path.join(__dirname, 'assets', 'markit_logo.jpg');
  if (!raw || raw === '/assets/markit-logo.jpg') {
    return fs.existsSync(fallbackPath) ? fallbackPath : undefined;
  }
  const resolved = raw.startsWith('data:image/')
    ? raw
    : /^https?:\/\//i.test(raw)
    ? raw
    : `${String(baseUrl || readServerUrl()).replace(/\/+$/, '')}${raw.startsWith('/') ? '' : '/'}${raw}`;
  if (cachedLogoKey === resolved && cachedLogoImage && !cachedLogoImage.isEmpty()) {
    return cachedLogoImage;
  }
  try {
    if (resolved.startsWith('data:image/')) {
      const img = nativeImage.createFromDataURL(resolved);
      if (img && !img.isEmpty()) {
        cachedLogoKey = resolved;
        cachedLogoImage = img;
        return img;
      }
    } else if (isValidHttpUrl(resolved)) {
      const resp = await fetch(resolved);
      if (resp.ok) {
        const buf = Buffer.from(await resp.arrayBuffer());
        const img = nativeImage.createFromBuffer(buf);
        if (img && !img.isEmpty()) {
          cachedLogoKey = resolved;
          cachedLogoImage = img;
          return img;
        }
      }
    }
  } catch {
    // fallback to MarkIt icon
  }
  return fs.existsSync(fallbackPath) ? fallbackPath : undefined;
}

async function showOsNotification(title, body, iconUrl, tag) {
  const cfg = readConfig();
  if (cfg.notificationsOptIn === false) return;
  if (!Notification.isSupported()) return;
  if (tag && alertedBgNotifIds.has(tag)) return;
  if (tag) {
    alertedBgNotifIds.add(tag);
    if (alertedBgNotifIds.size > 300) {
      const first = alertedBgNotifIds.values().next().value;
      if (first) alertedBgNotifIds.delete(first);
    }
  }
  const resolvedIcon = await resolveSchoolNotificationIcon(iconUrl, cfg.notifBaseUrl || readServerUrl());
  const notif = new Notification({
    title: String(title || 'MarkIt Alert'),
    body: String(body || ''),
    icon: resolvedIcon,
    urgency: 'critical',
  });
  notif.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
  notif.show();
}

async function pollBackgroundDeviceNotifications() {
  const cfg = readConfig();
  if (cfg.notificationsOptIn === false || !cfg.deviceId || !cfg.userId) return;
  const activeUrl = readServerUrl();
  const baseUrl =
    cfg.notifBaseUrl && isTrustedOrigin(cfg.notifBaseUrl)
      ? cfg.notifBaseUrl.replace(/\/+$/, '')
      : activeUrl;
  try {
    const qs = `deviceId=${encodeURIComponent(cfg.deviceId)}&userId=${encodeURIComponent(cfg.userId)}`;
    const resp = await fetch(`${baseUrl}/api/device/notifications?${qs}`);
    if (!resp.ok) return;
    const data = await resp.json();
    if (!data || !data.authorized) return;
    if (String(data.activeUserId || '').toLowerCase() !== String(cfg.userId).toLowerCase()) return;
    if (data.schoolLogoUrl && data.schoolLogoUrl !== cfg.schoolLogoUrl) {
      writeConfig({ schoolLogoUrl: String(data.schoolLogoUrl) });
    }
    const iconForSchool = data.schoolLogoUrl || cfg.schoolLogoUrl || '';
    const list = Array.isArray(data.notifications) ? data.notifications : [];
    for (const n of list) {
      if (!n.read && n.id) {
        const tag = `markit-${cfg.userId}-${n.id}`;
        if (!alertedBgNotifIds.has(tag) && !alertedBgNotifIds.has(n.id)) {
          alertedBgNotifIds.add(n.id);
          await showOsNotification(
            n.title || `${data.schoolName || 'MarkIt'} Alert`,
            n.message || '',
            iconForSchool,
            tag
          );
        }
      }
    }
  } catch {
    // ignore transient offline polls
  }
}

function closeSplashAndRevealMain() {
  if (portalReadyTimer) {
    clearTimeout(portalReadyTimer);
    portalReadyTimer = null;
  }
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
  }
  splashWindow = null;
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
    mainWindow.show();
    mainWindow.focus();
  }
}

function showOfflineScreen(reason) {
  portalRendered = false;
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // Instead of hijacking the user with a configuration form, retry loading the portal
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadURL(readServerUrl()).catch(() => {});
    }
  }, 4000);
}

function loadTarget(url) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  portalRendered = false;
  mainWindow.loadURL(url).catch(() => {
    showOfflineScreen('Retrying connection to portal...');
  });
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 440,
    height: 360,
    frame: false,
    resizable: false,
    center: true,
    alwaysOnTop: false,
    backgroundColor: '#071947',
    icon: resolveWindowIcon(),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html')).catch(() => {});
}

function configurePermissions() {
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = ['notifications', 'media', 'fullscreen'];
    const url = webContents?.getURL() || '';
    callback(allowed.includes(permission) && isTrustedOrigin(url));
  });
}

function createWindow() {
  const iconPath = resolveWindowIcon();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: 'MarkIt Campus — Attendance Portal',
    icon: iconPath,
    backgroundColor: '#091d4a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  mainWindow.webContents.setUserAgent(mainWindow.webContents.getUserAgent()+' MarkItWindows/'+app.getVersion());
  const serverUrl = readServerUrl();
  loadTarget(serverUrl);

  mainWindow.on('close', (event) => {
    const cfg = readConfig();
    if (!app.isQuitting && cfg.closeToTray !== false && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.webContents.on('dom-ready', () => {
    closeSplashAndRevealMain();
  });

  mainWindow.webContents.on('did-finish-load', () => {
    closeSplashAndRevealMain();
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDesc, _url, isMainFrame) => {
    if (!isMainFrame) return;
    if (errorCode !== -3) {
      showOfflineScreen(`Retrying portal (${errorDesc || errorCode})...`);
    }
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (isTrustedOrigin(targetUrl)) return;
    event.preventDefault();
    try {
      const parsed = new URL(targetUrl);
      if (['https:', 'mailto:', 'tel:', 'whatsapp:'].includes(parsed.protocol)) {
        shell.openExternal(targetUrl);
      }
    } catch {
      // ignore invalid URL
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isTrustedOrigin(url)) return { action: 'allow' };
    try {
      const parsed = new URL(url);
      if (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'accounts.google.com' || parsed.hostname.endsWith('.firebaseapp.com'))
      ) {
        return { action: 'allow' };
      }
      if (['https:', 'mailto:', 'tel:', 'whatsapp:'].includes(parsed.protocol)) {
        shell.openExternal(url);
      }
    } catch {
      // ignore
    }
    return { action: 'deny' };
  });

  rebuildAppMenu();
}

function rebuildAppMenu() {
  const cfg = readConfig();
  const menu = Menu.buildFromTemplate([
    {
      label: 'MarkIt',
      submenu: [
        {
          label: 'Reload Portal',
          accelerator: 'CmdOrCtrl+R',
          click: () => loadTarget(readServerUrl()),
        },
        {
          label: 'Print Current Page',
          accelerator: 'CmdOrCtrl+P',
          click: () => mainWindow?.webContents.print(),
        },
        {
          label: 'Open Website in Browser',
          click: () => shell.openExternal(`${DEFAULT_CLOUD_URL}/`),
        },
        { type: 'separator' },
        {
          label: 'Use Production Portal (workers.dev)',
          click: () => {
            const next = saveServerUrl(DEFAULT_CLOUD_URL);
            loadTarget(next);
          },
        },
        {
          label: 'Use Local PC Server (127.0.0.1:3000)',
          click: () => {
            const next = saveServerUrl(LOCAL_DEV_URL);
            loadTarget(next);
          },
        },
        {
          label: 'Connection & Privacy Settings',
          click: () => showOfflineScreen(''),
        },
        {
          label: 'Desktop Usage & Internet Guide',
          click: () => showOnboardingScreen(),
        },
        { type: 'separator' },
        {
          label: 'Close Window to Tray',
          type: 'checkbox',
          checked: cfg.closeToTray !== false,
          click: (item) => {
            writeConfig({ closeToTray: item.checked });
          },
        },
        {
          label: 'Desktop Notifications (Background Alerts)',
          type: 'checkbox',
          checked: cfg.notificationsOptIn !== false,
          click: (item) => {
            writeConfig({ notificationsOptIn: item.checked });
          },
        },
        { type: 'separator' },
        {
          label: 'Quit MarkIt Campus',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.isQuitting = true;
            app.quit();
          },
        },
      ],
    },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Desktop Usage & Internet Guide',
          click: () => showOnboardingScreen(),
        },
        {
          label: 'Connection & Privacy Settings',
          click: () => showOfflineScreen(''),
        },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

function setupTray() {
  const iconPath = resolveWindowIcon();
  if (!iconPath) return;
  try {
    tray = new Tray(iconPath);
    tray.setToolTip('MarkIt Campus Desktop');
    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Open MarkIt Campus',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          } else {
            createWindow();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Quit MarkIt Campus',
        click: () => {
          app.isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch {
    tray = null;
  }
}

ipcMain.handle('get-server-url', (event) => {
  if (!validateIpcSender(event)) return DEFAULT_CLOUD_URL;
  return readServerUrl();
});
ipcMain.handle('set-server-url', (event, url) => {
  if (!validateIpcSender(event)) return readServerUrl();
  const saved = saveServerUrl(url);
  loadTarget(saved);
  return saved;
});
ipcMain.handle('retry-load', (event) => {
  if (!validateIpcSender(event)) return;
  loadTarget(readServerUrl());
});
ipcMain.handle('open-website', (event) => {
  if (!validateIpcSender(event)) return;
  shell.openExternal(`${DEFAULT_CLOUD_URL}/`);
});
ipcMain.handle('get-preferences', (event) => {
  if (!validateIpcSender(event)) return { closeToTray: true, notificationsOptIn: true };
  const cfg = readConfig();
  return {
    closeToTray: cfg.closeToTray !== false,
    notificationsOptIn: cfg.notificationsOptIn !== false,
  };
});
ipcMain.handle('set-preferences', (event, prefs) => {
  if (!validateIpcSender(event) || !prefs || typeof prefs !== 'object') return;
  const patch = {};
  if (typeof prefs.closeToTray === 'boolean') patch.closeToTray = prefs.closeToTray;
  if (typeof prefs.notificationsOptIn === 'boolean') patch.notificationsOptIn = prefs.notificationsOptIn;
  writeConfig(patch);
  rebuildAppMenu();
});
ipcMain.handle('register-device-notifications', (event, payload) => {
  if (!validateIpcSender(event)) return;
  if (!payload || !payload.deviceId || !payload.userId) return;
  const cfg = readConfig();
  const candidateBase =
    payload.apiBaseUrl && isTrustedOrigin(payload.apiBaseUrl)
      ? String(payload.apiBaseUrl).replace(/\/+$/, '')
      : readServerUrl();
  const nextLogo = typeof payload.schoolLogoUrl === 'string' ? payload.schoolLogoUrl.trim() : '';
  writeConfig({
    deviceId: String(payload.deviceId),
    userId: String(payload.userId),
    notifBaseUrl: candidateBase,
    ...(nextLogo ? { schoolLogoUrl: nextLogo } : {}),
  });
  if (cfg.notificationsOptIn !== false) {
    void pollBackgroundDeviceNotifications();
  }
});
ipcMain.handle('clear-device-notifications', (event) => {
  if (!validateIpcSender(event)) return;
  writeConfig({ deviceId: '', userId: '', notifBaseUrl: '', schoolLogoUrl: '' });
  cachedLogoKey = '';
  cachedLogoImage = null;
  alertedBgNotifIds.clear();
});
ipcMain.handle('show-notification', (event, payload) => {
  if (!validateIpcSender(event)) return;
  if (payload && payload.title) {
    void showOsNotification(payload.title, payload.body || '', payload.icon || '', payload.tag || '');
  }
});
ipcMain.handle('complete-onboarding', (event, skipNextTime) => {
  if (!validateIpcSender(event)) return;
  if (skipNextTime !== false) {
    writeConfig({ onboardingDone: true });
  }
  loadTarget(readServerUrl());
});
ipcMain.handle('open-onboarding', (event) => {
  if (!validateIpcSender(event)) return;
  loadTarget(readServerUrl());
});
ipcMain.handle('trigger-ota-update', async (event) => {
  if (!validateIpcSender(event)) return false;
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      await session.defaultSession.clearCache();
      mainWindow.webContents.reloadIgnoringCache();
      return true;
    } catch {
      mainWindow.webContents.reload();
      return true;
    }
  }
  return false;
});

app.whenReady().then(() => {
  app.setAppUserModelId('com.markit.campus.desktop');
  auditAndMigrateSavedUrls();
  configurePermissions();
  setupTray();
  require('./updates').startUpdates(app,DEFAULT_CLOUD_URL);
  createSplashWindow();
  createWindow();

  bgPollTimer = setInterval(() => {
    void pollBackgroundDeviceNotifications();
  }, 15000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow?.show();
  });
});

app.on('before-quit', () => {
  app.isQuitting = true;
  if (bgPollTimer) clearInterval(bgPollTimer);
  if (portalReadyTimer) clearTimeout(portalReadyTimer);
});

app.on('window-all-closed', () => {
  const cfg = readConfig();
  if (process.platform !== 'darwin' && (cfg.closeToTray === false || !tray)) {
    app.quit();
  }
});
