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
  onCursorPosition: (callback) => {
    const handler = (_event, pos) => callback(pos);
    ipcRenderer.on('cursor-position', handler);
    return () => ipcRenderer.removeListener('cursor-position', handler);
  }
});
