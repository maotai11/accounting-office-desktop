import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { runMigrations } from './migrator';
import { runSeeds } from './seeder';

function resolveMigrationDirectory(): string {
  const runtimeDir = path.join(__dirname, 'migrations');
  if (fs.existsSync(runtimeDir)) {
    return runtimeDir;
  }

  const devDir = path.join(process.cwd(), 'src', 'main', 'db', 'migrations');
  if (fs.existsSync(devDir)) {
    return devDir;
  }

  throw new Error('找不到 migration 目錄');
}

export interface InitializeDatabaseResult {
  migrationDir: string;
  seededRulesetCount: number;
}

export function initializeDatabase(db: Database.Database): InitializeDatabaseResult {
  const migrationDir = resolveMigrationDirectory();
  runMigrations(db, migrationDir);
  const seededRulesetCount = runSeeds(db);

  return {
    migrationDir,
    seededRulesetCount
  };
}
