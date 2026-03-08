import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';
import { createSystemMaintenanceService } from '../services/system-maintenance-service';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-maintain-'));
  tempDirs.push(dir);
  const db = new Database(path.join(dir, 'app.db'));
  runMigrations(db, path.join(process.cwd(), 'src', 'main', 'db', 'migrations'));
  runSeeds(db);
  const service = createSystemMaintenanceService(db);
  return { db, service, dir };
}

describe('system maintenance service', () => {
  it('應可依分類與關鍵字查詢 FAQ，並支援常見問題列表', () => {
    const { db, service } = setup();

    try {
      const categories = service.listFaqCategories();
      expect(categories.length).toBeGreaterThan(0);

      const faqList = service.listFaqArticles({ keyword: '營業稅', category: '申報規則' });
      expect(faqList.length).toBeGreaterThan(0);
      expect(faqList[0].question).toContain('營業稅');
      expect(faqList[0].source).toContain('faq_article');

      const common = service.listFaqArticles({ onlyCommon: true });
      expect(common.length).toBeGreaterThan(0);
    } finally {
      db.close();
    }
  });

  it('應可比較本地法規資料包版本差異並列出更新法條', () => {
    const { db, service, dir } = setup();

    try {
      const pkgPath = path.join(dir, 'rules-package.json');
      fs.writeFileSync(
        pkgPath,
        JSON.stringify(
          {
            packageVersion: '2026.03.1',
            lawArticles: [
              { articleCode: 'VAT-01', title: '營業稅稅率', version: 2 },
              { articleCode: 'WITHHOLD-01', title: '扣繳稅率級距', version: 1 }
            ]
          },
          null,
          2
        ),
        'utf8'
      );

      const diff = service.compareRegulationPackage(pkgPath);
      expect(diff.changedArticles.length).toBeGreaterThan(0);
      expect(diff.changedArticles[0].source).toContain('law_article');
    } finally {
      db.close();
    }
  });
});
