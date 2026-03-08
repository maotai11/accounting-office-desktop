import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveAppDataPath } from '../utils/user-data-path';

describe('resolveAppDataPath', () => {
  it('會優先使用環境變數 ACCOUNTING_USER_DATA_DIR', () => {
    const resolved = resolveAppDataPath('資料庫/main.db', {
      envDir: 'D:/offline-app/data',
      fallbackDir: 'C:/fallback'
    });

    expect(resolved).toBe(path.join('D:/offline-app/data', '資料庫/main.db'));
  });

  it('未提供 envDir 時會使用 fallbackDir', () => {
    const resolved = resolveAppDataPath('logs/app.log', {
      fallbackDir: 'C:/Users/Test/AppData/Roaming/AccountingApp'
    });

    expect(resolved).toBe(
      path.join('C:/Users/Test/AppData/Roaming/AccountingApp', 'logs/app.log')
    );
  });
});
