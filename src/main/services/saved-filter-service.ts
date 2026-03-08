import Database from 'better-sqlite3';

export function createSavedFilterService(db: Database.Database) {
  const listFilters = (moduleName: string) => {
    const rows = db
      .prepare(
        `
        SELECT id, filter_name, filter_json, updated_at
        FROM saved_filters
        WHERE module_name = ?
        ORDER BY updated_at DESC
        `
      )
      .all(moduleName) as Array<{
      id: number;
      filter_name: string;
      filter_json: string;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      filterName: row.filter_name,
      filter: JSON.parse(row.filter_json),
      updatedAt: row.updated_at
    }));
  };

  const saveFilter = (moduleName: string, filterName: string, filter: Record<string, unknown>) => {
    if (!filterName.trim()) {
      throw new Error('篩選名稱為必填欄位');
    }

    db.prepare(
      `
      INSERT INTO saved_filters (module_name, filter_name, filter_json, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(module_name, filter_name)
      DO UPDATE SET
        filter_json = excluded.filter_json,
        updated_at = CURRENT_TIMESTAMP
      `
    ).run(moduleName, filterName.trim(), JSON.stringify(filter));

    const row = db
      .prepare(
        `
        SELECT id, filter_name, filter_json, updated_at
        FROM saved_filters
        WHERE module_name = ? AND filter_name = ?
        `
      )
      .get(moduleName, filterName.trim()) as {
      id: number;
      filter_name: string;
      filter_json: string;
      updated_at: string;
    };

    return {
      id: row.id,
      filterName: row.filter_name,
      filter: JSON.parse(row.filter_json),
      updatedAt: row.updated_at
    };
  };

  const deleteFilter = (id: number) => {
    db.prepare('DELETE FROM saved_filters WHERE id = ?').run(id);
    return { success: true };
  };

  return {
    listFilters,
    saveFilter,
    deleteFilter
  };
}
