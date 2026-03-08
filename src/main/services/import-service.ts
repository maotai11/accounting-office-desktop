import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { createCustomerService } from './customer-service';

interface ImportSummary {
  successCount: number;
  errorCount: number;
  errors: string[];
}

function readRows(filePath: string): Array<Record<string, unknown>> {
  if (!fs.existsSync(filePath)) {
    throw new Error('找不到匯入檔案');
  }

  const ext = path.extname(filePath).toLowerCase();
  if (!['.csv', '.xlsx', '.xls'].includes(ext)) {
    throw new Error('僅支援 CSV / Excel 檔案');
  }

  const workbook = XLSX.readFile(filePath, {
    raw: false,
    codepage: 65001
  });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) {
    throw new Error('匯入檔案沒有可讀取的工作表');
  }

  return XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
    defval: '',
    raw: false
  });
}

function getString(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value === undefined || value === null) {
    return '';
  }
  return String(value).trim();
}

export function createImportService(db: Database.Database) {
  const customerService = createCustomerService(db);

  const importCustomersFromFile = (filePath: string): ImportSummary => {
    const rows = readRows(filePath);
    const errors: string[] = [];
    let successCount = 0;

    rows.forEach((row, index) => {
      const lineNo = index + 2;
      try {
        const companyName = getString(row, 'company_name');
        if (!companyName) {
          throw new Error('company_name 為必填欄位');
        }

        customerService.createCustomer({
          unifiedNo: getString(row, 'unified_no') || undefined,
          companyName,
          shortName: getString(row, 'short_name') || undefined,
          ownerName: getString(row, 'owner_name') || undefined,
          contactName: getString(row, 'contact_name') || undefined,
          phone: getString(row, 'phone') || undefined,
          email: getString(row, 'email') || undefined,
          organizationType: getString(row, 'organization_type') || undefined,
          vatFilingType: getString(row, 'vat_filing_type') || undefined,
          taxRegime: getString(row, 'tax_regime') || undefined,
          assigneeUser: getString(row, 'assignee_user') || undefined,
          caseStatus: getString(row, 'case_status') || undefined,
          note: getString(row, 'note') || undefined
        });

        successCount += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : '未知錯誤';
        errors.push(`第 ${lineNo} 列：${message}`);
      }
    });

    return {
      successCount,
      errorCount: errors.length,
      errors
    };
  };

  const importGenericDataset = (payload: {
    datasetType: string;
    filePath: string;
  }): ImportSummary => {
    if (!payload.datasetType.trim()) {
      throw new Error('datasetType 為必填欄位');
    }

    const rows = readRows(payload.filePath);
    const insertStmt = db.prepare(
      `
      INSERT INTO import_datasets (
        dataset_type,
        source_file,
        row_index,
        row_json,
        status,
        message,
        created_at
      ) VALUES (?, ?, ?, ?, 'imported', NULL, CURRENT_TIMESTAMP)
      `
    );

    const transaction = db.transaction(() => {
      rows.forEach((row, index) => {
        insertStmt.run(payload.datasetType.trim(), payload.filePath, index + 2, JSON.stringify(row));
      });
    });

    transaction();

    return {
      successCount: rows.length,
      errorCount: 0,
      errors: []
    };
  };

  return {
    importCustomersFromFile,
    importGenericDataset
  };
}
