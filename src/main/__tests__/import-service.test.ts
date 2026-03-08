import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';
import { createImportService } from '../services/import-service';

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
  tempDirs.length = 0;
});

describe('import service', () => {
  it('應可批次匯入客戶 CSV 並回報錯誤列', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-import-'));
    tempDirs.push(dir);

    const db = new Database(path.join(dir, 'app.db'));
    runMigrations(db, path.join(process.cwd(), 'src', 'main', 'db', 'migrations'));
    runSeeds(db);

    const csvPath = path.join(dir, 'customers.csv');
    fs.writeFileSync(
      csvPath,
      [
        'unified_no,company_name,assignee_user,case_status',
        '24536806,甲公司,王小明,active',
        '12345678,格式錯誤公司,王小明,active'
      ].join('\n'),
      'utf8'
    );

    const service = createImportService(db);

    try {
      const result = service.importCustomersFromFile(csvPath);
      expect(result.successCount).toBe(1);
      expect(result.errorCount).toBe(1);
      expect(result.errors[0]).toContain('第 3 列');
    } finally {
      db.close();
    }
  });
});
