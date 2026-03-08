import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';
import { createTaskService } from '../services/task-service';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

function buildDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-task-service-'));
  tempDirs.push(dir);
  const db = new Database(path.join(dir, 'app.db'));
  runMigrations(db, path.join(process.cwd(), 'src', 'main', 'db', 'migrations'));
  runSeeds(db);
  return db;
}

describe('task service', () => {
  it('應可新增、編輯、刪除任務並同步行事曆事件', () => {
    const db = buildDb();

    db.prepare(
      `INSERT INTO customers (unified_no, company_name, assignee_user, case_status) VALUES (?, ?, ?, ?)`
    ).run('24536806', '甲公司', '王小明', 'active');

    const customer = db.prepare('SELECT id FROM customers LIMIT 1').get() as { id: number };
    const service = createTaskService(db);

    try {
      const created = service.createTask({
        customerId: customer.id,
        taskType: 'vat_filing',
        taxType: '營業稅',
        periodYear: 2026,
        periodMonth: 3,
        assigneeUser: '王小明',
        status: 'pending'
      });

      expect(created.id).toBeGreaterThan(0);
      expect(created.dueDate).toBeTruthy();

      const event = db
        .prepare('SELECT id FROM calendar_events WHERE filing_task_id = ?')
        .get(created.id) as { id: number } | undefined;
      expect(event?.id).toBeGreaterThan(0);

      const updated = service.updateTask(created.id, {
        customerId: customer.id,
        taskType: 'vat_filing',
        taxType: '營業稅',
        periodYear: 2026,
        periodMonth: 3,
        dueDate: '2026-03-20',
        assigneeUser: '王小明',
        status: 'in_progress'
      });

      expect(updated.status).toBe('in_progress');

      service.deleteTask(created.id);
      const deleted = db.prepare('SELECT id FROM filing_tasks WHERE id = ?').get(created.id);
      expect(deleted).toBeUndefined();
    } finally {
      db.close();
    }
  });

  it('應可依客戶/承辦人/稅目/月份篩選，並計算逾期狀態', () => {
    const db = buildDb();

    db.prepare(
      `INSERT INTO customers (unified_no, company_name, assignee_user, case_status) VALUES (?, ?, ?, ?), (?, ?, ?, ?)`
    ).run('24536806', '甲公司', '王小明', 'active', '97172128', '乙公司', '李會計', 'active');

    const customers = db.prepare('SELECT id, company_name FROM customers ORDER BY id').all() as Array<{
      id: number;
      company_name: string;
    }>;

    db.prepare(
      `INSERT INTO filing_tasks (customer_id, task_type, tax_type, period_year, period_month, due_date, status, assignee_user)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      customers[0].id,
      'vat_filing',
      '營業稅',
      2026,
      3,
      '2000-01-01',
      'pending',
      '王小明',
      customers[1].id,
      'income_tax',
      '營所稅',
      2026,
      3,
      '2099-01-01',
      'pending',
      '李會計'
    );

    const service = createTaskService(db);

    try {
      const result = service.listTasks({
        customerId: customers[0].id,
        assigneeUser: '王小明',
        taxType: '營業稅',
        periodYear: 2026,
        periodMonth: 3
      });

      expect(result.total).toBe(1);
      expect(result.items[0].effectiveStatus).toBe('overdue');
    } finally {
      db.close();
    }
  });

  it('應可複製上期任務到本期，且避免重複', () => {
    const db = buildDb();

    db.prepare(
      `INSERT INTO customers (unified_no, company_name, assignee_user, case_status) VALUES (?, ?, ?, ?)`
    ).run('24536806', '甲公司', '王小明', 'active');
    const customer = db.prepare('SELECT id FROM customers LIMIT 1').get() as { id: number };

    db.prepare(
      `INSERT INTO filing_tasks (customer_id, task_type, tax_type, period_year, period_month, due_date, status, assignee_user)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(customer.id, 'vat_filing', '營業稅', 2026, 2, '2026-02-15', 'filed', '王小明');

    const service = createTaskService(db);

    try {
      const copied1 = service.copyTasksFromPreviousPeriod({
        targetYear: 2026,
        targetMonth: 3,
        taxType: '營業稅'
      });
      expect(copied1.createdCount).toBe(1);

      const copied2 = service.copyTasksFromPreviousPeriod({
        targetYear: 2026,
        targetMonth: 3,
        taxType: '營業稅'
      });
      expect(copied2.createdCount).toBe(0);
    } finally {
      db.close();
    }
  });
});
