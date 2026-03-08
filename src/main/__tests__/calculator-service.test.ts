import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';
import { runSeeds } from '../db/seeder';
import { createCalculatorService } from '../services/calculator-service';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-calc-'));
  tempDirs.push(dir);
  const db = new Database(path.join(dir, 'app.db'));
  runMigrations(db, path.join(process.cwd(), 'src', 'main', 'db', 'migrations'));
  runSeeds(db);

  const service = createCalculatorService(db, {
    exportDir: path.join(dir, 'exports')
  });

  return { db, service, dir };
}

describe('calculator service', () => {
  it('應讀取 rulesets 規則並寫入 calculation_history', () => {
    const { db, service } = setup();

    try {
      const result = service.calculate({
        calculatorType: 'labor_insurance',
        input: { monthlySalary: 40000 },
        executedBy: '測試員'
      });

      expect(result.rule.version).toBeGreaterThan(0);
      expect(result.rule.effectiveFrom).toBeTruthy();
      expect(result.finalResult).toBeTruthy();

      const count = db
        .prepare('SELECT COUNT(1) AS count FROM calculation_history WHERE calculation_type = ?')
        .get('labor_insurance') as { count: number };

      expect(count.count).toBe(1);
    } finally {
      db.close();
    }
  });

  it('應可儲存與列出常用計算範本', () => {
    const { db, service } = setup();

    try {
      const saved = service.saveTemplate({
        calculatorType: 'vat_basic',
        templateName: '常用-營業稅',
        input: {
          taxableSales: 200000,
          taxablePurchases: 100000
        }
      });

      expect(saved.id).toBeGreaterThan(0);

      const templates = service.listTemplates('vat_basic');
      expect(templates.length).toBeGreaterThanOrEqual(1);
      expect(templates[0].templateName).toContain('營業稅');
    } finally {
      db.close();
    }
  });

  it('規則缺失時要回傳可讀訊息', () => {
    const { db, service } = setup();

    try {
      db.prepare('UPDATE rulesets SET is_active = 0 WHERE rule_type = ?').run('calculator_rule');

      expect(() =>
        service.calculate({
          calculatorType: 'vat_basic',
          input: {
            taxableSales: 100000,
            taxablePurchases: 50000
          }
        })
      ).toThrow('找不到可用規則');
    } finally {
      db.close();
    }
  });

  it('應可匯出單次計算結果為 CSV', () => {
    const { db, service, dir } = setup();

    try {
      const calc = service.calculate({
        calculatorType: 'labor_pension',
        input: { monthlySalary: 42000 }
      });

      const exported = service.exportCalculationToCsv(calc.historyId);
      expect(exported.filePath.endsWith('.csv')).toBe(true);
      expect(fs.existsSync(exported.filePath)).toBe(true);
      expect(exported.filePath.startsWith(path.join(dir, 'exports'))).toBe(true);
    } finally {
      db.close();
    }
  });

  it('計算結果應附上可追溯依據來源與版本', () => {
    const { db, service } = setup();

    try {
      const result = service.calculate({
        calculatorType: 'vat_basic',
        input: {
          taxableSales: 300000,
          taxablePurchases: 120000
        }
      });

      expect(Array.isArray(result.references)).toBe(true);
      expect(result.references.length).toBeGreaterThan(0);
      expect(result.references[0].source).toContain('ruleset');
      expect(result.references[0].version).toBeGreaterThan(0);
    } finally {
      db.close();
    }
  });

  it('資料不足時金額異常提醒應回傳固定訊息，不可亂猜', () => {
    const { db, service } = setup();

    try {
      const result = service.calculate({
        calculatorType: 'vat_basic',
        input: {
          taxableSales: 100000,
          taxablePurchases: 50000
        }
      });

      expect(result.amountAlerts.length).toBe(1);
      expect(result.amountAlerts[0].message).toBe('資料不足，無法判定');
      expect(result.amountAlerts[0].source).toContain('amount_anomaly_rule');
    } finally {
      db.close();
    }
  });

  it('應提供稅務風險提示且每筆都含依據來源', () => {
    const { db, service } = setup();

    try {
      const result = service.calculate({
        calculatorType: 'vat_basic',
        input: {
          taxableSales: 100000,
          taxablePurchases: 95000
        }
      });

      expect(result.riskAlerts.length).toBeGreaterThan(0);
      for (const alert of result.riskAlerts) {
        expect(alert.source).toBeTruthy();
      }
    } finally {
      db.close();
    }
  });
});
