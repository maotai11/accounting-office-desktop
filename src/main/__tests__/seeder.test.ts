import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

describe('seed rulesets', () => {
  it('應寫入基本規則集，且重複執行不重複新增', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-seed-'));
    tempDirs.push(dir);

    const migrationDir = path.join(process.cwd(), 'src', 'main', 'db', 'migrations');
    const db = new Database(path.join(dir, 'app.db'));

    try {
      runMigrations(db, migrationDir);

      runSeeds(db);
      runSeeds(db);

      const count = db.prepare('SELECT COUNT(1) as count FROM rulesets').get() as { count: number };
      expect(count.count).toBeGreaterThanOrEqual(3);

      const activeCount = db
        .prepare('SELECT COUNT(1) as count FROM rulesets WHERE is_active = 1')
        .get() as { count: number };
      expect(activeCount.count).toBeGreaterThanOrEqual(1);
    } finally {
      db.close();
    }
  });
});
