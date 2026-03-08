import Database from 'better-sqlite3';
import {
  createTaskCopyService,
  type CopyPreviousPeriodInput,
  type CopyPreviousPeriodResult
} from './task-copy-service';
import {
  getEffectiveTaskStatus,
  isUpcomingDue,
  type BaseTaskStatus,
  type EffectiveTaskStatus
} from '../utils/task-status';

export interface TaskInput {
  customerId: number;
  taskType: string;
  taxType?: string;
  periodYear: number;
  periodMonth: number;
  dueDate?: string;
  status: BaseTaskStatus;
  assigneeUser?: string;
  reminderDaysBefore?: number;
  note?: string;
}

export interface TaskFilters {
  customerId?: number;
  assigneeUser?: string;
  taxType?: string;
  periodYear?: number;
  periodMonth?: number;
  status?: EffectiveTaskStatus | BaseTaskStatus;
}

export interface TaskListItem {
  id: number;
  customerId: number;
  companyName: string;
  taskType: string;
  taxType: string | null;
  periodYear: number | null;
  periodMonth: number | null;
  dueDate: string | null;
  status: BaseTaskStatus;
  effectiveStatus: EffectiveTaskStatus;
  assigneeUser: string | null;
  reminderDaysBefore: number;
  completedAt: string | null;
  filedAt: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskListResult {
  items: TaskListItem[];
  total: number;
}

export interface TaskFilterOptions {
  assignees: string[];
  taxTypes: string[];
}

interface RuleTemplate {
  deadlineDay?: number;
  monthOffset?: number;
}

function sanitizeNullable(value?: string | null): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toDateString(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function validateTaskInput(input: TaskInput): void {
  if (!Number.isInteger(input.customerId) || input.customerId <= 0) {
    throw new Error('請選擇客戶');
  }
  if (!input.taskType?.trim()) {
    throw new Error('任務類型為必填欄位');
  }
  if (!Number.isInteger(input.periodYear) || input.periodYear < 1900 || input.periodYear > 2999) {
    throw new Error('期別年份格式不正確');
  }
  if (!Number.isInteger(input.periodMonth) || input.periodMonth < 1 || input.periodMonth > 12) {
    throw new Error('期別月份格式不正確');
  }
}

export function createTaskService(db: Database.Database) {
  const copyService = createTaskCopyService(db);

  const getDeadlineTemplate = (taxType: string | null): RuleTemplate | null => {
    const preferred = sanitizeNullable(taxType);

    const rows = db
      .prepare(
        `
        SELECT rule_name, content_json
        FROM rulesets
        WHERE rule_type = 'filing_deadline_template'
          AND is_active = 1
        ORDER BY CASE WHEN rule_name = ? THEN 0 WHEN rule_name = 'default' THEN 1 ELSE 2 END, version DESC
        `
      )
      .all(preferred ?? '') as Array<{ rule_name: string; content_json: string }>;

    if (rows.length === 0) {
      return null;
    }

    try {
      return JSON.parse(rows[0].content_json) as RuleTemplate;
    } catch (_error) {
      return null;
    }
  };

  const resolveDueDate = (
    taskType: string,
    taxType: string | null,
    periodYear: number,
    periodMonth: number,
    explicitDueDate?: string
  ): string | null => {
    if (explicitDueDate?.trim()) {
      return explicitDueDate.trim();
    }

    const template = getDeadlineTemplate(taxType);
    if (!template?.deadlineDay) {
      return null;
    }

    const monthOffset = template.monthOffset ?? 1;
    const base = new Date(periodYear, periodMonth - 1 + monthOffset, 1);
    const year = base.getFullYear();
    const month = base.getMonth() + 1;
    const day = Math.min(template.deadlineDay, lastDayOfMonth(year, month));

    void taskType;
    return toDateString(year, month, day);
  };

  const syncCalendarEvent = (taskId: number): void => {
    const task = db
      .prepare(
        `
        SELECT
          t.id,
          t.customer_id,
          t.task_type,
          t.tax_type,
          t.period_year,
          t.period_month,
          t.due_date,
          t.status,
          t.note,
          c.company_name
        FROM filing_tasks t
        JOIN customers c ON c.id = t.customer_id
        WHERE t.id = ?
        `
      )
      .get(taskId) as
      | {
          id: number;
          customer_id: number;
          task_type: string;
          tax_type: string | null;
          period_year: number | null;
          period_month: number | null;
          due_date: string | null;
          status: BaseTaskStatus;
          note: string | null;
          company_name: string;
        }
      | undefined;

    if (!task || !task.due_date) {
      db.prepare(`DELETE FROM calendar_events WHERE filing_task_id = ? AND event_type = 'filing_deadline'`).run(taskId);
      return;
    }

    const status = getEffectiveTaskStatus(task.status, task.due_date);
    const eventStatus = status === 'overdue' ? 'overdue' : status === 'filed' ? 'done' : 'scheduled';
    const title = `${task.company_name} ${task.tax_type ?? task.task_type} ${task.period_year ?? ''}/${String(
      task.period_month ?? ''
    ).padStart(2, '0')} 截止`;

    const startAt = `${task.due_date}T09:00:00`;
    const endAt = `${task.due_date}T18:00:00`;

    const existing = db
      .prepare(`SELECT id FROM calendar_events WHERE filing_task_id = ? AND event_type = 'filing_deadline' LIMIT 1`)
      .get(taskId) as { id: number } | undefined;

    if (existing) {
      db.prepare(
        `
        UPDATE calendar_events
        SET customer_id = ?, title = ?, start_at = ?, end_at = ?, status = ?, note = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        `
      ).run(task.customer_id, title, startAt, endAt, eventStatus, task.note, existing.id);
      return;
    }

    db.prepare(
      `
      INSERT INTO calendar_events (
        customer_id,
        filing_task_id,
        event_type,
        title,
        start_at,
        end_at,
        is_all_day,
        status,
        note,
        created_at,
        updated_at
      ) VALUES (?, ?, 'filing_deadline', ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `
    ).run(task.customer_id, taskId, title, startAt, endAt, eventStatus, task.note);
  };

  const mapTaskRow = (row: Record<string, unknown>): TaskListItem => {
    const status = row.status as BaseTaskStatus;
    const dueDate = (row.due_date as string | null) ?? null;

    return {
      id: row.id as number,
      customerId: row.customer_id as number,
      companyName: row.company_name as string,
      taskType: row.task_type as string,
      taxType: (row.tax_type as string | null) ?? null,
      periodYear: (row.period_year as number | null) ?? null,
      periodMonth: (row.period_month as number | null) ?? null,
      dueDate,
      status,
      effectiveStatus: getEffectiveTaskStatus(status, dueDate),
      assigneeUser: (row.assignee_user as string | null) ?? null,
      reminderDaysBefore: (row.reminder_days_before as number) ?? 7,
      completedAt: (row.completed_at as string | null) ?? null,
      filedAt: (row.filed_at as string | null) ?? null,
      note: (row.note as string | null) ?? null,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string
    };
  };

  const listTasks = (filters: TaskFilters): TaskListResult => {
    const conditions: string[] = [];
    const params: Record<string, unknown> = {};

    if (filters.customerId) {
      conditions.push('t.customer_id = @customerId');
      params.customerId = filters.customerId;
    }
    if (filters.assigneeUser?.trim()) {
      conditions.push('t.assignee_user = @assigneeUser');
      params.assigneeUser = filters.assigneeUser.trim();
    }
    if (filters.taxType?.trim()) {
      conditions.push('t.tax_type = @taxType');
      params.taxType = filters.taxType.trim();
    }
    if (filters.periodYear) {
      conditions.push('t.period_year = @periodYear');
      params.periodYear = filters.periodYear;
    }
    if (filters.periodMonth) {
      conditions.push('t.period_month = @periodMonth');
      params.periodMonth = filters.periodMonth;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `
        SELECT t.*, c.company_name
        FROM filing_tasks t
        JOIN customers c ON c.id = t.customer_id
        ${whereClause}
        ORDER BY t.due_date IS NULL, t.due_date ASC, t.id DESC
        `
      )
      .all(params) as Record<string, unknown>[];

    let items = rows.map(mapTaskRow);

    if (filters.status) {
      items = items.filter((item) => {
        if (filters.status === 'overdue') {
          return item.effectiveStatus === 'overdue';
        }
        return item.status === filters.status;
      });
    }

    return { items, total: items.length };
  };

  const getTaskById = (id: number): TaskListItem => {
    const row = db
      .prepare(
        `
        SELECT t.*, c.company_name
        FROM filing_tasks t
        JOIN customers c ON c.id = t.customer_id
        WHERE t.id = ?
        `
      )
      .get(id) as Record<string, unknown> | undefined;

    if (!row) {
      throw new Error('找不到任務資料');
    }

    return mapTaskRow(row);
  };

  const createTask = (input: TaskInput): TaskListItem => {
    validateTaskInput(input);

    const dueDate = resolveDueDate(
      input.taskType,
      sanitizeNullable(input.taxType),
      input.periodYear,
      input.periodMonth,
      input.dueDate
    );

    const result = db
      .prepare(
        `
        INSERT INTO filing_tasks (
          customer_id,
          task_type,
          tax_type,
          period_year,
          period_month,
          due_date,
          status,
          assignee_user,
          reminder_days_before,
          note,
          created_at,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `
      )
      .run(
        input.customerId,
        input.taskType.trim(),
        sanitizeNullable(input.taxType),
        input.periodYear,
        input.periodMonth,
        dueDate,
        input.status,
        sanitizeNullable(input.assigneeUser),
        input.reminderDaysBefore ?? 7,
        sanitizeNullable(input.note)
      );

    const id = Number(result.lastInsertRowid);
    syncCalendarEvent(id);
    return getTaskById(id);
  };

  const updateTask = (id: number, input: TaskInput): TaskListItem => {
    validateTaskInput(input);

    const dueDate = resolveDueDate(
      input.taskType,
      sanitizeNullable(input.taxType),
      input.periodYear,
      input.periodMonth,
      input.dueDate
    );

    const completedAt = input.status === 'completed' ? "datetime('now', 'localtime')" : 'NULL';
    const filedAt = input.status === 'filed' ? "datetime('now', 'localtime')" : 'NULL';

    const sql = `
      UPDATE filing_tasks
      SET
        customer_id = ?,
        task_type = ?,
        tax_type = ?,
        period_year = ?,
        period_month = ?,
        due_date = ?,
        status = ?,
        assignee_user = ?,
        reminder_days_before = ?,
        completed_at = ${completedAt},
        filed_at = ${filedAt},
        note = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    const result = db.prepare(sql).run(
      input.customerId,
      input.taskType.trim(),
      sanitizeNullable(input.taxType),
      input.periodYear,
      input.periodMonth,
      dueDate,
      input.status,
      sanitizeNullable(input.assigneeUser),
      input.reminderDaysBefore ?? 7,
      sanitizeNullable(input.note),
      id
    );

    if (result.changes === 0) {
      throw new Error('找不到任務資料');
    }

    syncCalendarEvent(id);
    return getTaskById(id);
  };

  const deleteTask = (id: number): void => {
    db.prepare('DELETE FROM calendar_events WHERE filing_task_id = ?').run(id);
    const result = db.prepare('DELETE FROM filing_tasks WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new Error('找不到任務資料');
    }
  };

  const getTaskFilterOptions = (): TaskFilterOptions => {
    const assignees = db
      .prepare(
        "SELECT DISTINCT assignee_user FROM filing_tasks WHERE assignee_user IS NOT NULL AND assignee_user <> '' ORDER BY assignee_user"
      )
      .all() as Array<{ assignee_user: string }>;

    const taxTypes = db
      .prepare(
        "SELECT DISTINCT tax_type FROM filing_tasks WHERE tax_type IS NOT NULL AND tax_type <> '' ORDER BY tax_type"
      )
      .all() as Array<{ tax_type: string }>;

    return {
      assignees: assignees.map((row) => row.assignee_user),
      taxTypes: taxTypes.map((row) => row.tax_type)
    };
  };

  const listCalendarEventsByMonth = (year: number, month: number) => {
    const start = `${year}-${String(month).padStart(2, '0')}-01T00:00:00`;
    const endDate = new Date(year, month, 0);
    const end = `${year}-${String(month).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}T23:59:59`;

    const rows = db
      .prepare(
        `
        SELECT
          ce.id,
          ce.customer_id,
          ce.filing_task_id,
          ce.event_type,
          ce.title,
          ce.start_at,
          ce.end_at,
          ce.status,
          ce.note,
          c.company_name
        FROM calendar_events ce
        LEFT JOIN customers c ON c.id = ce.customer_id
        WHERE ce.start_at >= ? AND ce.start_at <= ?
        ORDER BY ce.start_at ASC
        `
      )
      .all(start, end) as Array<{
      id: number;
      customer_id: number | null;
      filing_task_id: number | null;
      event_type: string;
      title: string;
      start_at: string;
      end_at: string | null;
      status: string;
      note: string | null;
      company_name: string | null;
    }>;

    return rows.map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      filingTaskId: row.filing_task_id,
      eventType: row.event_type,
      title: row.title,
      startAt: row.start_at,
      endAt: row.end_at,
      status: row.status,
      note: row.note,
      companyName: row.company_name
    }));
  };

  const copyTasksFromPreviousPeriod = (input: CopyPreviousPeriodInput): CopyPreviousPeriodResult => {
    if (!Number.isInteger(input.targetYear) || input.targetYear < 1900 || input.targetYear > 2999) {
      throw new Error('目標年份格式不正確');
    }
    if (!Number.isInteger(input.targetMonth) || input.targetMonth < 1 || input.targetMonth > 12) {
      throw new Error('目標月份格式不正確');
    }

    const result = copyService.runCopy(input, (taskType, taxType, year, month) =>
      resolveDueDate(taskType, taxType, year, month)
    );

    // sync events for copied tasks
    const copiedTasks = db
      .prepare(
        `
        SELECT id
        FROM filing_tasks
        WHERE period_year = ? AND period_month = ?
          ${input.taxType?.trim() ? 'AND tax_type = ?' : ''}
        ORDER BY id DESC
        LIMIT ?
        `
      )
      .all(
        ...(input.taxType?.trim()
          ? [input.targetYear, input.targetMonth, input.taxType.trim(), result.createdCount]
          : [input.targetYear, input.targetMonth, result.createdCount])
      ) as Array<{ id: number }>;

    for (const row of copiedTasks) {
      syncCalendarEvent(row.id);
    }

    return result;
  };

  const countDueStats = (upcomingDays = 7): { overdueCount: number; upcomingCount: number } => {
    const rows = db
      .prepare(
        `
        SELECT status, due_date
        FROM filing_tasks
        `
      )
      .all() as Array<{ status: BaseTaskStatus; due_date: string | null }>;

    let overdueCount = 0;
    let upcomingCount = 0;

    for (const row of rows) {
      const effective = getEffectiveTaskStatus(row.status, row.due_date);
      if (effective === 'overdue') {
        overdueCount += 1;
      }
      if (isUpcomingDue(row.status, row.due_date, new Date(), upcomingDays)) {
        upcomingCount += 1;
      }
    }

    return { overdueCount, upcomingCount };
  };

  return {
    listTasks,
    createTask,
    updateTask,
    deleteTask,
    getTaskFilterOptions,
    listCalendarEventsByMonth,
    copyTasksFromPreviousPeriod,
    countDueStats
  };
}
