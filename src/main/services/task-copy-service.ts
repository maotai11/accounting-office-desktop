import Database from 'better-sqlite3';

export interface CopyPreviousPeriodInput {
  targetYear: number;
  targetMonth: number;
  taxType?: string;
}

export interface CopyPreviousPeriodResult {
  createdCount: number;
  skippedCount: number;
}

interface SourceTaskRow {
  customer_id: number;
  task_type: string;
  tax_type: string | null;
  assignee_user: string | null;
  reminder_days_before: number;
  note: string | null;
}

export function createTaskCopyService(db: Database.Database) {
  const runCopy = (
    input: CopyPreviousPeriodInput,
    resolveDueDate: (taskType: string, taxType: string | null, year: number, month: number) => string | null
  ): CopyPreviousPeriodResult => {
    const sourceYear = input.targetMonth === 1 ? input.targetYear - 1 : input.targetYear;
    const sourceMonth = input.targetMonth === 1 ? 12 : input.targetMonth - 1;

    const conditions = ['period_year = @sourceYear', 'period_month = @sourceMonth'];
    const params: Record<string, unknown> = {
      sourceYear,
      sourceMonth
    };

    if (input.taxType?.trim()) {
      conditions.push('tax_type = @taxType');
      params.taxType = input.taxType.trim();
    }

    const rows = db
      .prepare(
        `
        SELECT customer_id, task_type, tax_type, assignee_user, reminder_days_before, note
        FROM filing_tasks
        WHERE ${conditions.join(' AND ')}
        `
      )
      .all(params) as SourceTaskRow[];

    let createdCount = 0;
    let skippedCount = 0;

    const existsStmt = db.prepare(
      `
      SELECT id
      FROM filing_tasks
      WHERE customer_id = ?
        AND task_type = ?
        AND COALESCE(tax_type, '') = COALESCE(?, '')
        AND period_year = ?
        AND period_month = ?
      LIMIT 1
      `
    );

    const insertStmt = db.prepare(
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
        completed_at,
        filed_at,
        note,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `
    );

    const transaction = db.transaction(() => {
      for (const row of rows) {
        const exists = existsStmt.get(
          row.customer_id,
          row.task_type,
          row.tax_type,
          input.targetYear,
          input.targetMonth
        ) as { id: number } | undefined;

        if (exists) {
          skippedCount += 1;
          continue;
        }

        const dueDate = resolveDueDate(row.task_type, row.tax_type, input.targetYear, input.targetMonth);

        insertStmt.run(
          row.customer_id,
          row.task_type,
          row.tax_type,
          input.targetYear,
          input.targetMonth,
          dueDate,
          'pending',
          row.assignee_user,
          row.reminder_days_before,
          row.note
        );
        createdCount += 1;
      }
    });

    transaction();

    return {
      createdCount,
      skippedCount
    };
  };

  return {
    runCopy
  };
}
