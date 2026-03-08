export {};

type CalculatorType =
  | 'labor_insurance'
  | 'health_insurance'
  | 'labor_pension'
  | 'withholding_basic'
  | 'vat_basic';

declare global {
  interface Window {
    accountingApi: {
      ping: (payload: string) => Promise<string>;
      getAppInfo: () => Promise<{ appName: string; version: string; dbPath: string }>;

      selectFile: (filters?: Array<{ name: string; extensions: string[] }>) => Promise<{ canceled: boolean; filePath: string | null }>;
      selectDirectory: () => Promise<{ canceled: boolean; directoryPath: string | null }>;
      openPath: (targetPath: string) => Promise<{ success: boolean }>;

      listCustomers: (filters: { keyword?: string; assigneeUser?: string; caseStatus?: string }) => Promise<{ items: any[]; total: number }>;
      createCustomer: (payload: Record<string, unknown>) => Promise<any>;
      updateCustomer: (id: number, data: Record<string, unknown>) => Promise<any>;
      deleteCustomer: (id: number) => Promise<{ success: boolean }>;
      batchUpdateCustomers: (payload: { customerIds: number[]; assigneeUser?: string; caseStatus?: string }) => Promise<{ success: boolean; updatedCount: number }>;
      getCustomerFilterOptions: () => Promise<{ assignees: string[]; caseStatuses: string[] }>;

      getBilling: (customerId: number) => Promise<any>;
      upsertBilling: (payload: Record<string, unknown>) => Promise<any>;

      listSavedFilters: (moduleName: string) => Promise<Array<{ id: number; filterName: string; filter: Record<string, unknown>; updatedAt: string }>>;
      saveSavedFilter: (payload: { moduleName: string; filterName: string; filter: Record<string, unknown> }) => Promise<any>;
      deleteSavedFilter: (id: number) => Promise<{ success: boolean }>;

      importCustomers: (filePath: string) => Promise<{ successCount: number; errorCount: number; errors: string[] }>;
      importGenericDataset: (payload: { datasetType: string; filePath: string }) => Promise<{ successCount: number; errorCount: number; errors: string[] }>;

      createDocumentFolder: (payload: { customerId: number; baseDir: string }) => Promise<{ folderPath: string }>;
      addDocumentRecord: (payload: { customerId: number; documentType: string; filePath: string; note?: string }) => Promise<{ id: number }>;
      listDocuments: (payload?: { customerId?: number }) => Promise<any[]>;

      listAssets: () => Promise<any[]>;
      createAsset: (payload: Record<string, unknown>) => Promise<any>;
      deleteAsset: (id: number) => Promise<{ success: boolean }>;

      getRuleVersions: () => Promise<Array<{ ruleType: string; ruleName: string; version: number }>>;
      listFaqCategories: () => Promise<string[]>;
      listFaqArticles: (filters: { keyword?: string; category?: string; onlyCommon?: boolean }) => Promise<
        Array<{
          id: number;
          category: string;
          question: string;
          answer: string;
          keywords: string[];
          isCommon: boolean;
          source: string;
        }>
      >;
      compareRegulationPackage: (filePath: string) => Promise<{
        packageVersion: string;
        changedArticles: Array<{
          articleCode: string;
          title: string;
          localVersion: number;
          packageVersion: number;
          changeType: string;
          source: string;
        }>;
      }>;
      importRulesPackage: (filePath: string) => Promise<{ importedCount: number }>;
      runDbMaintenance: (action: 'vacuum' | 'integrity_check') => Promise<{ message: string }>;

      listTasks: (filters: Record<string, unknown>) => Promise<{ items: any[]; total: number }>;
      createTask: (payload: Record<string, unknown>) => Promise<any>;
      updateTask: (id: number, data: Record<string, unknown>) => Promise<any>;
      deleteTask: (id: number) => Promise<{ success: boolean }>;
      getTaskFilterOptions: () => Promise<{ assignees: string[]; taxTypes: string[] }>;
      copyTasksFromPreviousPeriod: (payload: { targetYear: number; targetMonth: number; taxType?: string }) => Promise<{ createdCount: number; skippedCount: number }>;
      getCalendarMonthEvents: (year: number, month: number) => Promise<any[]>;

      calculate: (payload: { calculatorType: CalculatorType; input: Record<string, unknown>; executedBy?: string; note?: string }) => Promise<any>;
      listCalculatorTemplates: (calculatorType: CalculatorType) => Promise<any[]>;
      saveCalculatorTemplate: (payload: { calculatorType: CalculatorType; templateName: string; input: Record<string, unknown> }) => Promise<any>;
      listCalculatorHistory: (calculatorType: CalculatorType) => Promise<any[]>;
      exportCalculationCsv: (historyId: number) => Promise<{ filePath: string }>;

      getDashboardSummary: () => Promise<any>;
    };
  }
}
