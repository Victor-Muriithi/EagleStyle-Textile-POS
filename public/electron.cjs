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
    setTimeout(tryConnect, 800);
  });
}

async function startBackend() {
  // Prefer storing the DB next to the exe (truly portable).
  // electron-builder sets PORTABLE_EXECUTABLE_DIR for portable targets;
  // fall back to userData so dev / installer builds still work.
  const dataDir = process.env.PORTABLE_EXECUTABLE_DIR || app.getPath('userData');
  const dbPath  = path.join(dataDir, 'textile-pos.db');
  settingsPath  = path.join(dataDir, 'settings.json');

  const serverScript = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar', 'backend', 'server.js')
    : path.join(__dirname, '..', 'backend', 'server.js');

  serverProcess = utilityProcess.fork(serverScript, [], {
    env: {
      ...process.env,
      DB_PATH: dbPath,
      PORT: '8765',
      NODE_ENV: 'production',
      RESOURCES_PATH: process.resourcesPath,
    },
    stdio: 'pipe',
  });

  serverProcess.stdout?.on('data', (d) => process.stdout.write('[backend] ' + d));
  serverProcess.stderr?.on('data', (d) => process.stderr.write('[backend] ' + d));

  await waitForServer();
}

async function createWindow() {
  const isDev = !app.isPackaged;

  if (!isDev) {
    try {
      await startBackend();
    } catch (err) {
      console.error('Failed to start backend:', err.message);
    }
  }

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

  // In dev mode settingsPath isn't set yet — fall back to userData
  if (!settingsPath) settingsPath = path.join(app.getPath('userData'), 'settings.json');

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.setZoomFactor(loadZoom());
  });

  // Zoom shortcuts — Ctrl+= and Ctrl+Shift+= both map to "plus" on most keyboards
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
    // Dev: frontend dev server at 3000, backend at 8765 (started by npm run dev)
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    // Production: load built HTML directly (API calls go to http://localhost:8765/api)
    const indexHtml = path.join(process.resourcesPath, 'app.asar', 'dist', 'index.html');
    mainWindow.loadFile(indexHtml);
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
