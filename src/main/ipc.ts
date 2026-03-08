import Database from 'better-sqlite3';
import { app, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import {
  createCustomerService,
  type CustomerListFilters,
  type CustomerUpsertInput
} from './services/customer-service';
import { getDashboardSummary } from './services/dashboard-service';
import { createTaskService } from './services/task-service';
import { createCalculatorService } from './services/calculator-service';
import { createBillingService } from './services/billing-service';
import { createDocumentService } from './services/document-service';
import { createFixedAssetService } from './services/fixed-asset-service';
import { createImportService } from './services/import-service';
import { createSavedFilterService } from './services/saved-filter-service';
import { createSystemMaintenanceService } from './services/system-maintenance-service';

export interface AppContext {
  dbPath: string;
  db: Database.Database;
}

export function registerIpcHandlers(context: AppContext): void {
  const customerService = createCustomerService(context.db);
  const taskService = createTaskService(context.db);
  const calculatorService = createCalculatorService(context.db, {
    exportDir: path.join(app.getPath('userData'), 'exports', 'calculations')
  });
  const billingService = createBillingService(context.db);
  const documentService = createDocumentService(context.db);
  const fixedAssetService = createFixedAssetService(context.db);
  const importService = createImportService(context.db);
  const savedFilterService = createSavedFilterService(context.db);
  const systemMaintenanceService = createSystemMaintenanceService(context.db);

  ipcMain.handle('system:ping', async (_event, payload: string) => `pong: ${payload}`);

  ipcMain.handle('app:get-info', async () => ({
    appName: app.getName(),
    version: app.getVersion(),
    dbPath: context.dbPath
  }));

  ipcMain.handle('system:select-file', async (_event, payload: { filters?: Array<{ name: string; extensions: string[] }> }) => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: payload.filters
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, filePath: null };
    }

    return { canceled: false, filePath: result.filePaths[0] };
  });

  ipcMain.handle('system:select-directory', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory']
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, directoryPath: null };
    }

    return { canceled: false, directoryPath: result.filePaths[0] };
  });

  ipcMain.handle('system:open-path', async (_event, targetPath: string) => {
    const message = await shell.openPath(targetPath);
    if (message) {
      throw new Error(`無法開啟路徑：${message}`);
    }
    return { success: true };
  });

  ipcMain.handle('customers:list', async (_event, filters: CustomerListFilters) => customerService.listCustomers(filters ?? {}));
  ipcMain.handle('customers:create', async (_event, payload: CustomerUpsertInput) => customerService.createCustomer(payload));
  ipcMain.handle('customers:update', async (_event, payload: { id: number; data: CustomerUpsertInput }) =>
    customerService.updateCustomer(payload.id, payload.data)
  );
  ipcMain.handle('customers:delete', async (_event, id: number) => {
    customerService.deleteCustomer(id);
    return { success: true };
  });
  ipcMain.handle('customers:batch-update', async (_event, payload) => customerService.batchUpdateCustomers(payload));
  ipcMain.handle('customers:filter-options', async () => customerService.getFilterOptions());

  ipcMain.handle('billing:get', async (_event, customerId: number) => billingService.getBillingByCustomerId(customerId));
  ipcMain.handle('billing:upsert', async (_event, payload) => billingService.upsertBilling(payload));

  ipcMain.handle('filters:list', async (_event, moduleName: string) => savedFilterService.listFilters(moduleName));
  ipcMain.handle('filters:save', async (_event, payload: { moduleName: string; filterName: string; filter: Record<string, unknown> }) =>
    savedFilterService.saveFilter(payload.moduleName, payload.filterName, payload.filter)
  );
  ipcMain.handle('filters:delete', async (_event, id: number) => savedFilterService.deleteFilter(id));

  ipcMain.handle('import:customers', async (_event, filePath: string) => importService.importCustomersFromFile(filePath));
  ipcMain.handle('import:generic', async (_event, payload: { datasetType: string; filePath: string }) =>
    importService.importGenericDataset(payload)
  );

  ipcMain.handle('documents:create-folder', async (_event, payload) => documentService.createCustomerFolder(payload));
  ipcMain.handle('documents:add-record', async (_event, payload) => documentService.addDocumentRecord(payload));
  ipcMain.handle('documents:list', async (_event, payload: { customerId?: number }) => documentService.listDocuments(payload?.customerId));

  ipcMain.handle('assets:list', async () => fixedAssetService.listAssets());
  ipcMain.handle('assets:create', async (_event, payload) => fixedAssetService.createAsset(payload));
  ipcMain.handle('assets:delete', async (_event, id: number) => {
    fixedAssetService.deleteAsset(id);
    return { success: true };
  });

  ipcMain.handle('system:rule-versions', async () => systemMaintenanceService.getRuleVersions());
  ipcMain.handle('smart:faq-categories', async () => systemMaintenanceService.listFaqCategories());
  ipcMain.handle(
    'smart:faq-list',
    async (_event, filters: { keyword?: string; category?: string; onlyCommon?: boolean }) =>
      systemMaintenanceService.listFaqArticles(filters)
  );
  ipcMain.handle('smart:compare-regulation-package', async (_event, filePath: string) =>
    systemMaintenanceService.compareRegulationPackage(filePath)
  );
  ipcMain.handle('system:import-rules-package', async (_event, filePath: string) =>
    systemMaintenanceService.importRulesPackage(filePath)
  );
  ipcMain.handle('system:db-maintenance', async (_event, action: 'vacuum' | 'integrity_check') =>
    systemMaintenanceService.runDbMaintenance(action)
  );

  ipcMain.handle('tasks:list', async (_event, filters) => taskService.listTasks(filters ?? {}));
  ipcMain.handle('tasks:create', async (_event, payload) => taskService.createTask(payload));
  ipcMain.handle('tasks:update', async (_event, payload: { id: number; data: any }) => taskService.updateTask(payload.id, payload.data));
  ipcMain.handle('tasks:delete', async (_event, id: number) => {
    taskService.deleteTask(id);
    return { success: true };
  });
  ipcMain.handle('tasks:filter-options', async () => taskService.getTaskFilterOptions());
  ipcMain.handle('tasks:copy-previous-period', async (_event, payload) => taskService.copyTasksFromPreviousPeriod(payload));

  ipcMain.handle('calendar:month-events', async (_event, payload: { year: number; month: number }) =>
    taskService.listCalendarEventsByMonth(payload.year, payload.month)
  );

  ipcMain.handle('calculators:calculate', async (_event, payload) => calculatorService.calculate(payload));
  ipcMain.handle('calculators:templates:list', async (_event, calculatorType) => calculatorService.listTemplates(calculatorType));
  ipcMain.handle('calculators:templates:save', async (_event, payload) => calculatorService.saveTemplate(payload));
  ipcMain.handle('calculators:history:list', async (_event, payload: { calculatorType: string }) =>
    calculatorService.listHistory(payload.calculatorType as any)
  );
  ipcMain.handle('calculators:export-csv', async (_event, payload: { historyId: number }) =>
    calculatorService.exportCalculationToCsv(payload.historyId)
  );

  ipcMain.handle('dashboard:get-summary', async () => getDashboardSummary(context.db));
}
