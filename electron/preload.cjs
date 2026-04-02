// Electron preload script — Hotels4U PMS desktop app
// Security: runs in a Node.js context ISOLATED from the renderer.
// contextBridge is the ONLY safe way to pass values to the renderer.
// Never expose ipcRenderer, require, or process directly.
'use strict';

const { contextBridge } = require('electron');

// Expose a minimal, read-only surface to the renderer.
// The renderer accesses this via window.electronAPI.
contextBridge.exposeInMainWorld('electronAPI', {
  // Let the renderer know it's running inside Electron so it can
  // switch to HashRouter (file:// protocol) instead of BrowserRouter.
  isElectron: true,

  // Safe read-only platform info — no security implications.
  platform: process.platform,
});
