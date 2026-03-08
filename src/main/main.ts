import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { createDatabaseConnection } from './db/connection';
import { initializeDatabase } from './db/init';
import { registerIpcHandlers } from './ipc';
import { createLogger } from './logger';

let mainWindow: BrowserWindow | null = null;

// 防止多個視窗同時開啟
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  function createMainWindow(): void {
    mainWindow = new BrowserWindow({
      width: 1366,
      height: 860,
      minWidth: 1200,
      minHeight: 760,
      title: '會計事務所桌面系統',
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    });

    const devUrl = process.env.ELECTRON_RENDERER_URL;
    if (devUrl) {
      mainWindow.loadURL(devUrl);
      mainWindow.webContents.openDevTools({ mode: 'detach' });
    } else {
      mainWindow.loadFile(path.join(app.getAppPath(), 'dist-renderer', 'index.html'));
    }

    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  }

  app.whenReady().then(() => {
    const logger = createLogger();
    const { db, dbPath } = createDatabaseConnection();
    const { migrationDir, seededRulesetCount } = initializeDatabase(db);

    logger.info('資料庫初始化完成', { dbPath, migrationDir, seededRulesetCount });
    registerIpcHandlers({ dbPath, db });
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });

    app.on('before-quit', () => {
      db.close();
      logger.info('應用程式關閉，資料庫連線已關閉');
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
