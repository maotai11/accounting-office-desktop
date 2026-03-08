PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS customers_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unified_no TEXT,
  company_name TEXT NOT NULL,
  short_name TEXT,
  owner_name TEXT,
  contact_name TEXT,
  phone TEXT,
  email TEXT,
  organization_type TEXT,
  vat_filing_type TEXT,
  tax_regime TEXT,
  assignee_user TEXT,
  case_status TEXT NOT NULL DEFAULT 'active',
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO customers_new (
  id,
  company_name,
  note,
  created_at,
  updated_at
)
SELECT
  id,
  COALESCE(name, '未命名客戶'),
  NULL,
  COALESCE(created_at, CURRENT_TIMESTAMP),
  COALESCE(created_at, CURRENT_TIMESTAMP)
FROM customers;

DROP TABLE IF EXISTS customers;
ALTER TABLE customers_new RENAME TO customers;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_unified_no_unique
  ON customers(unified_no)
  WHERE unified_no IS NOT NULL AND unified_no <> '';
CREATE INDEX IF NOT EXISTS idx_customers_company_name ON customers(company_name);
CREATE INDEX IF NOT EXISTS idx_customers_assignee_user ON customers(assignee_user);
CREATE INDEX IF NOT EXISTS idx_customers_case_status ON customers(case_status);

CREATE TABLE IF NOT EXISTS customer_tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  tag_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_tags_unique ON customer_tags(customer_id, tag_name);
CREATE INDEX IF NOT EXISTS idx_customer_tags_tag_name ON customer_tags(tag_name);

CREATE TABLE IF NOT EXISTS filing_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  task_type TEXT NOT NULL,
  tax_type TEXT,
  period_year INTEGER,
  period_month INTEGER,
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  assignee_user TEXT,
  reminder_days_before INTEGER NOT NULL DEFAULT 7,
  completed_at TEXT,
  filed_at TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

INSERT INTO filing_tasks (
  id,
  customer_id,
  task_type,
  due_date,
  status,
  note,
  created_at,
  updated_at
)
SELECT
  id,
  customer_id,
  title,
  due_date,
  COALESCE(status, 'pending'),
  NULL,
  COALESCE(created_at, CURRENT_TIMESTAMP),
  COALESCE(created_at, CURRENT_TIMESTAMP)
FROM tasks;

DROP TABLE IF EXISTS tasks;

CREATE INDEX IF NOT EXISTS idx_filing_tasks_customer_id ON filing_tasks(customer_id);
CREATE INDEX IF NOT EXISTS idx_filing_tasks_due_date ON filing_tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_filing_tasks_status ON filing_tasks(status);
CREATE INDEX IF NOT EXISTS idx_filing_tasks_assignee_user ON filing_tasks(assignee_user);
CREATE INDEX IF NOT EXISTS idx_filing_tasks_period ON filing_tasks(period_year, period_month);

CREATE TABLE IF NOT EXISTS calendar_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER,
  filing_task_id INTEGER,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT,
  is_all_day INTEGER NOT NULL DEFAULT 0,
  reminder_at TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  FOREIGN KEY (filing_task_id) REFERENCES filing_tasks(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_calendar_events_start_at ON calendar_events(start_at);
CREATE INDEX IF NOT EXISTS idx_calendar_events_customer_id ON calendar_events(customer_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_filing_task_id ON calendar_events(filing_task_id);

CREATE TABLE IF NOT EXISTS rulesets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rule_type TEXT NOT NULL,
  rule_name TEXT NOT NULL,
  version INTEGER NOT NULL,
  effective_from TEXT,
  effective_to TEXT,
  content_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(content_json)),
  is_active INTEGER NOT NULL DEFAULT 1,
  note TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(rule_type, rule_name, version)
);

INSERT INTO rulesets (
  rule_type,
  rule_name,
  version,
  effective_from,
  content_json,
  is_active,
  note,
  updated_at
)
SELECT
  'calculator_expression',
  rule_name,
  1,
  date('now'),
  json_object('expression', expression),
  1,
  '由舊版 calculator_rules 轉入',
  COALESCE(updated_at, CURRENT_TIMESTAMP)
FROM calculator_rules;

DROP TABLE IF EXISTS calculator_rules;

CREATE INDEX IF NOT EXISTS idx_rulesets_rule_type ON rulesets(rule_type);
CREATE INDEX IF NOT EXISTS idx_rulesets_active ON rulesets(is_active);
CREATE INDEX IF NOT EXISTS idx_rulesets_effective_window ON rulesets(effective_from, effective_to);

CREATE TABLE IF NOT EXISTS calculation_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER,
  filing_task_id INTEGER,
  ruleset_id INTEGER,
  calculation_type TEXT NOT NULL,
  input_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(input_json)),
  output_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(output_json)),
  executed_by TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  FOREIGN KEY (filing_task_id) REFERENCES filing_tasks(id) ON DELETE SET NULL,
  FOREIGN KEY (ruleset_id) REFERENCES rulesets(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_calculation_history_customer_id ON calculation_history(customer_id);
CREATE INDEX IF NOT EXISTS idx_calculation_history_ruleset_id ON calculation_history(ruleset_id);
CREATE INDEX IF NOT EXISTS idx_calculation_history_created_at ON calculation_history(created_at);

CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER,
  filing_task_id INTEGER,
  document_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT,
  file_size INTEGER,
  file_hash TEXT,
  uploaded_by TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  FOREIGN KEY (filing_task_id) REFERENCES filing_tasks(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_documents_customer_id ON documents(customer_id);
CREATE INDEX IF NOT EXISTS idx_documents_filing_task_id ON documents(filing_task_id);
CREATE INDEX IF NOT EXISTS idx_documents_document_type ON documents(document_type);
CREATE INDEX IF NOT EXISTS idx_documents_file_hash ON documents(file_hash);

CREATE TABLE IF NOT EXISTS report_exports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_type TEXT NOT NULL,
  period_year INTEGER,
  period_month INTEGER,
  file_path TEXT NOT NULL,
  exported_by TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_report_exports_type_period
  ON report_exports(report_type, period_year, period_month);
CREATE INDEX IF NOT EXISTS idx_report_exports_created_at ON report_exports(created_at);

CREATE TABLE IF NOT EXISTS app_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  setting_key TEXT NOT NULL,
  setting_value TEXT NOT NULL,
  value_type TEXT NOT NULL DEFAULT 'string',
  note TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(setting_key)
);

PRAGMA foreign_keys = ON;
