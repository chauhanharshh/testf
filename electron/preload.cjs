// Electron preload script — Hotels4U PMS desktop app
// Exposes a safe, minimal API surface to the renderer process via contextBridge.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  versions: process.versions,
});
