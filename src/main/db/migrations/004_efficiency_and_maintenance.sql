CREATE TABLE IF NOT EXISTS customer_billings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  receivable_amount REAL NOT NULL DEFAULT 0,
  received_amount REAL NOT NULL DEFAULT 0,
  due_date TEXT,
  collection_status TEXT NOT NULL DEFAULT 'normal',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(customer_id),
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS saved_filters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  module_name TEXT NOT NULL,
  filter_name TEXT NOT NULL,
  filter_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(filter_json)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(module_name, filter_name)
);

CREATE TABLE IF NOT EXISTS import_datasets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dataset_type TEXT NOT NULL,
  source_file TEXT NOT NULL,
  row_index INTEGER NOT NULL,
  row_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(row_json)),
  status TEXT NOT NULL DEFAULT 'imported',
  message TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fixed_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_name TEXT NOT NULL,
  acquired_date TEXT NOT NULL,
  original_cost REAL NOT NULL,
  useful_years INTEGER NOT NULL,
  depreciation_method TEXT NOT NULL DEFAULT 'straight_line',
  annual_depreciation REAL NOT NULL,
  monthly_depreciation REAL NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_saved_filters_module ON saved_filters(module_name);
CREATE INDEX IF NOT EXISTS idx_import_datasets_type ON import_datasets(dataset_type);
CREATE INDEX IF NOT EXISTS idx_fixed_assets_acquired_date ON fixed_assets(acquired_date);
