const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('studioAPI', {
  setIgnoreMouseEvents: (ignore) => {
    ipcRenderer.send('set-ignore-mouse-events', Boolean(ignore));
  },
  syncSettings: (settings) => {
    ipcRenderer.send('sync-settings', settings);
  },
  getScreenSize: () => ipcRenderer.invoke('get-screen-size'),
  onTrayAction: (callback) => {
    const handler = (_event, action, payload) => callback(action, payload);
    ipcRenderer.on('tray-action', handler);
    return () => ipcRenderer.removeListener('tray-action', handler);
  },
  onTypingActivity: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('typing-activity', handler);
    return () => ipcRenderer.removeListener('typing-activity', handler);
  },
  onActivityTick: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('activity-tick', handler);
    return () => ipcRenderer.removeListener('activity-tick', handler);
  },
  onTriggerReminder: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('trigger-reminder', handler);
    return () => ipcRenderer.removeListener('trigger-reminder', handler);
  },
  onCursorPosition: (callback) => {
    const handler = (_event, pos) => callback(pos);
    ipcRenderer.on('cursor-position', handler);
    return () => ipcRenderer.removeListener('cursor-position', handler);
  }
});
