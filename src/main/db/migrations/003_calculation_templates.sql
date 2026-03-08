CREATE TABLE IF NOT EXISTS calculation_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  calculator_type TEXT NOT NULL,
  template_name TEXT NOT NULL,
  input_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(input_json)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(calculator_type, template_name)
);

CREATE INDEX IF NOT EXISTS idx_calculation_templates_type
  ON calculation_templates(calculator_type);
