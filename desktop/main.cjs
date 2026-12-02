// The portable Electron shell. It loads the exact same web build; offline,
// no network, no server, no Node in the renderer.
const { app, BrowserWindow, Menu, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// A small breadcrumb so a client that cannot open its window leaves a readable
// trace in resources/app/boot.log instead of disappearing silently.
try {
  fs.writeFileSync(path.join(__dirname, 'boot.log'), `boot ${new Date().toISOString()} electron=${process.versions.electron}\n`);
} catch {
  /* noop */
}

// Electron 33 crashes very early if its profile lives under a non-ASCII user
// name (common on Chinese Windows). Keep the portable profile beside the app,
// where the path is ASCII, and fall back to temp if the folder is read-only.
try {
  const exeDir = path.dirname(app.getPath('exe'));
  const portableData = path.join(exeDir, 'PelicanRoadData');
  fs.mkdirSync(portableData, { recursive: true });
  app.setPath('userData', portableData);
} catch {
  try {
    app.setPath('userData', path.join(app.getPath('temp'), 'PelicanRoadData'));
  } catch {
    /* noop */
  }
}

// The painted game is light enough without a compositor; disabling hardware
// acceleration keeps old Windows drivers and remote sessions from crashing.
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu');
app.disableHardwareAcceleration();
const boundsFile = () => path.join(app.getPath('userData'), 'window.json');
let win = null;

function readBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    if (b && b.width > 800 && b.height > 500) return b;
  } catch {
    /* first run */
  }
  return { width: 1280, height: 760 };
}

function log(msg) {
  try {
    fs.appendFileSync(path.join(__dirname, 'boot.log'), msg + '\n');
  } catch {
    /* noop */
  }
}

function createWindow() {
  log('createWindow');
  const b = readBounds();
  win = new BrowserWindow({
    width: b.width,
    height: b.height,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#0d121b',
    title: '鹈鹕再上路 · The Pelican, Back on the Road',
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'dist', 'index.html')).catch((err) => {
    try {
      fs.writeFileSync(path.join(app.getPath('userData'), 'load-error.log'), String(err && err.stack ? err.stack : err));
    } catch {
      /* noop */
    }
  });
  win.once('ready-to-show', () => {
    win.show();
    try {
      fs.appendFileSync(path.join(__dirname, 'boot.log'), 'ready-to-show\n');
    } catch {
      /* noop */
    }
  });
  setTimeout(() => {
    if (win && !win.isDestroyed() && !win.isVisible()) win.show();
  }, 3500);
  win.on('close', () => {
    try {
      const [width, height] = win.getSize();
      fs.writeFileSync(boundsFile(), JSON.stringify({ width, height }));
    } catch {
      /* noop */
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });
  win.webContents.on('render-process-gone', () => {
    if (win) win.reload();
  });
}

app.whenReady().then(() => {
  log('app.ready');
  try {
    createWindow();
  } catch (err) {
    log('createWindow error ' + String(err && err.stack ? err.stack : err));
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((err) => log('whenReady error ' + String(err && err.stack ? err.stack : err)));
app.on('gpu-process-crashed', () => log('gpu-process-crashed'));
app.on('render-process-gone', (_e, _wc, details) => log('render-process-gone ' + JSON.stringify(details)));
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
