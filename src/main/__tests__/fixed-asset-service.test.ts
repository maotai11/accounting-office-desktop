import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';
import { createFixedAssetService } from '../services/fixed-asset-service';

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
  tempDirs.length = 0;
});

describe('fixed asset service', () => {
  it('應可新增資產並計算直線折舊', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-asset-'));
    tempDirs.push(dir);
    const db = new Database(path.join(dir, 'app.db'));
    runMigrations(db, path.join(process.cwd(), 'src', 'main', 'db', 'migrations'));
    runSeeds(db);

    const service = createFixedAssetService(db);

    try {
      const item = service.createAsset({
        assetName: '筆記型電腦',
        acquiredDate: '2026-01-01',
        originalCost: 60000,
        usefulYears: 5,
        depreciationMethod: 'straight_line'
      });

      expect(item.annualDepreciation).toBe(12000);
      expect(item.monthlyDepreciation).toBe(1000);
    } finally {
      db.close();
    }
  });
});
