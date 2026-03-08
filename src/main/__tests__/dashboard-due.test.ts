import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';
import { createTaskService } from '../services/task-service';
import { getDashboardSummary } from '../services/dashboard-service';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

describe('dashboard due counts', () => {
  it('應顯示即將到期與逾期數量', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-dashboard-due-'));
    tempDirs.push(dir);

    const db = new Database(path.join(dir, 'app.db'));
    runMigrations(db, path.join(process.cwd(), 'src', 'main', 'db', 'migrations'));
    runSeeds(db);

    db.prepare(
      `INSERT INTO customers (unified_no, company_name, assignee_user, case_status) VALUES (?, ?, ?, ?)`
    ).run('24536806', '甲公司', '王小明', 'active');

    const customer = db.prepare('SELECT id FROM customers LIMIT 1').get() as { id: number };
    const taskService = createTaskService(db);

    try {
      taskService.createTask({
        customerId: customer.id,
        taskType: 'vat_filing',
        taxType: '營業稅',
        periodYear: 2026,
        periodMonth: 3,
        dueDate: '2000-01-01',
        status: 'pending'
      });

      const soon = new Date();
      soon.setDate(soon.getDate() + 2);
      const soonDate = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(
        soon.getDate()
      ).padStart(2, '0')}`;

      taskService.createTask({
        customerId: customer.id,
        taskType: 'vat_filing',
        taxType: '營業稅',
        periodYear: 2026,
        periodMonth: 4,
        dueDate: soonDate,
        status: 'in_progress'
      });

      const summary = getDashboardSummary(db);
      expect(summary.overdueTasks).toBeGreaterThanOrEqual(1);
      expect(summary.upcomingDueTasks).toBeGreaterThanOrEqual(1);
    } finally {
      db.close();
    }
  });
});
