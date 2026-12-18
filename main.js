const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const path = require('path');
const zlib = require('zlib');

let mainWindow = null;
let tray = null;
let cursorInterval = null;
let uiohookModule = null;

let trayState = {
  remindersEnabled: true,
  muted: false
};

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

/**
 * Generates a crisp 32x32 RGBA PNG buffer of a vintage studio condenser mic
 * with amber studio accent and ON-AIR red LED dot for the system tray.
 */
function createMicTrayIcon() {
  const size = 32;
  const raw = Buffer.alloc(size * (1 + size * 4));

  const setPixel = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const rowStart = y * (1 + size * 4);
    const idx = rowStart + 1 + x * 4;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
    raw[idx + 3] = a;
  };

  for (let y = 0; y < size; y++) {
    raw[y * (1 + size * 4)] = 0; // filter type 0
    for (let x = 0; x < size; x++) {
      // Mic capsule head (top rounded capsule)
      const headDx = (x - 15.5) / 7.5;
      const headDy = (y - 11.5) / 7.5;
      const headDist = headDx * headDx + headDy * headDy;

      // Mic lower body
      const inBody = x >= 9 && x <= 22 && y >= 13 && y <= 24;
      // Mic stand stem + base
      const inStem = x >= 14 && x <= 17 && y >= 25 && y <= 27;
      const inBase = x >= 10 && x <= 21 && y >= 28 && y <= 29;

      if (headDist <= 1.0 && y <= 14) {
        if (headDist > 0.72) {
          setPixel(x, y, 17, 17, 17, 255); // #111111 outline
        } else if (y % 2 === 0 && x % 2 === 0) {
          setPixel(x, y, 180, 180, 188, 255); // grille mesh
        } else {
          setPixel(x, y, 228, 228, 231, 255); // #E4E4E7 brushed silver
        }
      } else if (inBody) {
        const isEdge = x === 9 || x === 22 || y === 24;
        if (isEdge) {
          setPixel(x, y, 17, 17, 17, 255);
        } else if (y === 14 || y === 15) {
          setPixel(x, y, 255, 183, 3, 255); // #FFB703 amber ring
        } else {
          setPixel(x, y, 24, 24, 27, 255); // #18181B matte charcoal
        }
      } else if (inStem || inBase) {
        setPixel(x, y, 17, 17, 17, 255);
      }
    }
  }

  // ON-AIR Red LED dot (#EF233C) on lower body
  for (let y = 18; y <= 20; y++) {
    for (let x = 14; x <= 16; x++) {
      setPixel(x, y, 239, 35, 60, 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = zlib.deflateSync(raw);

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[n] = c >>> 0;
  }

  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };

  const makeChunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);

  return nativeImage.createFromBuffer(png);
}

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();

  mainWindow = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  mainWindow.loadFile('index.html');

  // Stream cursor coordinates relative to overlay so eye tracking works over any app
  cursorInterval = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const pt = screen.getCursorScreenPoint();
    const bounds = mainWindow.getBounds();
    mainWindow.webContents.send('cursor-position', {
      x: pt.x - bounds.x,
      y: pt.y - bounds.y
    });
  }, 50);

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (cursorInterval) {
      clearInterval(cursorInterval);
      cursorInterval = null;
    }
  });
}

function buildTrayMenu() {
  const loginSettings = app.getLoginItemSettings();
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Trigger Stage Mode',
      click: () => mainWindow?.webContents.send('tray-action', 'stage_mode')
    },
    {
      label: 'Start Task Timer',
      click: () => mainWindow?.webContents.send('tray-action', 'start_task')
    },
    {
      label: 'Test Water Break (90m)',
      click: () => mainWindow?.webContents.send('tray-action', 'water_break')
    },
    {
      label: 'Test Stretch Break (2h)',
      click: () => mainWindow?.webContents.send('tray-action', 'stretch_break')
    },
    { type: 'separator' },
    {
      label: 'Smart Reminders (On/Off)',
      type: 'checkbox',
      checked: trayState.remindersEnabled,
      click: (item) => {
        trayState.remindersEnabled = item.checked;
        mainWindow?.webContents.send('tray-action', 'toggle_reminders', item.checked);
      }
    },
    {
      label: 'Mute / Unmute Chimes',
      type: 'checkbox',
      checked: trayState.muted,
      click: (item) => {
        trayState.muted = item.checked;
        mainWindow?.webContents.send('tray-action', 'toggle_mute', item.checked);
      }
    },
    { type: 'separator' },
    {
      label: 'Change Name',
      click: () => mainWindow?.webContents.send('tray-action', 'change_name')
    },
    {
      label: 'Replay Tutorial',
      click: () => mainWindow?.webContents.send('tray-action', 'replay_tutorial')
    },
    {
      label: 'Reset Position',
      click: () => mainWindow?.webContents.send('tray-action', 'reset_position')
    },
    {
      label: 'Launch on Startup',
      type: 'checkbox',
      checked: Boolean(loginSettings.openAtLogin),
      click: (item) => {
        const loginOpts = { openAtLogin: item.checked };
        if (process.platform === 'win32') {
          loginOpts.path = process.execPath;
        }
        app.setLoginItemSettings(loginOpts);
        buildTrayMenu();
      }
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit()
    }
  ]);

  tray?.setContextMenu(contextMenu);
}

function createTray() {
  let icon = createMicTrayIcon();
  if (process.platform === 'darwin') {
    icon = icon.resize({ width: 22, height: 22 });
  }
  tray = new Tray(icon);
  tray.setToolTip('Create Media Studio Companion');
  buildTrayMenu();
}

/**
 * Privacy-safe global typing activity detector.
 * Only detects that a keydown event happened (never reads or logs keycodes/characters).
 * Falls back gracefully to in-app typing detection if uiohook-napi is unavailable.
 */
function setupGlobalTypingDetector() {
  try {
    const { uIOhook } = require('uiohook-napi');
    uiohookModule = uIOhook;
    let lastEmit = 0;

    uIOhook.on('keydown', () => {
      const now = Date.now();
      if (now - lastEmit < 120) return;
      lastEmit = now;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('typing-activity');
      }
    });

    uIOhook.start();
  } catch {
    // Safe fallback: renderer still listens for in-app keydown events
    uiohookModule = null;
  }
}

ipcMain.on('set-ignore-mouse-events', (_event, ignore) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (ignore) {
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
  } else {
    mainWindow.setIgnoreMouseEvents(false);
  }
});

ipcMain.on('sync-settings', (_event, settings) => {
  if (!settings) return;
  if (typeof settings.remindersEnabled === 'boolean') {
    trayState.remindersEnabled = settings.remindersEnabled;
  }
  if (typeof settings.muted === 'boolean') {
    trayState.muted = settings.muted;
  }
  buildTrayMenu();
});

ipcMain.handle('get-screen-size', () => {
  const { workArea } = screen.getPrimaryDisplay();
  return { width: workArea.width, height: workArea.height };
});

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) {
    app.dock.hide();
  }
  createWindow();
  createTray();
  setupGlobalTypingDetector();

  screen.on('display-metrics-changed', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const { workArea } = screen.getPrimaryDisplay();
    mainWindow.setBounds(workArea);
    mainWindow.webContents.send('tray-action', 'screen_resized', {
      width: workArea.width,
      height: workArea.height
    });
  });
});

app.on('before-quit', () => {
  if (uiohookModule) {
    try {
      uiohookModule.stop();
    } catch {
      // Ignore shutdown errors
    }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
