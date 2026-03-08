import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';
import { createCustomerService } from '../services/customer-service';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

function buildDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-customer-service-'));
  tempDirs.push(dir);
  const db = new Database(path.join(dir, 'app.db'));
  runMigrations(db, path.join(process.cwd(), 'src', 'main', 'db', 'migrations'));
  runSeeds(db);
  return db;
}

describe('customer service', () => {
  it('應可新增、查詢、編輯、刪除客戶', () => {
    const db = buildDb();
    const service = createCustomerService(db);

    try {
      const created = service.createCustomer({
        unifiedNo: '24536806',
        companyName: '測試股份有限公司',
        assigneeUser: '王小明',
        caseStatus: 'active',
        note: '首批客戶'
      });

      expect(created.id).toBeGreaterThan(0);

      const list = service.listCustomers({ keyword: '測試' });
      expect(list.total).toBe(1);
      expect(list.items[0].companyName).toBe('測試股份有限公司');

      const updated = service.updateCustomer(created.id, {
        unifiedNo: '24536806',
        companyName: '測試股份有限公司-更新',
        assigneeUser: '陳會計',
        caseStatus: 'active'
      });
      expect(updated.companyName).toBe('測試股份有限公司-更新');

      service.deleteCustomer(created.id);
      const deletedList = service.listCustomers({ keyword: '測試' });
      expect(deletedList.total).toBe(0);
    } finally {
      db.close();
    }
  });

  it('應驗證統一編號格式與唯一性', () => {
    const db = buildDb();
    const service = createCustomerService(db);

    try {
      expect(() =>
        service.createCustomer({
          unifiedNo: '12345678',
          companyName: '格式錯誤公司'
        })
      ).toThrow('統一編號格式不正確');

      service.createCustomer({
        unifiedNo: '24536806',
        companyName: '第一家公司'
      });

      expect(() =>
        service.createCustomer({
          unifiedNo: '24536806',
          companyName: '第二家公司'
        })
      ).toThrow('統一編號已存在');
    } finally {
      db.close();
    }
  });

  it('應可依承辦人與案件狀態篩選，並顯示標籤', () => {
    const db = buildDb();
    const service = createCustomerService(db);

    try {
      const c1 = service.createCustomer({
        unifiedNo: '24536806',
        companyName: '甲公司',
        assigneeUser: '王小明',
        caseStatus: 'active'
      });
      const c2 = service.createCustomer({
        unifiedNo: '97172128',
        companyName: '乙公司',
        assigneeUser: '李會計',
        caseStatus: 'closed'
      });

      db.prepare('INSERT INTO customer_tags (customer_id, tag_name) VALUES (?, ?)').run(c1.id, 'A級');
      db.prepare('INSERT INTO customer_tags (customer_id, tag_name) VALUES (?, ?)').run(c1.id, 'VIP');
      db.prepare('INSERT INTO customer_tags (customer_id, tag_name) VALUES (?, ?)').run(c2.id, '一般');

      const filtered = service.listCustomers({ assigneeUser: '王小明', caseStatus: 'active' });
      expect(filtered.total).toBe(1);
      expect(filtered.items[0].tags).toContain('VIP');

      const options = service.getFilterOptions();
      expect(options.assignees.length).toBeGreaterThanOrEqual(2);
      expect(options.caseStatuses).toContain('active');
    } finally {
      db.close();
    }
  });
});
