import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

describe('schema migration', () => {
  it('應建立第一版核心資料表', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-schema-'));
    tempDirs.push(dir);

    const migrationDir = path.join(process.cwd(), 'src', 'main', 'db', 'migrations');
    const db = new Database(path.join(dir, 'app.db'));

    try {
      runMigrations(db, migrationDir);

      const requiredTables = [
        'customers',
        'customer_tags',
        'filing_tasks',
        'calendar_events',
        'calculation_history',
        'rulesets',
        'documents',
        'report_exports',
        'app_settings'
      ];

      for (const tableName of requiredTables) {
        const found = db
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
          .get(tableName) as { name: string } | undefined;
        expect(found?.name).toBe(tableName);
      }
    } finally {
      db.close();
    }
  });
});
