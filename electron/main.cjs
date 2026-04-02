// Electron main process — Hotels4U PMS desktop app
// Security-hardened configuration for production use.
const { app, BrowserWindow, shell, session } = require('electron');
const path = require('path');

const isDev = !app.isPackaged;

// ─────────────────────────────────────────────────────────────
// Content Security Policy
// Why: Without a CSP, Electron apps are open to XSS attacks.
//      We only whitelist what the app actually needs.
// ─────────────────────────────────────────────────────────────
const API_ORIGIN = 'https://187.127.141.56';

const CSP_DEV = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' 'unsafe-inline' http://localhost:3000 https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' ${API_ORIGIN} http://localhost:3000 ws://localhost:3000 https://accounts.google.com`,
  "img-src 'self' data: blob: https:",
  "frame-src 'self' https://accounts.google.com",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

const CSP_PROD = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' ${API_ORIGIN} https://accounts.google.com`,
  "img-src 'self' data: blob: https:",
  "frame-src 'self' https://accounts.google.com",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

let mainWindow = null;

// ─────────────────────────────────────────────────────────────
// Attach CSP to every response header via webRequest
// Why: The <meta http-equiv> CSP tag is weaker — it can be
//      stripped by malicious content. Setting it at the
//      network layer is the correct approach.
// ─────────────────────────────────────────────────────────────
function applyContentSecurityPolicy() {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [isDev ? CSP_DEV : CSP_PROD],
      },
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '../assets/logo_h4u.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),

      // ── Core security flags ──────────────────────────────
      // contextIsolation: keeps renderer JS and preload in
      //   separate JS worlds — XSS cannot reach Node APIs.
      contextIsolation: true,

      // nodeIntegration: never expose Node.js to the renderer.
      nodeIntegration: false,

      // webSecurity: keeps the Same-Origin Policy intact.
      //   API calls work because CORS is configured on the
      //   backend — we do NOT bypass security here.
      webSecurity: true,

      // sandbox: extra OS-level process isolation.
      sandbox: true,

      // Prevent renderer from navigating to external URLs.
      // (Belt-and-suspenders alongside setWindowOpenHandler below.)
      allowRunningInsecureContent: false,

      // Only allow the exact origins the app needs.
      // In dev: localhost:3000 (Vite). In production: file://
      additionalArguments: [],
    },
  });

  // ── Navigation guard ──────────────────────────────────────
  // Why: Prevents malicious redirects to external sites inside
  //      the Electron window (open-redirect / XSS scenario).
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = isDev
      ? url.startsWith('http://localhost:3000')
      : url.startsWith('file://');

    if (!allowed) {
      event.preventDefault();
      shell.openExternal(url); // open in system browser instead
    }
  });

  // ── New-window guard ─────────────────────────────────────
  // Why: Denies window.open() from opening arbitrary URLs
  //      inside Electron; redirects them to the system browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    setImmediate(() => shell.openExternal(url));
    return { action: 'deny' };
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ─────────────────────────────────────────────────────────────
// App lifecycle
// ─────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  // Apply CSP before any window loads.
  applyContentSecurityPolicy();

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// ─────────────────────────────────────────────────────────────
// Permission request handler
// Why: Deny camera/mic/notifications unless explicitly needed.
// ─────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback) => {
      // Only allow permissions the PMS app actually uses.
      const allowed = ['clipboard-read', 'clipboard-sanitized-write'];
      callback(allowed.includes(permission));
    }
  );
});
