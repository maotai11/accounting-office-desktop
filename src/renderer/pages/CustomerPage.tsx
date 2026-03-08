import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  UploadOutlined
} from '@ant-design/icons';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  type InputRef,
  InputNumber,
  message,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDateTime, isValidUnifiedNo } from '../utils/customer';

const CASE_STATUS_LABEL: Record<string, string> = {
  active: '正常',
  in_progress: '進行中',
  paused: '暫停',
  closed: '結案'
};

const COLLECTION_STATUS_LABEL: Record<string, string> = {
  normal: '正常',
  reminding: '催款中',
  overdue: '逾期未收'
};

const CASE_STATUS_OPTIONS = [
  { value: 'active', label: '正常' },
  { value: 'in_progress', label: '進行中' },
  { value: 'paused', label: '暫停' },
  { value: 'closed', label: '結案' }
];

interface CustomerItem {
  id: number;
  unifiedNo: string | null;
  companyName: string;
  shortName: string | null;
  ownerName: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  organizationType: string | null;
  vatFilingType: string | null;
  taxRegime: string | null;
  assigneeUser: string | null;
  caseStatus: string;
  note: string | null;
  tags: string[];
  receivableAmount: number;
  receivedAmount: number;
  unreceivedAmount: number;
  dueDate: string | null;
  collectionStatus: string;
  createdAt: string;
  updatedAt: string;
}

interface CustomerFormValues {
  unifiedNo?: string;
  companyName: string;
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

const { Text } = Typography;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return '發生未預期錯誤，請稍後再試';
}

