import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateByType,
  type CalculationOutput,
  type CalculatorType
} from './calculators/calculator-engine';

interface CalculatorRule {
  id: number;
  version: number;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  content: Record<string, unknown>;
}

interface CalculateRequest {
  calculatorType: CalculatorType;
  input: Record<string, unknown>;
  customerId?: number;
  filingTaskId?: number;
  executedBy?: string;
  note?: string;
}

interface CalculateResult {
  historyId: number;
  calculatorType: CalculatorType;
  inputSummary: Record<string, string | number>;
  details: Array<{ label: string; value: string | number }>;
  finalResult: Record<string, string | number>;
  rule: {
    version: number;
    effectiveFrom: string | null;
    effectiveTo: string | null;
  };
  references: Array<{
    resultKey: string;
    text: string;
    source: string;
    version: number;
  }>;
  amountAlerts: Array<{
    level: 'info' | 'warning';
    message: string;
    source: string;
    version: number | null;
  }>;
  riskAlerts: Array<{
    level: 'info' | 'warning';
    message: string;
    source: string;
    version: number | null;
  }>;
}

interface SaveTemplateRequest {
  calculatorType: CalculatorType;
  templateName: string;
  input: Record<string, unknown>;
}

interface CalculationTemplate {
  id: number;
  calculatorType: CalculatorType;
  templateName: string;
  input: Record<string, unknown>;
  updatedAt: string;
}

interface CalculationHistoryItem {
  id: number;
  calculatorType: string;
  ruleVersion: number | null;
  executedBy: string | null;
  createdAt: string;
}

interface ExportResult {
  filePath: string;
}

interface OptionalRule {
  id: number;
  version: number;
  content: Record<string, unknown>;
}

function safeJsonParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch (_error) {
    return fallback;
  }
}

