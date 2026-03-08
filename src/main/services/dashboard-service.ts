import Database from 'better-sqlite3';
import { createTaskService } from './task-service';

export interface DashboardRecentCustomer {
  id: number;
  companyName: string;
  unifiedNo: string | null;
  assigneeUser: string | null;
  createdAt: string;
}

export interface DashboardSummary {
  totalCustomers: number;
  activeCases: number;
  overdueTasks: number;
  upcomingDueTasks: number;
  recentCustomers: DashboardRecentCustomer[];
}

export function getDashboardSummary(db: Database.Database): DashboardSummary {
  const totalCustomersRow = db.prepare('SELECT COUNT(1) AS count FROM customers').get() as {
    count: number;
  };

  const activeCasesRow = db
    .prepare(
      `
      SELECT COUNT(1) AS count
      FROM customers
      WHERE case_status IN ('active', 'in_progress', '進行中')
      `
    )
    .get() as { count: number };

  const taskService = createTaskService(db);
  const dueStats = taskService.countDueStats(7);

  const recentCustomers = db
    .prepare(
      `
      SELECT
        id,
        company_name,
        unified_no,
        assignee_user,
        created_at
      FROM customers
      ORDER BY created_at DESC, id DESC
      LIMIT 5
      `
    )
    .all() as Array<{
    id: number;
    company_name: string;
    unified_no: string | null;
    assignee_user: string | null;
    created_at: string;
  }>;

  return {
    totalCustomers: totalCustomersRow.count,
    activeCases: activeCasesRow.count,
    overdueTasks: dueStats.overdueCount,
    upcomingDueTasks: dueStats.upcomingCount,
    recentCustomers: recentCustomers.map((item) => ({
      id: item.id,
      companyName: item.company_name,
      unifiedNo: item.unified_no,
      assigneeUser: item.assignee_user,
      createdAt: item.created_at
    }))
  };
}
