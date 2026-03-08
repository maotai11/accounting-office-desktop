import { app } from 'electron';
import log from 'electron-log/main';
import fs from 'node:fs';
import path from 'node:path';
import { resolveAppDataPath } from './utils/user-data-path';

export function createLogger() {
  const logFilePath = resolveAppDataPath('logs/app.log', {
    envDir: process.env.ACCOUNTING_USER_DATA_DIR,
    fallbackDir: app.getPath('userData')
  });

  fs.mkdirSync(path.dirname(logFilePath), { recursive: true });

  log.initialize();
  log.transports.file.resolvePathFn = () => logFilePath;
  log.transports.file.level = 'info';
  log.transports.console.level = 'info';

  return log;
}
