import Database from 'better-sqlite3';

interface RulesetSeed {
  ruleType: string;
  ruleName: string;
  version: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  content: Record<string, unknown>;
  isActive: number;
  note: string;
}

const defaultRulesetSeeds: RulesetSeed[] = [
  {
    ruleType: 'vat_filing',
    ruleName: 'default_monthly_deadline',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      filingCycle: 'monthly',
      deadlineDay: 15,
      fallbackToPreviousBusinessDay: true,
      reminderDaysBefore: [14, 7, 3, 1]
    },
    isActive: 1,
    note: '營業稅月申報預設規則'
  },
  {
    ruleType: 'vat_filing',
    ruleName: 'default_bimonthly_deadline',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      filingCycle: 'bimonthly',
      deadlineDay: 15,
      fallbackToPreviousBusinessDay: true,
      reminderDaysBefore: [14, 7, 3, 1]
    },
    isActive: 1,
    note: '營業稅雙月申報預設規則'
  },
  {
    ruleType: 'withholding_tax',
    ruleName: 'default_withholding_rule',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      filingFrequency: 'monthly',
      deadlineDay: 10,
      categories: ['薪資', '執行業務', '租賃']
    },
    isActive: 1,
    note: '扣繳申報預設規則'
  },
  {
    ruleType: 'task_reminder',
    ruleName: 'default_reminder_policy',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      schedule: [14, 7, 3, 1],
      overdueEscalationDays: 2,
      escalationTo: 'assignee'
    },
    isActive: 1,
    note: '任務提醒預設規則'
  },
  {
    ruleType: 'filing_deadline_template',
    ruleName: '營業稅',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      deadlineDay: 15,
      monthOffset: 1,
      description: '營業稅預設於次月 15 日'
    },
    isActive: 1,
    note: '法定期限模板：營業稅'
  },
  {
    ruleType: 'filing_deadline_template',
    ruleName: '營所稅',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      deadlineDay: 31,
      monthOffset: 4,
      description: '示意模板，可依實際法規調整'
    },
    isActive: 1,
    note: '法定期限模板：營所稅'
  },
  {
    ruleType: 'filing_deadline_template',
    ruleName: 'default',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      deadlineDay: 15,
      monthOffset: 1,
      description: '一般預設申報期限模板'
    },
    isActive: 1,
    note: '法定期限模板：預設'
  },
  {
    ruleType: 'calculator_rule',
    ruleName: 'labor_insurance',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      employeeRate: 0.11,
      employerRate: 0.07,
      laborInsuranceLevelCap: 45800
    },
    isActive: 1,
    note: '勞保計算規則 v1'
  },
  {
    ruleType: 'calculator_rule',
    ruleName: 'health_insurance',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      employeeRate: 0.0517,
      employerRate: 0.0774
    },
    isActive: 1,
    note: '健保計算規則 v1'
  },
  {
    ruleType: 'calculator_rule',
    ruleName: 'labor_pension',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      employerRate: 0.06
    },
    isActive: 1,
    note: '勞退計算規則 v1'
  },
  {
    ruleType: 'calculator_rule',
    ruleName: 'withholding_basic',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      exemption: 92000,
      brackets: [
        { upTo: 560000, rate: 0.05, quickDeduction: 0 },
        { upTo: 1260000, rate: 0.12, quickDeduction: 39200 },
        { upTo: 2520000, rate: 0.2, quickDeduction: 140000 },
        { upTo: 4720000, rate: 0.3, quickDeduction: 392000 },
        { upTo: 999999999, rate: 0.4, quickDeduction: 864000 }
      ]
    },
    isActive: 1,
    note: '薪資扣繳基礎規則 v1'
  },
  {
    ruleType: 'calculator_rule',
    ruleName: 'vat_basic',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      taxRate: 0.05
    },
    isActive: 1,
    note: '營業稅基本試算規則 v1'
  },
  {
    ruleType: 'law_article',
    ruleName: 'VAT-01',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      title: '營業稅一般稅率',
      summary: '一般稅額採 5% 稅率試算（示意版）'
    },
    isActive: 1,
    note: '法條資料包：營業稅稅率'
  },
  {
    ruleType: 'law_article',
    ruleName: 'VAT-02',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      title: '營業稅進銷項原則',
      summary: '應納稅額以銷項稅額扣減進項稅額計算（示意版）'
    },
    isActive: 1,
    note: '法條資料包：進銷項計算原則'
  },
  {
    ruleType: 'law_article',
    ruleName: 'WITHHOLD-01',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      title: '薪資扣繳級距',
      summary: '薪資扣繳採級距與速算扣除數（示意版）'
    },
    isActive: 1,
    note: '法條資料包：扣繳稅率級距'
  },
  {
    ruleType: 'faq_article',
    ruleName: 'faq_vat_deadline',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      category: '申報規則',
      question: '營業稅申報期限通常是何時？',
      answer: '基礎版預設次期 15 日前完成申報，實際請依最新公告。',
      keywords: ['營業稅', '申報', '期限', '15日'],
      isCommon: true,
      sourceRef: 'ruleset:filing_deadline_template/營業稅'
    },
    isActive: 1,
    note: 'FAQ：營業稅申報期限'
  },
  {
    ruleType: 'faq_article',
    ruleName: 'faq_vat_formula',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      category: '計算規則',
      question: '營業稅基本試算如何計算應納稅額？',
      answer: '應納(留抵)稅額 = 銷項稅額 - 進項稅額。',
      keywords: ['營業稅', '銷項', '進項', '應納'],
      isCommon: true,
      sourceRef: 'ruleset:calculator_rule/vat_basic'
    },
    isActive: 1,
    note: 'FAQ：營業稅公式'
  },
  {
    ruleType: 'faq_article',
    ruleName: 'faq_withholding_brackets',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      category: '申報規則',
      question: '薪資扣繳為何要設定免稅額與級距？',
      answer: '基礎版依規則集中的 exemption 與 brackets 進行試算。',
      keywords: ['扣繳', '免稅額', '級距', '薪資'],
      isCommon: false,
      sourceRef: 'ruleset:calculator_rule/withholding_basic'
    },
    isActive: 1,
    note: 'FAQ：扣繳級距'
  },
  {
    ruleType: 'calculation_reference',
    ruleName: 'vat_basic',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      mappings: [
        { resultKey: '銷項稅額', articleCode: 'VAT-01', display: '依 VAT-01 之稅率規則試算' },
        { resultKey: '進項稅額', articleCode: 'VAT-01', display: '依 VAT-01 之稅率規則試算' },
        { resultKey: '應納(留抵)稅額', articleCode: 'VAT-02', display: '依 VAT-02 之進銷項扣抵原則試算' }
      ]
    },
    isActive: 1,
    note: '計算結果法條對應：vat_basic'
  },
  {
    ruleType: 'calculation_reference',
    ruleName: 'withholding_basic',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      mappings: [
        { resultKey: '應扣繳稅額', articleCode: 'WITHHOLD-01', display: '依 WITHHOLD-01 之扣繳級距試算' }
      ]
    },
    isActive: 1,
    note: '計算結果法條對應：withholding_basic'
  },
  {
    ruleType: 'amount_anomaly_rule',
    ruleName: 'vat_basic',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      metricKey: '應納(留抵)稅額',
      lookbackPeriods: 3,
      thresholdRatio: 0.3
    },
    isActive: 1,
    note: '金額異常偵測：近 3 期平均差異超過 30%'
  },
  {
    ruleType: 'tax_risk_rule',
    ruleName: 'vat_basic',
    version: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    content: {
      checks: [
        {
          type: 'missing_required',
          label: '關鍵欄位缺漏',
          fields: ['taxableSales', 'taxablePurchases']
        },
        {
          type: 'max_ratio',
          label: '進項占銷項比率',
          numerator: 'taxablePurchases',
          denominator: 'taxableSales',
          threshold: 0.8
        }
      ]
    },
    isActive: 1,
    note: '稅務風險提示：營業稅基礎版'
  }
];

export function runSeeds(db: Database.Database): number {
  const insertRulesetStmt = db.prepare(`
    INSERT INTO rulesets (
      rule_type,
      rule_name,
      version,
      effective_from,
      effective_to,
      content_json,
      is_active,
      note,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(rule_type, rule_name, version)
    DO NOTHING;
  `);

  const transaction = db.transaction(() => {
    for (const seed of defaultRulesetSeeds) {
      insertRulesetStmt.run(
        seed.ruleType,
        seed.ruleName,
        seed.version,
        seed.effectiveFrom,
        seed.effectiveTo,
        JSON.stringify(seed.content),
        seed.isActive,
        seed.note
      );
    }

    db.prepare(
      `
      INSERT INTO app_settings (setting_key, setting_value, value_type, note, updated_at)
      VALUES
        ('locale', 'zh-TW', 'string', '介面語系', CURRENT_TIMESTAMP),
        ('timezone', 'Asia/Taipei', 'string', '系統時區', CURRENT_TIMESTAMP)
      ON CONFLICT(setting_key)
      DO NOTHING;
      `
    ).run();
  });

  transaction();
  return defaultRulesetSeeds.length;
}
