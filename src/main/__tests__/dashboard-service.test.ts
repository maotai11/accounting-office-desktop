import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';
import { createCustomerService } from '../services/customer-service';
import { getDashboardSummary } from '../services/dashboard-service';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

describe('dashboard service', () => {
  it('應回傳儀表板摘要資訊', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-dashboard-'));
    tempDirs.push(dir);

    const db = new Database(path.join(dir, 'app.db'));
    runMigrations(db, path.join(process.cwd(), 'src', 'main', 'db', 'migrations'));
    runSeeds(db);

    const customerService = createCustomerService(db);

    try {
      const c1 = customerService.createCustomer({
        unifiedNo: '24536806',
        companyName: '甲公司',
        caseStatus: 'active'
      });
      const c2 = customerService.createCustomer({
        unifiedNo: '97172128',
        companyName: '乙公司',
        caseStatus: 'closed'
      });

      db.prepare(
        `INSERT INTO filing_tasks (
          customer_id, task_type, tax_type, period_year, period_month, due_date, status, assignee_user
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(c1.id, 'vat_filing', '營業稅', 2026, 1, '2025-01-01', 'pending', '王小明');

      db.prepare(
        `INSERT INTO filing_tasks (
          customer_id, task_type, tax_type, period_year, period_month, due_date, status, assignee_user
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(c2.id, 'vat_filing', '營業稅', 2026, 1, '2099-01-01', 'pending', '李會計');

      const summary = getDashboardSummary(db);

      expect(summary.totalCustomers).toBe(2);
      expect(summary.activeCases).toBe(1);
      expect(summary.overdueTasks).toBeGreaterThanOrEqual(1);
      expect(summary.recentCustomers.length).toBeGreaterThan(0);
    } finally {
      db.close();
    }
  });
});
