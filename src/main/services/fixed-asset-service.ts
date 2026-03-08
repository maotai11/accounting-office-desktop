import Database from 'better-sqlite3';

export interface FixedAssetInput {
  assetName: string;
  acquiredDate: string;
  originalCost: number;
  usefulYears: number;
  depreciationMethod: 'straight_line';
  note?: string;
}

export interface FixedAssetItem {
  id: number;
  assetName: string;
  acquiredDate: string;
  originalCost: number;
  usefulYears: number;
  depreciationMethod: 'straight_line';
  annualDepreciation: number;
  monthlyDepreciation: number;
  note: string | null;
  updatedAt: string;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeStraightLine(originalCost: number, usefulYears: number) {
  if (!Number.isFinite(originalCost) || originalCost <= 0) {
    throw new Error('原始成本必須大於 0');
  }
  if (!Number.isInteger(usefulYears) || usefulYears <= 0) {
    throw new Error('耐用年數必須為正整數');
  }

  const annual = round2(originalCost / usefulYears);
  const monthly = round2(annual / 12);
  return { annual, monthly };
}

export function createFixedAssetService(db: Database.Database) {
  const createAsset = (input: FixedAssetInput): FixedAssetItem => {
    if (!input.assetName?.trim()) {
      throw new Error('資產名稱為必填欄位');
    }
    if (!input.acquiredDate?.trim()) {
      throw new Error('取得日期為必填欄位');
    }
    if (input.depreciationMethod !== 'straight_line') {
      throw new Error('目前僅支援直線法');
    }

    const depreciation = computeStraightLine(input.originalCost, input.usefulYears);

    const result = db
      .prepare(
        `
        INSERT INTO fixed_assets (
          asset_name,
          acquired_date,
          original_cost,
          useful_years,
          depreciation_method,
          annual_depreciation,
          monthly_depreciation,
          note,
          created_at,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `
      )
      .run(
        input.assetName.trim(),
        input.acquiredDate.trim(),
        input.originalCost,
        input.usefulYears,
        input.depreciationMethod,
        depreciation.annual,
        depreciation.monthly,
        input.note?.trim() || null
      );

    return getAssetById(Number(result.lastInsertRowid));
  };

  const getAssetById = (id: number): FixedAssetItem => {
    const row = db
      .prepare(
        `
        SELECT id, asset_name, acquired_date, original_cost, useful_years,
               depreciation_method, annual_depreciation, monthly_depreciation,
               note, updated_at
        FROM fixed_assets
        WHERE id = ?
        `
      )
      .get(id) as
      | {
          id: number;
          asset_name: string;
          acquired_date: string;
          original_cost: number;
          useful_years: number;
          depreciation_method: 'straight_line';
          annual_depreciation: number;
          monthly_depreciation: number;
          note: string | null;
          updated_at: string;
        }
      | undefined;

    if (!row) {
      throw new Error('找不到固定資產資料');
    }

    return {
      id: row.id,
      assetName: row.asset_name,
      acquiredDate: row.acquired_date,
      originalCost: row.original_cost,
      usefulYears: row.useful_years,
      depreciationMethod: row.depreciation_method,
      annualDepreciation: row.annual_depreciation,
      monthlyDepreciation: row.monthly_depreciation,
      note: row.note,
      updatedAt: row.updated_at
    };
  };

  const listAssets = (): FixedAssetItem[] => {
    const rows = db
      .prepare(
        `
        SELECT id, asset_name, acquired_date, original_cost, useful_years,
               depreciation_method, annual_depreciation, monthly_depreciation,
               note, updated_at
        FROM fixed_assets
        ORDER BY acquired_date DESC, id DESC
        `
      )
      .all() as Array<{
      id: number;
      asset_name: string;
      acquired_date: string;
      original_cost: number;
      useful_years: number;
      depreciation_method: 'straight_line';
      annual_depreciation: number;
      monthly_depreciation: number;
      note: string | null;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      assetName: row.asset_name,
      acquiredDate: row.acquired_date,
      originalCost: row.original_cost,
      usefulYears: row.useful_years,
      depreciationMethod: row.depreciation_method,
      annualDepreciation: row.annual_depreciation,
      monthlyDepreciation: row.monthly_depreciation,
      note: row.note,
      updatedAt: row.updated_at
    }));
  };

  const deleteAsset = (id: number): void => {
    const result = db.prepare('DELETE FROM fixed_assets WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new Error('找不到固定資產資料');
    }
  };

  return {
    createAsset,
    listAssets,
    deleteAsset
  };
}
