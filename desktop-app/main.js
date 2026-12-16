const { app, BrowserWindow, Menu, Notification, Tray, ipcMain, session, shell } = require('electron');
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
let portalRendered = false;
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

function showOsNotification(title, body) {
  const cfg = readConfig();
  if (!cfg.notificationsOptIn) return;
  if (!Notification.isSupported()) return;
  const jpgPath = path.join(__dirname, 'assets', 'markit_logo.jpg');
  const notif = new Notification({
    title: String(title || 'MarkIt Alert'),
    body: String(body || ''),
    icon: fs.existsSync(jpgPath) ? jpgPath : undefined,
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
  if (!cfg.notificationsOptIn || !cfg.deviceId || !cfg.userId) return;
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
    const list = Array.isArray(data.notifications) ? data.notifications : [];
    for (const n of list) {
      if (!n.read && n.id && !alertedBgNotifIds.has(n.id)) {
        alertedBgNotifIds.add(n.id);
        if (alertedBgNotifIds.size > 200) {
          const first = alertedBgNotifIds.values().next().value;
          if (first) alertedBgNotifIds.delete(first);
        }
        showOsNotification(n.title || 'MarkIt School Alert', n.message || '');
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
  closeSplashAndRevealMain();
  const q = reason ? `?reason=${encodeURIComponent(reason)}` : '';
  mainWindow.loadFile(path.join(__dirname, 'offline.html'), { search: q ? q.slice(1) : '' }).catch(() => {});
}

function showOnboardingScreen() {
  portalRendered = false;
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (portalReadyTimer) {
    clearTimeout(portalReadyTimer);
    portalReadyTimer = null;
  }
  closeSplashAndRevealMain();
  mainWindow.loadFile(path.join(__dirname, 'onboarding.html')).catch(() => {
    loadTarget(readServerUrl());
  });
}

function checkPortalUsableContent(attemptsLeft) {
  if (!mainWindow || mainWindow.isDestroyed() || portalRendered) return;
  mainWindow.webContents
    .executeJavaScript(
      "(function(){var a=document.getElementById('app');return !!(a&&a.firstElementChild&&a.innerText.trim().length>4&&a.firstElementChild.getBoundingClientRect().height>0)})()",
      true
    )
    .then((ok) => {
      if (portalRendered) return;
      if (ok) {
        portalRendered = true;
        closeSplashAndRevealMain();
      } else if (attemptsLeft > 0) {
        setTimeout(() => checkPortalUsableContent(attemptsLeft - 1), 220);
      } else {
        showOfflineScreen('Portal did not finish rendering. Please verify your internet connection.');
      }
    })
    .catch(() => {
      if (attemptsLeft > 0) {
        setTimeout(() => checkPortalUsableContent(attemptsLeft - 1), 250);
      } else {
        showOfflineScreen('Unable to verify portal startup.');
      }
    });
}

function loadTarget(url) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  portalRendered = false;
  if (portalReadyTimer) clearTimeout(portalReadyTimer);
  portalReadyTimer = setTimeout(() => {
    if (!portalRendered) {
      showOfflineScreen('Connection timed out while opening MarkIt.');
    }
  }, 15000);
  mainWindow.loadURL(url).catch(() => {
    showOfflineScreen('Network error while connecting to portal.');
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

  const cfg = readConfig();
  if (!cfg.onboardingDone) {
    showOnboardingScreen();
  } else {
    const serverUrl = readServerUrl();
    loadTarget(serverUrl);
  }

  mainWindow.on('close', (event) => {
    const cfg = readConfig();
    if (!app.isQuitting && cfg.closeToTray && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.webContents.on('did-finish-load', () => {
    const currentUrl = mainWindow?.webContents.getURL() || '';
    if (currentUrl.startsWith('file://')) {
      closeSplashAndRevealMain();
    } else if (isTrustedOrigin(currentUrl)) {
      checkPortalUsableContent(45);
    }
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDesc) => {
    if (errorCode !== -3) {
      showOfflineScreen(`Could not load portal (${errorDesc || errorCode}).`);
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
          checked: Boolean(cfg.closeToTray),
          click: (item) => {
            writeConfig({ closeToTray: item.checked });
          },
        },
        {
          label: 'Desktop Notifications (Personal Device Opt-In)',
          type: 'checkbox',
          checked: Boolean(cfg.notificationsOptIn),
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
  if (!validateIpcSender(event)) return { closeToTray: false, notificationsOptIn: false };
  const cfg = readConfig();
  return {
    closeToTray: Boolean(cfg.closeToTray),
    notificationsOptIn: Boolean(cfg.notificationsOptIn),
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
  writeConfig({
    deviceId: String(payload.deviceId),
    userId: String(payload.userId),
    notifBaseUrl: candidateBase,
  });
  if (cfg.notificationsOptIn) {
    void pollBackgroundDeviceNotifications();
  }
});
ipcMain.handle('clear-device-notifications', (event) => {
  if (!validateIpcSender(event)) return;
  writeConfig({ deviceId: '', userId: '', notifBaseUrl: '' });
  alertedBgNotifIds.clear();
});
ipcMain.handle('show-notification', (event, payload) => {
  if (!validateIpcSender(event)) return;
  if (payload && payload.title) {
    showOsNotification(payload.title, payload.body || '');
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
  showOnboardingScreen();
});

app.whenReady().then(() => {
  app.setAppUserModelId('com.markit.campus.desktop');
  auditAndMigrateSavedUrls();
  configurePermissions();
  setupTray();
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
  if (process.platform !== 'darwin' && (!cfg.closeToTray || !tray)) {
    app.quit();
  }
});
