const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('markitDesktop', {
  platform: process.platform,
  getServerUrl: () => ipcRenderer.invoke('get-server-url'),
  setServerUrl: (url) => ipcRenderer.invoke('set-server-url', url),
  retryLoad: () => ipcRenderer.invoke('retry-load'),
  openWebsite: () => ipcRenderer.invoke('open-website'),
  getPreferences: () => ipcRenderer.invoke('get-preferences'),
  setPreferences: (prefs) => ipcRenderer.invoke('set-preferences', prefs),
  registerDeviceNotifications: (payload) => ipcRenderer.invoke('register-device-notifications', payload),
  clearDeviceNotifications: () => ipcRenderer.invoke('clear-device-notifications'),
  showNotification: (payload) => ipcRenderer.invoke('show-notification', payload),
  completeOnboarding: (skipNextTime) => ipcRenderer.invoke('complete-onboarding', skipNextTime),
  openOnboarding: () => ipcRenderer.invoke('open-onboarding'),
  triggerOtaUpdate: () => ipcRenderer.invoke('trigger-ota-update'),
});
