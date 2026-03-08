import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrator';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tempDirs.length = 0;
});

describe('runMigrations', () => {
  it('會建立 migration 紀錄並執行 SQL', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acct-app-'));
    tempDirs.push(dir);

    const migrationDir = path.join(dir, 'migrations');
    fs.mkdirSync(migrationDir, { recursive: true });
    fs.writeFileSync(
      path.join(migrationDir, '001_init.sql'),
      [
        'CREATE TABLE IF NOT EXISTS customers (',
        '  id INTEGER PRIMARY KEY,',
        '  name TEXT NOT NULL',
        ');'
      ].join('\n'),
      'utf8'
    );

    const db = new Database(path.join(dir, 'app.db'));
    runMigrations(db, migrationDir);

    const table = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='customers'")
      .get() as { name: string } | undefined;

    const migration = db
      .prepare('SELECT migration_name FROM schema_migrations WHERE migration_name = ?')
      .get('001_init.sql') as { migration_name: string } | undefined;

    expect(table?.name).toBe('customers');
    expect(migration?.migration_name).toBe('001_init.sql');

    db.close();
  });
});
