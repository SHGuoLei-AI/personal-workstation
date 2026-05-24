import * as electron from 'electron';
import path from 'path';
import { IPC } from '../shared/ipc-channels';
import { registerPaHandlers } from './ipc/pa-handlers';
import { registerAgentHandlers } from './ipc/agent-handlers';
import { registerBridgeHandlers } from './ipc/bridge-handlers';
import { registerMailHandlers, initMailService } from './ipc/mail-handlers';
import { registerSettingsHandlers } from './ipc/settings-handlers';
import { registerCalendarHandlers } from './ipc/calendar-handlers';
import { registerHealthHandlers } from './ipc/health-handlers';

let mainWindow: electron.BrowserWindow | null = null;

function createWindow() {
  mainWindow = new electron.BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'HelixPeak 郭磊的个人工作台',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

electron.app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();

  electron.app.on('activate', () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

electron.app.on('window-all-closed', () => {
  electron.app.quit();
});

function registerIpcHandlers() {
  // Ping
  electron.ipcMain.handle(IPC.APP_PING, () => ({ status: 'ok', time: Date.now() }));

  // Mail service
  initMailService();

  // Health check handlers
  registerHealthHandlers();

  // PA handlers
  registerPaHandlers();

  // Mail handlers
  registerMailHandlers();

  // Agent handlers (stub for Phase 3)
  registerAgentHandlers();

  // Bridge handlers
  registerBridgeHandlers();

  // Settings handlers
  registerSettingsHandlers();

  // Calendar handlers
  registerCalendarHandlers();
}
