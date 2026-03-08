import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

function sanitizeFolderName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim();
}

export function createDocumentService(db: Database.Database) {
  const createCustomerFolder = (payload: { customerId: number; baseDir: string }) => {
    const customer = db
      .prepare('SELECT company_name FROM customers WHERE id = ?')
      .get(payload.customerId) as { company_name: string } | undefined;

    if (!customer) {
      throw new Error('找不到客戶資料');
    }

    if (!payload.baseDir?.trim()) {
      throw new Error('請提供資料夾基底路徑');
    }

    const folderName = sanitizeFolderName(customer.company_name);
    const fullPath = path.join(payload.baseDir, folderName);
    fs.mkdirSync(fullPath, { recursive: true });

    return {
      folderPath: fullPath
    };
  };

  const addDocumentRecord = (payload: {
    customerId: number;
    documentType: string;
    filePath: string;
    note?: string;
  }) => {
    if (!payload.documentType?.trim()) {
      throw new Error('文件類型為必填欄位');
    }
    if (!payload.filePath?.trim()) {
      throw new Error('檔案路徑為必填欄位');
    }

    const result = db
      .prepare(
        `
        INSERT INTO documents (
          customer_id,
          filing_task_id,
          document_type,
          file_name,
          file_path,
          mime_type,
          file_size,
          file_hash,
          uploaded_by,
          note,
          created_at,
          updated_at
        ) VALUES (?, NULL, ?, ?, ?, NULL, NULL, NULL, NULL, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `
      )
      .run(
        payload.customerId,
        payload.documentType.trim(),
        path.basename(payload.filePath),
        payload.filePath,
        payload.note?.trim() || null
      );

    return {
      id: Number(result.lastInsertRowid)
    };
  };

  const listDocuments = (customerId?: number) => {
    const rows = db
      .prepare(
        `
        SELECT d.id, d.customer_id, c.company_name, d.document_type, d.file_name, d.file_path, d.note, d.updated_at
        FROM documents d
        LEFT JOIN customers c ON c.id = d.customer_id
        ${customerId ? 'WHERE d.customer_id = ?' : ''}
        ORDER BY d.updated_at DESC, d.id DESC
        `
      )
      .all(...(customerId ? [customerId] : [])) as Array<{
      id: number;
      customer_id: number | null;
      company_name: string | null;
      document_type: string;
      file_name: string;
      file_path: string;
      note: string | null;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      companyName: row.company_name,
      documentType: row.document_type,
      fileName: row.file_name,
      filePath: row.file_path,
      note: row.note,
      updatedAt: row.updated_at
    }));
  };

  return {
    createCustomerFolder,
    addDocumentRecord,
    listDocuments
  };
}
