const { app, BrowserWindow, utilityProcess, globalShortcut } = require('electron');
const path = require('path');
const http = require('http');
const fs   = require('fs');

let serverProcess = null;
let settingsPath   = null; // resolved once dataDir is known

function loadZoom() {
  try { return JSON.parse(fs.readFileSync(settingsPath, 'utf8')).zoomFactor ?? 0.8; }
  catch { return 0.8; }
}

function saveZoom(factor) {
  try { fs.writeFileSync(settingsPath, JSON.stringify({ zoomFactor: factor }), 'utf8'); }
  catch { /* non-critical */ }
}

function isBackendAlreadyRunning() {
  return new Promise((resolve) => {
    const req = http.request(
      { host: 'localhost', port: 8765, path: '/api/health', method: 'GET' },
      () => resolve(true)
    );
    req.on('error', () => resolve(false));
    req.setTimeout(500, () => { req.destroy(); resolve(false); });
    req.end();
  });
}

function waitForServer(maxAttempts = 30) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryConnect = () => {
      const req = http.request(
        { host: 'localhost', port: 8765, path: '/api/health', method: 'GET' },
        () => resolve()
      );
      req.on('error', () => {
        attempts++;
        if (attempts >= maxAttempts) {
          reject(new Error('Backend server failed to start'));
        } else {
          setTimeout(tryConnect, 500);
        }
      });
      req.end();
    };
    setTimeout(tryConnect, 200);
  });
}

async function startBackend() {
  // Prefer storing the DB next to the exe (truly portable).
  // electron-builder sets PORTABLE_EXECUTABLE_DIR for portable targets;
  // fall back to userData so dev / installer builds still work.
  const dataDir = process.env.PORTABLE_EXECUTABLE_DIR || app.getPath('userData');
  // Guarantee the directory exists before the backend process tries to write the DB.
  // app.getPath('userData') is not always pre-created on a fresh NSIS install.
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath  = path.join(dataDir, 'textile-pos.db');
  settingsPath  = path.join(dataDir, 'settings.json');

  const serverScript = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar.unpacked', 'backend', 'server.bundle.cjs')
    : path.join(__dirname, '..', 'backend', 'server.bundle.cjs');

  serverProcess = utilityProcess.fork(serverScript, [], {
    env: {
      ...process.env,
      DB_PATH: dbPath,
      PORT: '8765',
      NODE_ENV: 'production',
      RESOURCES_PATH: process.resourcesPath,
      // Allow the unpacked backend to resolve node_modules from inside the ASAR archive
      NODE_PATH: app.isPackaged
        ? path.join(process.resourcesPath, 'app.asar', 'node_modules')
        : '',
    },
    stdio: 'pipe',
  });

  serverProcess.stdout?.on('data', (d) => process.stdout.write('[backend] ' + d));
  serverProcess.stderr?.on('data', (d) => process.stderr.write('[backend] ' + d));

  await waitForServer();
}

async function createWindow() {
  const isDev = !app.isPackaged;

  // Resolve settings path immediately so zoom works before backend starts
  if (!settingsPath) settingsPath = path.join(app.getPath('userData'), 'settings.json');

  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Textile POS',
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.setZoomFactor(loadZoom());
  });

  const zoom = (delta) => {
    const current = mainWindow.webContents.getZoomFactor();
    const next = Math.min(2.0, Math.max(0.3, Math.round((current + delta) * 10) / 10));
    mainWindow.webContents.setZoomFactor(next);
    saveZoom(next);
  };

  globalShortcut.register('Control+=',       () => zoom(+0.1));
  globalShortcut.register('Control+Shift+=', () => zoom(+0.1));
  globalShortcut.register('Control+-',       () => zoom(-0.1));
  globalShortcut.register('Control+0',       () => { mainWindow.webContents.setZoomFactor(0.8); saveZoom(0.8); });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
    // Start the backend if it isn't already running (e.g. when using electron-only)
    isBackendAlreadyRunning().then((running) => {
      if (!running) startBackend().catch(err => console.error('Backend start failed:', err.message));
    });
  } else {
    // Show window immediately — React app polls /api/health and shows a loading state
    const indexHtml = path.join(app.getAppPath(), 'dist', 'index.html');
    mainWindow.loadFile(indexHtml);
    // Start backend in background — does not block window display
    startBackend().catch(err => console.error('Backend start failed:', err.message));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  globalShortcut.unregisterAll();
  if (serverProcess) serverProcess.kill();
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
