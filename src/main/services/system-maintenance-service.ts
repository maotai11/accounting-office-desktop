import Database from 'better-sqlite3';
import fs from 'node:fs';

interface RulePackageItem {
  rule_type: string;
  rule_name: string;
  version: number;
  effective_from?: string | null;
  effective_to?: string | null;
  content_json: Record<string, unknown>;
  is_active?: number;
  note?: string;
}

interface FaqArticle {
  id: number;
  category: string;
  question: string;
  answer: string;
  keywords: string[];
  isCommon: boolean;
  source: string;
}

export function createSystemMaintenanceService(db: Database.Database) {
  const getRuleVersions = () => {
    const rows = db
      .prepare(
        `
        SELECT rule_type, rule_name, MAX(version) AS version
        FROM rulesets
        GROUP BY rule_type, rule_name
        ORDER BY rule_type, rule_name
        `
      )
      .all() as Array<{
      rule_type: string;
      rule_name: string;
      version: number;
    }>;

    return rows.map((row) => ({
      ruleType: row.rule_type,
      ruleName: row.rule_name,
      version: row.version
    }));
  };

  const importRulesPackage = (filePath: string) => {
    if (!fs.existsSync(filePath)) {
      throw new Error('找不到規則更新檔案');
    }

    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
      rules?: RulePackageItem[];
    };

    if (!Array.isArray(parsed.rules) || parsed.rules.length === 0) {
      throw new Error('規則更新包格式不正確：缺少 rules 陣列');
    }

    const upsertStmt = db.prepare(
      `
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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(rule_type, rule_name, version)
      DO UPDATE SET
        effective_from = excluded.effective_from,
        effective_to = excluded.effective_to,
        content_json = excluded.content_json,
        is_active = excluded.is_active,
        note = excluded.note,
        updated_at = CURRENT_TIMESTAMP
      `
    );

    const transaction = db.transaction(() => {
      for (const rule of parsed.rules ?? []) {
        if (!rule.rule_type || !rule.rule_name || !Number.isInteger(rule.version)) {
          throw new Error('規則更新包有欄位缺失（rule_type/rule_name/version）');
        }

        upsertStmt.run(
          rule.rule_type,
          rule.rule_name,
          rule.version,
          rule.effective_from ?? null,
          rule.effective_to ?? null,
          JSON.stringify(rule.content_json ?? {}),
          rule.is_active ?? 1,
          rule.note ?? null
        );
      }
    });

    transaction();

    return {
      importedCount: parsed.rules.length
    };
  };

  const runDbMaintenance = (action: 'vacuum' | 'integrity_check') => {
    if (action === 'vacuum') {
      db.exec('VACUUM');
      return { message: 'VACUUM 完成' };
    }

    const row = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    return { message: `完整性檢查結果：${row.integrity_check}` };
  };

  const listFaqArticles = (filters?: { keyword?: string; category?: string; onlyCommon?: boolean }) => {
    const rows = db
      .prepare(
        `
        SELECT id, version, rule_name, content_json
        FROM rulesets
        WHERE rule_type = 'faq_article'
          AND is_active = 1
        ORDER BY updated_at DESC
        `
      )
      .all() as Array<{
      id: number;
      version: number;
      rule_name: string;
      content_json: string;
    }>;

    const items: FaqArticle[] = rows.flatMap((row) => {
      try {
        const content = JSON.parse(row.content_json) as Record<string, unknown>;
        const keywords = Array.isArray(content.keywords) ? (content.keywords as string[]) : [];
        return [{
          id: row.id,
          category: String(content.category ?? '未分類'),
          question: String(content.question ?? row.rule_name),
          answer: String(content.answer ?? ''),
          keywords,
          isCommon: Boolean(content.isCommon),
          source: `ruleset:faq_article/${row.rule_name}:v${row.version}`
        }];
      } catch (_error) {
        return []; // 跳過 JSON 損壞的 FAQ 項目
      }
    });

    const normalizedKeyword = (filters?.keyword ?? '').trim().toLowerCase();
    return items.filter((item) => {
      if (filters?.category && filters.category !== '全部' && item.category !== filters.category) {
        return false;
      }
      if (filters?.onlyCommon && !item.isCommon) {
        return false;
      }
      if (!normalizedKeyword) {
        return true;
      }

      const searchable = [item.question, item.answer, ...item.keywords].join(' ').toLowerCase();
      return searchable.includes(normalizedKeyword);
    });
  };

  const listFaqCategories = () => {
    const categories = new Set<string>();
    for (const item of listFaqArticles()) {
      categories.add(item.category);
    }
    return Array.from(categories).sort();
  };

  const compareRegulationPackage = (filePath: string) => {
    if (!fs.existsSync(filePath)) {
      throw new Error('找不到法規資料包檔案');
    }

    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
      packageVersion?: string;
      lawArticles?: Array<{ articleCode: string; title?: string; version: number }>;
    };

    if (!Array.isArray(parsed.lawArticles)) {
      throw new Error('法規資料包格式不正確：缺少 lawArticles');
    }

    const localRows = db
      .prepare(
        `
        SELECT rule_name, MAX(version) AS version
        FROM rulesets
        WHERE rule_type = 'law_article'
        GROUP BY rule_name
        `
      )
      .all() as Array<{ rule_name: string; version: number }>;

    const localMap = new Map(localRows.map((row) => [row.rule_name, row.version]));
    const changedArticles = parsed.lawArticles
      .map((item) => {
        const localVersion = localMap.get(item.articleCode) ?? 0;
        if (localVersion === item.version) {
          return null;
        }
        return {
          articleCode: item.articleCode,
          title: item.title ?? item.articleCode,
          localVersion,
          packageVersion: item.version,
          changeType: localVersion === 0 ? '新增法條' : '版本更新',
          source: `local:ruleset/law_article vs package:${parsed.packageVersion ?? 'unknown'}`
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return {
      packageVersion: parsed.packageVersion ?? 'unknown',
      changedArticles
    };
  };

  return {
    getRuleVersions,
    importRulesPackage,
    runDbMaintenance,
    listFaqCategories,
    listFaqArticles,
    compareRegulationPackage
  };
}