export default function CustomerPage() {
  const [form] = Form.useForm<CustomerFormValues>();
  const [billingForm] = Form.useForm();
  const [batchForm] = Form.useForm();

  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [assigneeUser, setAssigneeUser] = useState<string | undefined>(undefined);
  const [caseStatus, setCaseStatus] = useState<string | undefined>(undefined);
  const [assigneeOptions, setAssigneeOptions] = useState<string[]>([]);
  const [statusOptions, setStatusOptions] = useState<string[]>(['active', 'in_progress', 'closed', 'paused']);
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [billingCustomer, setBillingCustomer] = useState<CustomerItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([]);
  const [savedFilters, setSavedFilters] = useState<Array<{ id: number; filterName: string; filter: Record<string, unknown> }>>([]);
  const [saveFilterName, setSaveFilterName] = useState('');
  const searchInputRef = useRef<InputRef | null>(null);

  const filtersPayload = {
    keyword,
    assigneeUser,
    caseStatus
  };

  const loadSavedFilters = async () => {
    try {
      const rows = await window.accountingApi.listSavedFilters('customers');
      setSavedFilters(rows);
    } catch (_error) {
      // 常用篩選讀取失敗不阻斷主流程
    }
  };

  const loadFilterOptions = async () => {
    try {
      const options = await window.accountingApi.getCustomerFilterOptions();
      setAssigneeOptions(options.assignees);
      setStatusOptions((prev) => Array.from(new Set([...prev, ...options.caseStatuses])));
    } catch (_error) {
      // 篩選選項讀取失敗不阻斷主流程
    }
  };

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const result = await window.accountingApi.listCustomers(filtersPayload);
      setCustomers(result.items);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCustomers();
    void loadFilterOptions();
    void loadSavedFilters();
  }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        openCreateModal();
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const columns = useMemo<ColumnsType<CustomerItem>>(
    () => [
      { title: '統一編號', dataIndex: 'unifiedNo', key: 'unifiedNo', width: 120, render: (v) => v || '-' },
      { title: '公司名稱', dataIndex: 'companyName', key: 'companyName', width: 180 },
      { title: '承辦人', dataIndex: 'assigneeUser', key: 'assigneeUser', width: 100, render: (v) => v || '-' },
      {
        title: '案件狀態',
        dataIndex: 'caseStatus',
        key: 'caseStatus',
        width: 120,
        render: (value) => <Tag>{CASE_STATUS_LABEL[value] ?? value}</Tag>
      },
      {
        title: '應收',
        key: 'receivableAmount',
        width: 110,
        render: (_v, row) => row.receivableAmount.toLocaleString('zh-TW')
      },
      {
        title: '已收',
        key: 'receivedAmount',
        width: 110,
        render: (_v, row) => row.receivedAmount.toLocaleString('zh-TW')
      },
      {
        title: '未收',
        key: 'unreceivedAmount',
        width: 110,
        render: (_v, row) => row.unreceivedAmount.toLocaleString('zh-TW')
      },
      { title: '到期日', dataIndex: 'dueDate', key: 'dueDate', width: 120, render: (v) => v || '-' },
      { title: '催款狀態', dataIndex: 'collectionStatus', key: 'collectionStatus', width: 120, render: (v) => COLLECTION_STATUS_LABEL[v] ?? v },
      {
        title: '標籤',
        dataIndex: 'tags',
        key: 'tags',
        width: 160,
        render: (tags: string[]) => (tags.length ? tags.map((tag) => <Tag key={tag}>{tag}</Tag>) : '-')
      },
      {
        title: '更新時間',
        dataIndex: 'updatedAt',
        key: 'updatedAt',
        width: 170,
        render: (v) => formatDateTime(v)
      },
      {
        title: '操作',
        key: 'actions',
        fixed: 'right',
        width: 220,
        render: (_v, record) => (
          <Space>
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => {
                setEditingCustomer(record);
                form.setFieldsValue({
                  unifiedNo: record.unifiedNo ?? undefined,
                  companyName: record.companyName,
                  shortName: record.shortName ?? undefined,
                  ownerName: record.ownerName ?? undefined,
                  contactName: record.contactName ?? undefined,
                  phone: record.phone ?? undefined,
                  email: record.email ?? undefined,
                  organizationType: record.organizationType ?? undefined,
                  vatFilingType: record.vatFilingType ?? undefined,
                  taxRegime: record.taxRegime ?? undefined,
                  assigneeUser: record.assigneeUser ?? undefined,
                  caseStatus: record.caseStatus,
                  note: record.note ?? undefined
                });
                setIsModalOpen(true);
              }}
            >
              編輯
            </Button>
            <Button
              type="link"
              size="small"
              onClick={() => {
                setBillingCustomer(record);
                billingForm.setFieldsValue({
                  receivableAmount: record.receivableAmount,
                  receivedAmount: record.receivedAmount,
                  dueDate: record.dueDate ? dayjs(record.dueDate) : undefined,
                  collectionStatus: record.collectionStatus
                });
                setIsBillingModalOpen(true);
              }}
            >
              收費
            </Button>
            <Popconfirm
              title="確定要刪除此客戶嗎？"
              okText="刪除"
              cancelText="取消"
              onConfirm={async () => {
                await window.accountingApi.deleteCustomer(record.id);
                await loadCustomers();
              }}
            >
              <Button danger type="link" size="small" icon={<DeleteOutlined />}>
                刪除
              </Button>
            </Popconfirm>
          </Space>
        )
      }
    ],
    [form, billingForm]
  );

  const openCreateModal = () => {
    setEditingCustomer(null);
    form.resetFields();
    form.setFieldsValue({ caseStatus: 'active' });
    setIsModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      if (editingCustomer) {
        await window.accountingApi.updateCustomer(editingCustomer.id, values as unknown as Record<string, unknown>);
        message.success('客戶資料已更新');
      } else {
        await window.accountingApi.createCustomer(values as unknown as Record<string, unknown>);
        message.success('客戶已新增');
      }

      setIsModalOpen(false);
      form.resetFields();
      await loadCustomers();
      await loadFilterOptions();
    } catch (error) {
      if (error instanceof Error && error.message) {
        message.error(error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const runCustomerImport = async () => {
    try {
      const file = await window.accountingApi.selectFile([
        { name: '匯入檔案', extensions: ['csv', 'xlsx', 'xls'] }
      ]);
      if (file.canceled || !file.filePath) return;

      const result = await window.accountingApi.importCustomers(file.filePath);
      message.info(`匯入完成：成功 ${result.successCount} 筆，失敗 ${result.errorCount} 筆`);
      if (result.errors.length > 0) {
        Modal.warning({
          title: '匯入錯誤明細',
          content: <div style={{ maxHeight: 240, overflow: 'auto' }}>{result.errors.map((e) => <div key={e}>{e}</div>)}</div>
        });
      }
      await loadCustomers();
      await loadFilterOptions();
    } catch (error) {
      message.error(error instanceof Error ? error.message : '匯入客戶失敗');
    }
  };

  const runGenericImport = async () => {
    try {
      const file = await window.accountingApi.selectFile([
        { name: '匯入檔案', extensions: ['csv', 'xlsx', 'xls'] }
      ]);
      if (file.canceled || !file.filePath) return;

      const values = await batchForm.validateFields();
      const result = await window.accountingApi.importGenericDataset({
        datasetType: values.datasetType,
        filePath: file.filePath
      });
      message.success(`通用匯入完成：${result.successCount} 筆`);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '通用匯入失敗');
    }
  };

  const runBatchUpdate = async () => {
    try {
      const values = await batchForm.validateFields();
      const result = await window.accountingApi.batchUpdateCustomers({
        customerIds: selectedRowKeys,
        assigneeUser: values.assigneeUser,
        caseStatus: values.caseStatus
      });
      message.success(`批次更新完成，共 ${result.updatedCount} 筆`);
      setSelectedRowKeys([]);
      await loadCustomers();
      await loadFilterOptions();
    } catch (error) {
      message.error(error instanceof Error ? error.message : '批次更新失敗');
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title="客戶管理（Ctrl+F 搜尋 / Ctrl+N 新增）">
        <Space wrap>
          <Input
            placeholder="搜尋統一編號或公司名稱"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            style={{ width: 260 }}
            allowClear
            ref={searchInputRef as any}
          />
          <Select
            placeholder="承辦人篩選"
            allowClear
            value={assigneeUser}
            onChange={(value) => setAssigneeUser(value)}
            style={{ width: 180 }}
            options={assigneeOptions.map((value) => ({ value, label: value }))}
          />
          <Select
            placeholder="案件狀態篩選"
            allowClear
            value={caseStatus}
            onChange={(value) => setCaseStatus(value)}
            style={{ width: 180 }}
            options={statusOptions.map((value) => ({ value, label: CASE_STATUS_LABEL[value] ?? value }))}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => void loadCustomers()}>
            查詢
          </Button>
          <Button icon={<PlusOutlined />} onClick={openCreateModal}>
            新增客戶
          </Button>
          <Button icon={<UploadOutlined />} onClick={() => void runCustomerImport()}>
            匯入客戶(CSV/Excel)
          </Button>
        </Space>

        <div style={{ marginTop: 12 }}>
          <Text type="secondary">
            匯入客戶範本欄位：unified_no, company_name(必填), short_name, owner_name, contact_name, phone, email, organization_type, vat_filing_type, tax_regime, assignee_user, case_status, note
          </Text>
        </div>
      </Card>

      <Card title="批次工具">
        <Form form={batchForm} layout="inline">
          <Form.Item label="通用匯入類型" name="datasetType" initialValue="employee_stub">
            <Select
              style={{ width: 180 }}
              options={[
                { value: 'employee_stub', label: '員工資料(通用)' },
                { value: 'calc_input_stub', label: '計算資料(通用)' }
              ]}
            />
          </Form.Item>
          <Form.Item>
            <Button onClick={() => void runGenericImport()}>匯入通用資料</Button>
          </Form.Item>
          <Form.Item label="批次承辦人" name="assigneeUser">
            <Input style={{ width: 140 }} />
          </Form.Item>
          <Form.Item label="批次狀態" name="caseStatus">
            <Select style={{ width: 150 }} allowClear options={statusOptions.map((v) => ({ value: v, label: CASE_STATUS_LABEL[v] ?? v }))} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" onClick={() => void runBatchUpdate()} disabled={selectedRowKeys.length === 0}>
              批次更新所選客戶
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Card title="常用篩選">
        <Space wrap>
          <Input
            placeholder="輸入篩選名稱"
            value={saveFilterName}
            onChange={(e) => setSaveFilterName(e.target.value)}
            style={{ width: 180 }}
          />
          <Button
            onClick={async () => {
              await window.accountingApi.saveSavedFilter({
                moduleName: 'customers',
                filterName: saveFilterName,
                filter: filtersPayload
              });
              setSaveFilterName('');
              await loadSavedFilters();
              message.success('已儲存常用篩選');
            }}
          >
            儲存篩選
          </Button>
          <Select
            placeholder="套用已儲存篩選"
            style={{ width: 240 }}
            allowClear
            options={savedFilters.map((f) => ({ value: f.id, label: f.filterName }))}
            onChange={(id) => {
              const picked = savedFilters.find((f) => f.id === id);
              if (!picked) return;
              setKeyword((picked.filter.keyword as string) || '');
              setAssigneeUser((picked.filter.assigneeUser as string) || undefined);
              setCaseStatus((picked.filter.caseStatus as string) || undefined);
            }}
          />
        </Space>
      </Card>

      <Card>
        <Table<CustomerItem>
          rowKey="id"
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys as number[])
          }}
          columns={columns}
          dataSource={customers}
          loading={loading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1600 }}
        />
      </Card>

      <Modal
        title={editingCustomer ? '編輯客戶' : '新增客戶'}
        open={isModalOpen}
        onOk={() => void handleSubmit()}
        okText={editingCustomer ? '儲存變更' : '新增'}
        cancelText="取消"
        confirmLoading={saving}
        onCancel={() => {
          setIsModalOpen(false);
          form.resetFields();
        }}
        width={820}
      >
        <Form form={form} layout="vertical">
          <Space style={{ width: '100%' }} size={16} align="start" wrap>
            <Form.Item
              label="統一編號（選填）"
              name="unifiedNo"
              style={{ width: 220 }}
              rules={[
                {
                  validator: (_rule, value: string | undefined) => {
                    if (!value || value.trim() === '') return Promise.resolve();
                    if (!isValidUnifiedNo(value.trim())) return Promise.reject(new Error('統一編號格式不正確'));
                    return Promise.resolve();
                  }
                }
              ]}
            >
              <Input maxLength={8} placeholder="請輸入 8 碼統一編號" />
            </Form.Item>
            <Form.Item label="公司名稱（必填）" name="companyName" style={{ width: 320 }} rules={[{ required: true, message: '請輸入公司名稱' }]}>
              <Input maxLength={120} placeholder="請輸入公司名稱" />
            </Form.Item>
            <Form.Item label="承辦人（選填）" name="assigneeUser" style={{ width: 220 }}>
              <Input maxLength={80} />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size={16} align="start" wrap>
            <Form.Item label="案件狀態（必填）" name="caseStatus" style={{ width: 220 }} rules={[{ required: true, message: '請選擇案件狀態' }]}>
              <Select options={CASE_STATUS_OPTIONS} />
            </Form.Item>
            <Form.Item label="備註（選填）" name="note" style={{ width: 520 }}>
              <Input />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={billingCustomer ? `收費管理：${billingCustomer.companyName}` : '收費管理'}
        open={isBillingModalOpen}
        okText="儲存"
        cancelText="取消"
        onCancel={() => setIsBillingModalOpen(false)}
        onOk={async () => {
          try {
            const values = await billingForm.validateFields();
            await window.accountingApi.upsertBilling({
              customerId: billingCustomer?.id,
              receivableAmount: values.receivableAmount,
              receivedAmount: values.receivedAmount,
              dueDate: (values.dueDate as Dayjs | undefined)?.format('YYYY-MM-DD'),
              collectionStatus: values.collectionStatus
            });
            message.success('收費資料已更新');
            setIsBillingModalOpen(false);
            await loadCustomers();
          } catch (error) {
            message.error(error instanceof Error ? error.message : '收費資料更新失敗');
          }
        }}
      >
        <Form form={billingForm} layout="vertical">
          <Form.Item label="應收金額" name="receivableAmount" rules={[{ required: true, message: '請輸入應收金額' }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="已收金額" name="receivedAmount" rules={[{ required: true, message: '請輸入已收金額' }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="到期日" name="dueDate">
            <DatePicker format="YYYY-MM-DD" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="催款狀態" name="collectionStatus" initialValue="normal">
            <Select options={[{ value: 'normal', label: '正常' }, { value: 'reminding', label: '催款中' }, { value: 'overdue', label: '逾期未收' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