function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function createCalculatorService(
  db: Database.Database,
  options: {
    exportDir: string;
  }
) {
  const getOptionalRule = (ruleType: string, ruleName: string): OptionalRule | null => {
    const row = db
      .prepare(
        `
        SELECT id, version, content_json
        FROM rulesets
        WHERE rule_type = ?
          AND rule_name = ?
          AND is_active = 1
          AND (effective_from IS NULL OR date(effective_from) <= date('now'))
          AND (effective_to IS NULL OR date(effective_to) >= date('now'))
        ORDER BY version DESC
        LIMIT 1
        `
      )
      .get(ruleType, ruleName) as
      | {
          id: number;
          version: number;
          content_json: string;
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      version: row.version,
      content: safeJsonParse<Record<string, unknown>>(row.content_json, {})
    };
  };

  const getRule = (calculatorType: CalculatorType): CalculatorRule => {
    const row = db
      .prepare(
        `
        SELECT id, version, effective_from, effective_to, content_json
        FROM rulesets
        WHERE rule_type = 'calculator_rule'
          AND rule_name = ?
          AND is_active = 1
          AND (effective_from IS NULL OR date(effective_from) <= date('now'))
          AND (effective_to IS NULL OR date(effective_to) >= date('now'))
        ORDER BY version DESC
        LIMIT 1
        `
      )
      .get(calculatorType) as
      | {
          id: number;
          version: number;
          effective_from: string | null;
          effective_to: string | null;
          content_json: string;
        }
      | undefined;

    if (!row) {
      throw new Error(`找不到可用規則：${calculatorType}`);
    }

    return {
      id: row.id,
      version: row.version,
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      content: safeJsonParse<Record<string, unknown>>(row.content_json, {})
    };
  };

  const getLawArticleVersion = (articleCode: string): number | null => {
    const row = db
      .prepare(
        `
        SELECT MAX(version) AS version
        FROM rulesets
        WHERE rule_type = 'law_article'
          AND rule_name = ?
          AND is_active = 1
        `
      )
      .get(articleCode) as { version: number | null };

    return row.version ?? null;
  };

  const buildReferences = (
    calculatorType: CalculatorType,
    output: CalculationOutput
  ): CalculateResult['references'] => {
    const refRule = getOptionalRule('calculation_reference', calculatorType);
    if (!refRule) {
      return [];
    }

    const mappings = Array.isArray(refRule.content.mappings)
      ? (refRule.content.mappings as Array<Record<string, unknown>>)
      : [];

    const references: CalculateResult['references'] = [];

    for (const mapping of mappings) {
      const resultKey = String(mapping.resultKey ?? '').trim();
      if (!resultKey || !(resultKey in output.finalResult)) {
        continue;
      }

      const articleCode = String(mapping.articleCode ?? '').trim();
      const articleVersion = articleCode ? getLawArticleVersion(articleCode) : null;
      const display = String(mapping.display ?? '').trim() || `${resultKey} 對應規則`;
      references.push({
        resultKey,
        text: articleVersion ? `${display}（法條 ${articleCode} v${articleVersion}）` : display,
        source: `ruleset:calculation_reference/${calculatorType}`,
        version: refRule.version
      });
    }

    return references;
  };

  const buildAmountAlerts = (
    calculatorType: CalculatorType,
    output: CalculationOutput
  ): CalculateResult['amountAlerts'] => {
    const anomalyRule = getOptionalRule('amount_anomaly_rule', calculatorType);
    if (!anomalyRule) {
      return [
        {
          level: 'info',
          message: '資料不足，無法判定',
          source: `ruleset:amount_anomaly_rule/${calculatorType}:missing`,
          version: null
        }
      ];
    }

    const metricKey = String(anomalyRule.content.metricKey ?? '').trim();
    const lookbackPeriods = Number(anomalyRule.content.lookbackPeriods ?? 3);
    const thresholdRatio = Number(anomalyRule.content.thresholdRatio ?? 0.3);
    const currentValue = Number(output.finalResult[metricKey]);

    if (!metricKey || !Number.isFinite(currentValue) || lookbackPeriods <= 0) {
      return [
        {
          level: 'info',
          message: '資料不足，無法判定',
          source: `ruleset:amount_anomaly_rule/${calculatorType}`,
          version: anomalyRule.version
        }
      ];
    }

    const rows = db
      .prepare(
        `
        SELECT output_json
        FROM calculation_history
        WHERE calculation_type = ?
        ORDER BY created_at DESC
        LIMIT ?
        `
      )
      .all(calculatorType, lookbackPeriods) as Array<{ output_json: string }>;

    const historyValues = rows
      .map((row) => safeJsonParse<CalculationOutput>(row.output_json, { inputSummary: {}, details: [], finalResult: {} }))
      .map((item) => Number(item.finalResult[metricKey]))
      .filter((value) => Number.isFinite(value));

    if (historyValues.length < lookbackPeriods) {
      return [
        {
          level: 'info',
          message: '資料不足，無法判定',
          source: `ruleset:amount_anomaly_rule/${calculatorType}`,
          version: anomalyRule.version
        }
      ];
    }

    const avg = historyValues.reduce((sum, value) => sum + value, 0) / historyValues.length;
    const base = Math.abs(avg) < 1 ? 1 : Math.abs(avg);
    const ratio = Math.abs(currentValue - avg) / base;

    if (ratio > thresholdRatio) {
      return [
        {
          level: 'warning',
          message: `${metricKey} 與近 ${lookbackPeriods} 期平均差異 ${(ratio * 100).toFixed(1)}%，超過門檻 ${(thresholdRatio * 100).toFixed(1)}%`,
          source: `ruleset:amount_anomaly_rule/${calculatorType}`,
          version: anomalyRule.version
        }
      ];
    }

    return [
      {
        level: 'info',
        message: `${metricKey} 未達異常門檻`,
        source: `ruleset:amount_anomaly_rule/${calculatorType}`,
        version: anomalyRule.version
      }
    ];
  };

  const buildRiskAlerts = (calculatorType: CalculatorType, input: Record<string, unknown>): CalculateResult['riskAlerts'] => {
    const riskRule = getOptionalRule('tax_risk_rule', calculatorType);
    if (!riskRule) {
      return [
        {
          level: 'info',
          message: '資料不足，無法判定',
          source: `ruleset:tax_risk_rule/${calculatorType}:missing`,
          version: null
        }
      ];
    }

    const checks = Array.isArray(riskRule.content.checks)
      ? (riskRule.content.checks as Array<Record<string, unknown>>)
      : [];

    const alerts: CalculateResult['riskAlerts'] = [];

    for (const check of checks) {
      const type = String(check.type ?? '').trim();
      const label = String(check.label ?? type).trim();

      if (type === 'missing_required') {
        const fields = Array.isArray(check.fields) ? (check.fields as string[]) : [];
        const missing = fields.filter((field) => {
          const value = input[field];
          return value === undefined || value === null || String(value).trim() === '';
        });
        if (missing.length > 0) {
          alerts.push({
            level: 'warning',
            message: `${label}：${missing.join('、')}`,
            source: `ruleset:tax_risk_rule/${calculatorType}`,
            version: riskRule.version
          });
        }
      }

      if (type === 'max_ratio') {
        const numerator = Number(input[String(check.numerator ?? '')]);
        const denominator = Number(input[String(check.denominator ?? '')]);
        const threshold = Number(check.threshold ?? 0);
        if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
          alerts.push({
            level: 'info',
            message: '資料不足，無法判定',
            source: `ruleset:tax_risk_rule/${calculatorType}`,
            version: riskRule.version
          });
          continue;
        }

        const ratio = numerator / denominator;
        if (ratio > threshold) {
          alerts.push({
            level: 'warning',
            message: `${label} ${ratio.toFixed(2)}，超過門檻 ${threshold.toFixed(2)}`,
            source: `ruleset:tax_risk_rule/${calculatorType}`,
            version: riskRule.version
          });
        }
      }
    }

    if (alerts.length === 0) {
      alerts.push({
        level: 'info',
        message: '未偵測到明確風險',
        source: `ruleset:tax_risk_rule/${calculatorType}`,
        version: riskRule.version
      });
    }

    return alerts;
  };

  const saveHistory = (
    calculatorType: CalculatorType,
    input: Record<string, unknown>,
    output: CalculationOutput,
    ruleId: number,
    customerId?: number,
    filingTaskId?: number,
    executedBy?: string,
    note?: string
  ) => {
    const result = db
      .prepare(
        `
        INSERT INTO calculation_history (
          customer_id,
          filing_task_id,
          ruleset_id,
          calculation_type,
          input_json,
          output_json,
          executed_by,
          note,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `
      )
      .run(
        customerId ?? null,
        filingTaskId ?? null,
        ruleId,
        calculatorType,
        JSON.stringify(input),
        JSON.stringify(output),
        executedBy ?? null,
        note ?? null
      );

    return Number(result.lastInsertRowid);
  };

  const calculate = (request: CalculateRequest): CalculateResult => {
    const rule = getRule(request.calculatorType);
    const output = calculateByType(request.calculatorType, request.input, rule.content);
    const references = buildReferences(request.calculatorType, output);
    const amountAlerts = buildAmountAlerts(request.calculatorType, output);
    const riskAlerts = buildRiskAlerts(request.calculatorType, request.input);

    const historyId = saveHistory(
      request.calculatorType,
      request.input,
      output,
      rule.id,
      request.customerId,
      request.filingTaskId,
      request.executedBy,
      request.note
    );

    return {
      historyId,
      calculatorType: request.calculatorType,
      inputSummary: output.inputSummary,
      details: output.details,
      finalResult: output.finalResult,
      rule: {
        version: rule.version,
        effectiveFrom: rule.effectiveFrom,
        effectiveTo: rule.effectiveTo
      },
      references,
      amountAlerts,
      riskAlerts
    };
  };

  const saveTemplate = (request: SaveTemplateRequest): CalculationTemplate => {
    if (!request.templateName.trim()) {
      throw new Error('範本名稱為必填欄位');
    }

    db.prepare(
      `
      INSERT INTO calculation_templates (
        calculator_type,
        template_name,
        input_json,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(calculator_type, template_name)
      DO UPDATE SET
        input_json = excluded.input_json,
        updated_at = CURRENT_TIMESTAMP
      `
    ).run(request.calculatorType, request.templateName.trim(), JSON.stringify(request.input));

    const row = db
      .prepare(
        `
        SELECT id, calculator_type, template_name, input_json, updated_at
        FROM calculation_templates
        WHERE calculator_type = ? AND template_name = ?
        LIMIT 1
        `
      )
      .get(request.calculatorType, request.templateName.trim()) as {
      id: number;
      calculator_type: CalculatorType;
      template_name: string;
      input_json: string;
      updated_at: string;
    };

    return {
      id: row.id,
      calculatorType: row.calculator_type,
      templateName: row.template_name,
      input: safeJsonParse<Record<string, unknown>>(row.input_json, {}),
      updatedAt: row.updated_at
    };
  };

  const listTemplates = (calculatorType: CalculatorType): CalculationTemplate[] => {
    const rows = db
      .prepare(
        `
        SELECT id, calculator_type, template_name, input_json, updated_at
        FROM calculation_templates
        WHERE calculator_type = ?
        ORDER BY updated_at DESC
        `
      )
      .all(calculatorType) as Array<{
      id: number;
      calculator_type: CalculatorType;
      template_name: string;
      input_json: string;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      calculatorType: row.calculator_type,
      templateName: row.template_name,
      input: safeJsonParse<Record<string, unknown>>(row.input_json, {}),
      updatedAt: row.updated_at
    }));
  };

  const listHistory = (calculatorType: CalculatorType, limit = 20): CalculationHistoryItem[] => {
    const rows = db
      .prepare(
        `
        SELECT h.id, h.calculation_type, h.executed_by, h.created_at, r.version
        FROM calculation_history h
        LEFT JOIN rulesets r ON r.id = h.ruleset_id
        WHERE h.calculation_type = ?
        ORDER BY h.created_at DESC
        LIMIT ?
        `
      )
      .all(calculatorType, limit) as Array<{
      id: number;
      calculation_type: string;
      executed_by: string | null;
      created_at: string;
      version: number | null;
    }>;

    return rows.map((row) => ({
      id: row.id,
      calculatorType: row.calculation_type,
      ruleVersion: row.version,
      executedBy: row.executed_by,
      createdAt: row.created_at
    }));
  };

  const exportCalculationToCsv = (historyId: number): ExportResult => {
    const row = db
      .prepare(
        `
        SELECT
          h.id,
          h.calculation_type,
          h.input_json,
          h.output_json,
          h.created_at,
          r.version,
          r.effective_from,
          r.effective_to
        FROM calculation_history h
        LEFT JOIN rulesets r ON r.id = h.ruleset_id
        WHERE h.id = ?
        LIMIT 1
        `
      )
      .get(historyId) as
      | {
          id: number;
          calculation_type: string;
          input_json: string;
          output_json: string;
          created_at: string;
          version: number | null;
          effective_from: string | null;
          effective_to: string | null;
        }
      | undefined;

    if (!row) {
      throw new Error('找不到計算歷程，無法匯出');
    }

    const output = safeJsonParse<CalculationOutput>(row.output_json, {
      inputSummary: {},
      details: [],
      finalResult: {}
    });

    fs.mkdirSync(options.exportDir, { recursive: true });
    const fileName = `calculation_${row.calculation_type}_${historyId}.csv`;
    const filePath = path.join(options.exportDir, fileName);

    const lines: string[] = [];
    lines.push([csvEscape('欄位'), csvEscape('值')].join(','));
    lines.push([csvEscape('計算器類型'), csvEscape(row.calculation_type)].join(','));
    lines.push([csvEscape('規則版本'), csvEscape(row.version ?? '-')].join(','));
    lines.push([csvEscape('規則生效起'), csvEscape(row.effective_from ?? '-')].join(','));
    lines.push([csvEscape('規則生效迄'), csvEscape(row.effective_to ?? '-')].join(','));
    lines.push([csvEscape('計算時間'), csvEscape(row.created_at)].join(','));

    for (const [label, value] of Object.entries(output.inputSummary)) {
      lines.push([csvEscape(`輸入-${label}`), csvEscape(value)].join(','));
    }

    for (const detail of output.details) {
      lines.push([csvEscape(`明細-${detail.label}`), csvEscape(detail.value)].join(','));
    }

    for (const [label, value] of Object.entries(output.finalResult)) {
      lines.push([csvEscape(`結果-${label}`), csvEscape(value)].join(','));
    }

    fs.writeFileSync(filePath, lines.join('\n'), 'utf8');

    db.prepare(
      `
      INSERT INTO report_exports (
        report_type,
        file_path,
        status,
        note,
        created_at
      ) VALUES ('calculation_csv', ?, 'completed', ?, CURRENT_TIMESTAMP)
      `
    ).run(filePath, `history_id=${historyId}`);

    return { filePath };
  };

  return {
    calculate,
    saveTemplate,
    listTemplates,
    listHistory,
    exportCalculationToCsv
  };
}
