import { app } from 'electron';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { resolveAppDataPath } from '../utils/user-data-path';

export function createDatabaseConnection() {
  const dbPath = resolveAppDataPath(path.join('db', 'accounting.db'), {
    envDir: process.env.ACCOUNTING_USER_DATA_DIR,
    fallbackDir: app.getPath('userData')
  });

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  return { db, dbPath };
}
