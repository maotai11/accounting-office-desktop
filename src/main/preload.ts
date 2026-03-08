import { contextBridge, ipcRenderer } from 'electron';

export interface CustomerUpsertInput {
  unifiedNo?: string;
  companyName?: string;
  shortName?: string;
  ownerName?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  organizationType?: string;
  vatFilingType?: string;
  taxRegime?: string;
  assigneeUser?: string;
  caseStatus?: string;
  note?: string;
}

const api = {
  ping: (payload: string) => ipcRenderer.invoke('system:ping', payload),
  getAppInfo: () => ipcRenderer.invoke('app:get-info'),

  selectFile: (filters?: Array<{ name: string; extensions: string[] }>) =>
    ipcRenderer.invoke('system:select-file', { filters }),
  selectDirectory: () => ipcRenderer.invoke('system:select-directory'),
  openPath: (targetPath: string) => ipcRenderer.invoke('system:open-path', targetPath),

  listCustomers: (filters: { keyword?: string; assigneeUser?: string; caseStatus?: string }) =>
    ipcRenderer.invoke('customers:list', filters),
  createCustomer: (payload: CustomerUpsertInput) => ipcRenderer.invoke('customers:create', payload),
  updateCustomer: (id: number, data: CustomerUpsertInput) => ipcRenderer.invoke('customers:update', { id, data }),
  deleteCustomer: (id: number) => ipcRenderer.invoke('customers:delete', id),
  batchUpdateCustomers: (payload: { customerIds: number[]; assigneeUser?: string; caseStatus?: string }) =>
    ipcRenderer.invoke('customers:batch-update', payload),
  getCustomerFilterOptions: () => ipcRenderer.invoke('customers:filter-options'),

  getBilling: (customerId: number) => ipcRenderer.invoke('billing:get', customerId),
  upsertBilling: (payload: {
    customerId: number;
    receivableAmount: number;
    receivedAmount: number;
    dueDate?: string;
    collectionStatus?: string;
  }) => ipcRenderer.invoke('billing:upsert', payload),

  listSavedFilters: (moduleName: string) => ipcRenderer.invoke('filters:list', moduleName),
  saveSavedFilter: (payload: { moduleName: string; filterName: string; filter: Record<string, unknown> }) =>
    ipcRenderer.invoke('filters:save', payload),
  deleteSavedFilter: (id: number) => ipcRenderer.invoke('filters:delete', id),

  importCustomers: (filePath: string) => ipcRenderer.invoke('import:customers', filePath),
  importGenericDataset: (payload: { datasetType: string; filePath: string }) => ipcRenderer.invoke('import:generic', payload),

  createDocumentFolder: (payload: { customerId: number; baseDir: string }) => ipcRenderer.invoke('documents:create-folder', payload),
  addDocumentRecord: (payload: { customerId: number; documentType: string; filePath: string; note?: string }) =>
    ipcRenderer.invoke('documents:add-record', payload),
  listDocuments: (payload?: { customerId?: number }) => ipcRenderer.invoke('documents:list', payload),

  listAssets: () => ipcRenderer.invoke('assets:list'),
  createAsset: (payload: Record<string, unknown>) => ipcRenderer.invoke('assets:create', payload),
  deleteAsset: (id: number) => ipcRenderer.invoke('assets:delete', id),

  getRuleVersions: () => ipcRenderer.invoke('system:rule-versions'),
  listFaqCategories: () => ipcRenderer.invoke('smart:faq-categories'),
  listFaqArticles: (filters: { keyword?: string; category?: string; onlyCommon?: boolean }) =>
    ipcRenderer.invoke('smart:faq-list', filters),
  compareRegulationPackage: (filePath: string) => ipcRenderer.invoke('smart:compare-regulation-package', filePath),
  importRulesPackage: (filePath: string) => ipcRenderer.invoke('system:import-rules-package', filePath),
  runDbMaintenance: (action: 'vacuum' | 'integrity_check') => ipcRenderer.invoke('system:db-maintenance', action),

  listTasks: (filters: Record<string, unknown>) => ipcRenderer.invoke('tasks:list', filters),
  createTask: (payload: Record<string, unknown>) => ipcRenderer.invoke('tasks:create', payload),
  updateTask: (id: number, data: Record<string, unknown>) => ipcRenderer.invoke('tasks:update', { id, data }),
  deleteTask: (id: number) => ipcRenderer.invoke('tasks:delete', id),
  getTaskFilterOptions: () => ipcRenderer.invoke('tasks:filter-options'),
  copyTasksFromPreviousPeriod: (payload: { targetYear: number; targetMonth: number; taxType?: string }) =>
    ipcRenderer.invoke('tasks:copy-previous-period', payload),

  getCalendarMonthEvents: (year: number, month: number) => ipcRenderer.invoke('calendar:month-events', { year, month }),

  calculate: (payload: Record<string, unknown>) => ipcRenderer.invoke('calculators:calculate', payload),
  listCalculatorTemplates: (calculatorType: string) => ipcRenderer.invoke('calculators:templates:list', calculatorType),
  saveCalculatorTemplate: (payload: Record<string, unknown>) => ipcRenderer.invoke('calculators:templates:save', payload),
  listCalculatorHistory: (calculatorType: string) => ipcRenderer.invoke('calculators:history:list', { calculatorType }),
  exportCalculationCsv: (historyId: number) => ipcRenderer.invoke('calculators:export-csv', { historyId }),

  getDashboardSummary: () => ipcRenderer.invoke('dashboard:get-summary')
};

contextBridge.exposeInMainWorld('accountingApi', api);
