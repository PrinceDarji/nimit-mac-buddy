const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, powerMonitor } = require('electron');
const path = require('path');
const zlib = require('zlib');

let mainWindow = null;
let tray = null;
let cursorInterval = null;
let activityInterval = null;
let reminderInterval = null;
let uiohookModule = null;

const WATER_INTERVAL_MS = 60 * 60 * 1000;   // 60 minutes
const STRETCH_INTERVAL_MS = 90 * 60 * 1000; // 90 minutes
const SLEEP_THRESHOLD_SEC = 300;            // 5 minutes

let trayState = {
  remindersEnabled: true,
  muted: false
};

// Track active (non-sleeping) elapsed time in ms for unstoppable reminders
let waterActiveMs = 0;
let stretchActiveMs = 0;
let lastReminderCheckAt = Date.now();

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

/**
 * Generates a crisp 32x32 RGBA PNG tray icon matching the Create Media
 * monochrome chibi creator + red circular headphone ring (#E61E2A).
 */
function createMediaTrayIcon() {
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
    raw[y * (1 + size * 4)] = 0;
    for (let x = 0; x < size; x++) {
      // Head circle centered at (15.5, 14.5)
      const dx = x - 15.5;
      const dy = y - 14.5;
      const r2 = dx * dx + dy * dy;

      // Left & right headphone ear-cups
      const leftCup = (x - 5.5) * (x - 5.5) + (y - 15.5) * (y - 15.5);
      const rightCup = (x - 25.5) * (x - 25.5) + (y - 15.5) * (y - 15.5);

      // Hoodie shoulders
      const inHoodie = y >= 22 && y <= 29 && Math.abs(x - 15.5) <= 9.5;

      if (leftCup <= 20 || rightCup <= 20) {
        if (leftCup <= 7 || rightCup <= 7) {
          setPixel(x, y, 230, 30, 42, 255); // #E61E2A red circular ring
        } else {
          setPixel(x, y, 20, 20, 20, 255); // #141414 matte black cup
        }
      } else if (r2 <= 82) {
        if (r2 > 62) {
          setPixel(x, y, 17, 17, 17, 255); // #111111 outline
        } else if (y < 12 || (y < 15 && (x < 11 || x > 20))) {
          setPixel(x, y, 20, 20, 20, 255); // sleek dark parted hair
        } else {
          setPixel(x, y, 255, 255, 255, 255); // #FFFFFF pale face
        }
      } else if (inHoodie) {
        setPixel(x, y, 20, 20, 20, 255); // #141414 hoodie
      }
    }
  }

  // Minimalist dark eyes
  for (let y = 15; y <= 17; y++) {
    setPixel(12, y, 17, 17, 17, 255);
    setPixel(13, y, 17, 17, 17, 255);
    setPixel(18, y, 17, 17, 17, 255);
    setPixel(19, y, 17, 17, 17, 255);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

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

  // Guaranteed primary global activity driver via Electron's built-in powerMonitor
  activityInterval = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const idleSeconds = powerMonitor.getSystemIdleTime();
    mainWindow.webContents.send('activity-tick', { idleSeconds });
  }, 2000);

  // Unstoppable main-process 60m Water & 90m Stretch reminders using Date.now() deltas
  lastReminderCheckAt = Date.now();
  reminderInterval = setInterval(() => {
    const now = Date.now();
    const delta = Math.max(0, Math.min(60000, now - lastReminderCheckAt));
    lastReminderCheckAt = now;

    if (!trayState.remindersEnabled || !mainWindow || mainWindow.isDestroyed()) return;

    const idleSeconds = powerMonitor.getSystemIdleTime();
    if (idleSeconds >= SLEEP_THRESHOLD_SEC) {
      // Do not advance active-work reminder clocks while user is away/sleeping
      return;
    }

    waterActiveMs += delta;
    stretchActiveMs += delta;

    if (stretchActiveMs >= STRETCH_INTERVAL_MS) {
      stretchActiveMs = 0;
      mainWindow.webContents.send('trigger-reminder', { type: 'stretch' });
    } else if (waterActiveMs >= WATER_INTERVAL_MS) {
      waterActiveMs = 0;
      mainWindow.webContents.send('trigger-reminder', { type: 'water' });
    }
  }, 10000);

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (cursorInterval) clearInterval(cursorInterval);
    if (activityInterval) clearInterval(activityInterval);
    if (reminderInterval) clearInterval(reminderInterval);
    cursorInterval = null;
    activityInterval = null;
    reminderInterval = null;
  });
}

function buildTrayMenu() {
  const loginSettings = app.getLoginItemSettings();
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Start Task Timer',
      click: () => mainWindow?.webContents.send('tray-action', 'start_task')
    },
    {
      label: 'Test Water Break (60m)',
      click: () => {
        waterActiveMs = 0;
        mainWindow?.webContents.send('trigger-reminder', { type: 'water' });
      }
    },
    {
      label: 'Test Stretch Break (90m)',
      click: () => {
        stretchActiveMs = 0;
        mainWindow?.webContents.send('trigger-reminder', { type: 'stretch' });
      }
    },
    { type: 'separator' },
    {
      label: 'Toggle Reminders',
      type: 'checkbox',
      checked: trayState.remindersEnabled,
      click: (item) => {
        trayState.remindersEnabled = item.checked;
        mainWindow?.webContents.send('tray-action', 'toggle_reminders', item.checked);
      }
    },
    {
      label: 'Mute Chimes',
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
  let icon = createMediaTrayIcon();
  if (process.platform === 'darwin') {
    icon = icon.resize({ width: 22, height: 22 });
  }
  tray = new Tray(icon);
  tray.setToolTip('Create Media Companion');
  buildTrayMenu();
}

/**
 * Optional supplementary global typing detector via uiohook-napi.
 * powerMonitor.getSystemIdleTime() remains the guaranteed primary driver.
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
