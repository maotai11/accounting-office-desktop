import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export function runMigrations(db: Database.Database, migrationDir: string): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      migration_name TEXT PRIMARY KEY,
      executed_at TEXT NOT NULL
    );
  `);

  if (!fs.existsSync(migrationDir)) {
    throw new Error(`找不到 migration 目錄: ${migrationDir}`);
  }

  const files = fs
    .readdirSync(migrationDir)
    .filter((file: string) => file.endsWith('.sql'))
    .sort((a: string, b: string) => a.localeCompare(b));

  const hasMigrationStmt = db.prepare(
    'SELECT migration_name FROM schema_migrations WHERE migration_name = ?'
  );
  const insertMigrationStmt = db.prepare(
    'INSERT INTO schema_migrations (migration_name, executed_at) VALUES (?, ?)'
  );

  for (const file of files) {
    const executed = hasMigrationStmt.get(file) as { migration_name: string } | undefined;
    if (executed) {
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationDir, file), 'utf8');
    const transaction = db.transaction(() => {
      db.exec(sql);
      insertMigrationStmt.run(file, new Date().toISOString());
    });

    transaction();
  }
}
