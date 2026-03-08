import Database from 'better-sqlite3';
import { isValidUnifiedNo } from '../utils/unified-no';

export interface CustomerUpsertInput {
  unifiedNo?: string;
  companyName?: string;
  shortName?: string;
  ownerName?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  organizationType?: string;
  vatFilingType?: string;
  taxRegime?: string;
  assigneeUser?: string;
  caseStatus?: string;
  note?: string;
}

export interface CustomerListFilters {
  keyword?: string;
  assigneeUser?: string;
  caseStatus?: string;
}

export interface CustomerListItem {
  id: number;
  unifiedNo: string | null;
  companyName: string;
  shortName: string | null;
  ownerName: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  organizationType: string | null;
  vatFilingType: string | null;
  taxRegime: string | null;
  assigneeUser: string | null;
  caseStatus: string;
  note: string | null;
  tags: string[];
  receivableAmount: number;
  receivedAmount: number;
  unreceivedAmount: number;
  dueDate: string | null;
  collectionStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerListResult {
  items: CustomerListItem[];
  total: number;
}

export interface CustomerFilterOptions {
  assignees: string[];
  caseStatuses: string[];
}

export function createCustomerService(db: Database.Database) {
  const mapCustomerRow = (row: Record<string, unknown>): CustomerListItem => {
    const tagsCsv = (row.tags_csv as string | null) ?? '';
    const receivableAmount = Number(row.receivable_amount ?? 0);
    const receivedAmount = Number(row.received_amount ?? 0);

    return {
      id: row.id as number,
      unifiedNo: (row.unified_no as string | null) ?? null,
      companyName: row.company_name as string,
      shortName: (row.short_name as string | null) ?? null,
      ownerName: (row.owner_name as string | null) ?? null,
      contactName: (row.contact_name as string | null) ?? null,
      phone: (row.phone as string | null) ?? null,
      email: (row.email as string | null) ?? null,
      organizationType: (row.organization_type as string | null) ?? null,
      vatFilingType: (row.vat_filing_type as string | null) ?? null,
      taxRegime: (row.tax_regime as string | null) ?? null,
      assigneeUser: (row.assignee_user as string | null) ?? null,
      caseStatus: row.case_status as string,
      note: (row.note as string | null) ?? null,
      tags: tagsCsv.length > 0 ? tagsCsv.split(',') : [],
      receivableAmount,
      receivedAmount,
      unreceivedAmount: receivableAmount - receivedAmount,
      dueDate: (row.due_date as string | null) ?? null,
      collectionStatus: (row.collection_status as string | null) ?? 'normal',
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string
    };
  };

  const sanitizeNullable = (value?: string): string | null => {
    if (value === undefined) {
      return null;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  };

  const normalizeAndValidate = (input: CustomerUpsertInput) => {
    const companyName = sanitizeNullable(input.companyName);
    if (!companyName) {
      throw new Error('公司名稱為必填欄位');
    }

    const unifiedNo = sanitizeNullable(input.unifiedNo);
    if (unifiedNo && !isValidUnifiedNo(unifiedNo)) {
      throw new Error('統一編號格式不正確');
    }

    return {
      unifiedNo,
      companyName,
      shortName: sanitizeNullable(input.shortName),
      ownerName: sanitizeNullable(input.ownerName),
      contactName: sanitizeNullable(input.contactName),
      phone: sanitizeNullable(input.phone),
      email: sanitizeNullable(input.email),
      organizationType: sanitizeNullable(input.organizationType),
      vatFilingType: sanitizeNullable(input.vatFilingType),
      taxRegime: sanitizeNullable(input.taxRegime),
      assigneeUser: sanitizeNullable(input.assigneeUser),
      caseStatus: sanitizeNullable(input.caseStatus) ?? 'active',
      note: sanitizeNullable(input.note)
    };
  };

  const baseSelect = `
    SELECT
      c.*,
      (
        SELECT GROUP_CONCAT(tag_name, ',')
        FROM customer_tags
        WHERE customer_id = c.id
      ) AS tags_csv,
      b.receivable_amount,
      b.received_amount,
      b.due_date,
      b.collection_status
    FROM customers c
    LEFT JOIN customer_billings b ON b.customer_id = c.id
  `;

  const getCustomerById = (id: number): CustomerListItem => {
    const row = db.prepare(`${baseSelect} WHERE c.id = ?`).get(id) as Record<string, unknown> | undefined;
    if (!row) {
      throw new Error('找不到客戶資料');
    }
    return mapCustomerRow(row);
  };

  const listCustomers = (filters: CustomerListFilters): CustomerListResult => {
    const conditions: string[] = [];
    const params: Record<string, unknown> = {};

    if (filters.keyword?.trim()) {
      conditions.push('(c.unified_no LIKE @keyword OR c.company_name LIKE @keyword)');
      params.keyword = `%${filters.keyword.trim()}%`;
    }
    if (filters.assigneeUser?.trim()) {
      conditions.push('c.assignee_user = @assigneeUser');
      params.assigneeUser = filters.assigneeUser.trim();
    }
    if (filters.caseStatus?.trim()) {
      conditions.push('c.case_status = @caseStatus');
      params.caseStatus = filters.caseStatus.trim();
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const items = db
      .prepare(`${baseSelect} ${whereClause} ORDER BY c.updated_at DESC, c.id DESC`)
      .all(params)
      .map((row) => mapCustomerRow(row as Record<string, unknown>));

    return { items, total: items.length };
  };

  const createCustomer = (input: CustomerUpsertInput): CustomerListItem => {
    const normalized = normalizeAndValidate(input);

    try {
      const result = db
        .prepare(
          `
          INSERT INTO customers (
            unified_no, company_name, short_name, owner_name, contact_name,
            phone, email, organization_type, vat_filing_type, tax_regime,
            assignee_user, case_status, note, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          `
        )
        .run(
          normalized.unifiedNo,
          normalized.companyName,
          normalized.shortName,
          normalized.ownerName,
          normalized.contactName,
          normalized.phone,
          normalized.email,
          normalized.organizationType,
          normalized.vatFilingType,
          normalized.taxRegime,
          normalized.assigneeUser,
          normalized.caseStatus,
          normalized.note
        );

      return getCustomerById(Number(result.lastInsertRowid));
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('idx_customers_unified_no_unique') ||
          error.message.includes('customers.unified_no'))
      ) {
        throw new Error('統一編號已存在');
      }
      throw error;
    }
  };

  const updateCustomer = (id: number, input: CustomerUpsertInput): CustomerListItem => {
    const normalized = normalizeAndValidate(input);

    try {
      const result = db
        .prepare(
          `
          UPDATE customers
          SET
            unified_no = ?, company_name = ?, short_name = ?, owner_name = ?, contact_name = ?,
            phone = ?, email = ?, organization_type = ?, vat_filing_type = ?, tax_regime = ?,
            assignee_user = ?, case_status = ?, note = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
          `
        )
        .run(
          normalized.unifiedNo,
          normalized.companyName,
          normalized.shortName,
          normalized.ownerName,
          normalized.contactName,
          normalized.phone,
          normalized.email,
          normalized.organizationType,
          normalized.vatFilingType,
          normalized.taxRegime,
          normalized.assigneeUser,
          normalized.caseStatus,
          normalized.note,
          id
        );

      if (result.changes === 0) {
        throw new Error('找不到客戶資料');
      }

      return getCustomerById(id);
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('idx_customers_unified_no_unique') ||
          error.message.includes('customers.unified_no'))
      ) {
        throw new Error('統一編號已存在');
      }
      throw error;
    }
  };

  const deleteCustomer = (id: number): void => {
    const result = db.prepare('DELETE FROM customers WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new Error('找不到客戶資料');
    }
  };

  const batchUpdateCustomers = (payload: {
    customerIds: number[];
    assigneeUser?: string;
    caseStatus?: string;
  }) => {
    if (!Array.isArray(payload.customerIds) || payload.customerIds.length === 0) {
      throw new Error('請先選擇要更新的客戶');
    }

    const assigneeUser = sanitizeNullable(payload.assigneeUser);
    const caseStatus = sanitizeNullable(payload.caseStatus);

    if (assigneeUser === null && caseStatus === null) {
      throw new Error('請至少提供一個要更新的欄位');
    }

    const placeholders = payload.customerIds.map(() => '?').join(',');
    db.prepare(
      `
      UPDATE customers
      SET
        assignee_user = COALESCE(?, assignee_user),
        case_status = COALESCE(?, case_status),
        updated_at = CURRENT_TIMESTAMP
      WHERE id IN (${placeholders})
      `
    ).run(assigneeUser, caseStatus, ...payload.customerIds);

    return {
      success: true,
      updatedCount: payload.customerIds.length
    };
  };

  const getFilterOptions = (): CustomerFilterOptions => {
    const assignees = db
      .prepare(
        "SELECT DISTINCT assignee_user FROM customers WHERE assignee_user IS NOT NULL AND assignee_user <> '' ORDER BY assignee_user"
      )
      .all() as Array<{ assignee_user: string }>;

    const caseStatuses = db
      .prepare(
        "SELECT DISTINCT case_status FROM customers WHERE case_status IS NOT NULL AND case_status <> '' ORDER BY case_status"
      )
      .all() as Array<{ case_status: string }>;

    return {
      assignees: assignees.map((item) => item.assignee_user),
      caseStatuses: caseStatuses.map((item) => item.case_status)
    };
  };

  return {
    listCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    batchUpdateCustomers,
    getFilterOptions
  };
}
