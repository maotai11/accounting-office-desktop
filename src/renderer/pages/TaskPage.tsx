import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  formatDate,
  formatDateTimeZh,
  monthOptions,
  taskStatusColor,
  taskStatusLabel,
  yearOptions
} from '../utils/task';

interface TaskItem {
  id: number;
  customerId: number;
  companyName: string;
  taskType: string;
  taxType: string | null;
  periodYear: number | null;
  periodMonth: number | null;
  dueDate: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'filed';
  effectiveStatus: 'pending' | 'in_progress' | 'completed' | 'filed' | 'overdue';
  assigneeUser: string | null;
  reminderDaysBefore: number;
  completedAt: string | null;
  filedAt: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

interface TaskFormValues {
  customerId: number;
  taskType: string;
  taxType?: string;
  periodYear: number;
  periodMonth: number;
  dueDate?: string | Dayjs;
  status: 'pending' | 'in_progress' | 'completed' | 'filed';
  assigneeUser?: string;
  reminderDaysBefore?: number;
  note?: string;
}

interface CustomerOption {
  id: number;
  companyName: string;
}

export default function TaskPage() {
  const [form] = Form.useForm<TaskFormValues>();
  const [copyForm] = Form.useForm<{ targetYear: number; targetMonth: number; taxType?: string }>();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [assigneeOptions, setAssigneeOptions] = useState<string[]>([]);
  const [taxTypeOptions, setTaxTypeOptions] = useState<string[]>(['營業稅', '營所稅', '扣繳稅']);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);

  const [customerIdFilter, setCustomerIdFilter] = useState<number | undefined>(undefined);
  const [assigneeFilter, setAssigneeFilter] = useState<string | undefined>(undefined);
  const [taxTypeFilter, setTaxTypeFilter] = useState<string | undefined>(undefined);
  const [yearFilter, setYearFilter] = useState<number | undefined>(undefined);
  const [monthFilter, setMonthFilter] = useState<number | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const result = await window.accountingApi.listTasks({
        customerId: customerIdFilter,
        assigneeUser: assigneeFilter,
        taxType: taxTypeFilter,
        periodYear: yearFilter,
        periodMonth: monthFilter,
        status: statusFilter
      });
      setTasks(result.items);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '讀取任務清單失敗');
    } finally {
      setLoading(false);
    }
  };

  const loadCustomers = async () => {
    try {
      const result = await window.accountingApi.listCustomers({});
      setCustomers(result.items.map((item) => ({ id: item.id, companyName: item.companyName })));
    } catch (_error) {
      message.error('讀取客戶清單失敗');
    }
  };

  const loadFilterOptions = async () => {
    try {
      const options = await window.accountingApi.getTaskFilterOptions();
      setAssigneeOptions(options.assignees);
      setTaxTypeOptions((prev) => Array.from(new Set([...prev, ...options.taxTypes])));
    } catch (_error) {
      message.error('讀取篩選選項失敗');
    }
  };

  useEffect(() => {
    void loadCustomers();
    void loadFilterOptions();
    void loadTasks();
  }, []);

  const columns = useMemo<ColumnsType<TaskItem>>(
    () => [
      { title: '客戶', dataIndex: 'companyName', key: 'companyName', width: 180 },
      { title: '任務類型', dataIndex: 'taskType', key: 'taskType', width: 140 },
      { title: '稅目', dataIndex: 'taxType', key: 'taxType', width: 110, render: (v) => v || '-' },
      {
        title: '期別',
        key: 'period',
        width: 120,
        render: (_v, row) => (row.periodYear && row.periodMonth ? `${row.periodYear}/${row.periodMonth}` : '-')
      },
      { title: '到期日', dataIndex: 'dueDate', key: 'dueDate', width: 120, render: (v) => formatDate(v) },
      {
        title: '狀態',
        key: 'status',
        width: 130,
        render: (_v, row) => (
          <Tag color={taskStatusColor[row.effectiveStatus] ?? 'default'}>
            {taskStatusLabel[row.effectiveStatus] ?? row.effectiveStatus}
          </Tag>
        )
      },
      { title: '承辦人', dataIndex: 'assigneeUser', key: 'assigneeUser', width: 120, render: (v) => v || '-' },
      {
        title: '更新時間',
        dataIndex: 'updatedAt',
        key: 'updatedAt',
        width: 180,
        render: (value: string) => formatDateTimeZh(value)
      },
      {
        title: '操作',
        key: 'actions',
        fixed: 'right',
        width: 240,
        render: (_v, record) => (
          <Space>
            <Select
              value={record.status}
              style={{ width: 120 }}
              options={[
                { value: 'pending', label: '待辦' },
                { value: 'in_progress', label: '進行中' },
                { value: 'completed', label: '已完成' },
                { value: 'filed', label: '已申報' }
              ]}
              onChange={async (status) => {
                try {
                  await window.accountingApi.updateTask(record.id, {
                    customerId: record.customerId,
                    taskType: record.taskType,
                    taxType: record.taxType ?? undefined,
                    periodYear: record.periodYear,
                    periodMonth: record.periodMonth,
                    dueDate: record.dueDate ?? undefined,
                    status,
                    assigneeUser: record.assigneeUser ?? undefined,
                    reminderDaysBefore: record.reminderDaysBefore,
                    note: record.note ?? undefined
                  });
                  message.success('任務狀態已更新');
                  await loadTasks();
                } catch (error) {
                  message.error(error instanceof Error ? error.message : '更新任務狀態失敗');
                }
              }}
            />
            <Button
              type="link"
              onClick={() => {
                setEditingTask(record);
                form.setFieldsValue({
                  customerId: record.customerId,
                  taskType: record.taskType,
                  taxType: record.taxType ?? undefined,
                  periodYear: record.periodYear ?? undefined,
                  periodMonth: record.periodMonth ?? undefined,
                  dueDate: record.dueDate ? dayjs(record.dueDate) : undefined,
                  status: record.status,
                  assigneeUser: record.assigneeUser ?? undefined,
                  reminderDaysBefore: record.reminderDaysBefore,
                  note: record.note ?? undefined
                });
                setIsModalOpen(true);
              }}
            >
              編輯
            </Button>
            <Popconfirm
              title="確定刪除此任務？"
              okText="刪除"
              cancelText="取消"
              onConfirm={async () => {
                try {
                  await window.accountingApi.deleteTask(record.id);
                  message.success('任務已刪除');
                  await loadTasks();
                } catch (error) {
                  message.error(error instanceof Error ? error.message : '刪除任務失敗');
                }
              }}
            >
              <Button type="link" danger>
                刪除
              </Button>
            </Popconfirm>
          </Space>
        )
      }
    ],
    [form]
  );

  const openCreateModal = () => {
    setEditingTask(null);
    form.resetFields();
    const now = new Date();
    form.setFieldsValue({
      status: 'pending',
      periodYear: now.getFullYear(),
      periodMonth: now.getMonth() + 1,
      reminderDaysBefore: 7
    });
    setIsModalOpen(true);
  };

  const submitTask = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      const payload = {
        ...values,
        dueDate: (values.dueDate as Dayjs | undefined)?.format('YYYY-MM-DD')
      };

      if (editingTask) {
        await window.accountingApi.updateTask(editingTask.id, payload);
        message.success('任務已更新');
      } else {
        await window.accountingApi.createTask(payload);
        message.success('任務已新增');
      }

      setIsModalOpen(false);
      await loadTasks();
      await loadFilterOptions();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const submitCopyPrevious = async () => {
    try {
      const values = await copyForm.validateFields();
      setCopying(true);
      const result = await window.accountingApi.copyTasksFromPreviousPeriod(values);
      message.success(`複製完成：新增 ${result.createdCount} 筆，略過 ${result.skippedCount} 筆`);
      setIsCopyModalOpen(false);
      await loadTasks();
      await loadFilterOptions();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setCopying(false);
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title="任務進度管理">
        <Space wrap>
          <Select
            placeholder="客戶篩選"
            allowClear
            value={customerIdFilter}
            onChange={(v) => setCustomerIdFilter(v)}
            style={{ width: 200 }}
            options={customers.map((item) => ({ value: item.id, label: item.companyName }))}
          />
          <Select
            placeholder="承辦人篩選"
            allowClear
            value={assigneeFilter}
            onChange={(v) => setAssigneeFilter(v)}
            style={{ width: 160 }}
            options={assigneeOptions.map((value) => ({ value, label: value }))}
          />
          <Select
            placeholder="稅目篩選"
            allowClear
            value={taxTypeFilter}
            onChange={(v) => setTaxTypeFilter(v)}
            style={{ width: 160 }}
            options={taxTypeOptions.map((value) => ({ value, label: value }))}
          />
          <Select
            placeholder="年份"
            allowClear
            value={yearFilter}
            onChange={(v) => setYearFilter(v)}
            style={{ width: 120 }}
            options={yearOptions()}
          />
          <Select
            placeholder="月份"
            allowClear
            value={monthFilter}
            onChange={(v) => setMonthFilter(v)}
            style={{ width: 120 }}
            options={monthOptions()}
          />
          <Select
            placeholder="狀態篩選"
            allowClear
            value={statusFilter}
            onChange={(v) => setStatusFilter(v)}
            style={{ width: 150 }}
            options={[
              { value: 'pending', label: '待辦' },
              { value: 'in_progress', label: '進行中' },
              { value: 'completed', label: '已完成' },
              { value: 'filed', label: '已申報' },
              { value: 'overdue', label: '逾期' }
            ]}
          />
          <Button type="primary" onClick={() => void loadTasks()}>
            查詢
          </Button>
          <Button
            onClick={() => {
              setCustomerIdFilter(undefined);
              setAssigneeFilter(undefined);
              setTaxTypeFilter(undefined);
              setYearFilter(undefined);
              setMonthFilter(undefined);
              setStatusFilter(undefined);
              void window.accountingApi.listTasks({}).then((result) => setTasks(result.items));
            }}
          >
            清除篩選
          </Button>
          <Button onClick={openCreateModal}>新增任務</Button>
          <Button
            type="dashed"
            onClick={() => {
              const now = new Date();
              copyForm.setFieldsValue({
                targetYear: now.getFullYear(),
                targetMonth: now.getMonth() + 1
              });
              setIsCopyModalOpen(true);
            }}
          >
            複製上期資料
          </Button>
        </Space>
      </Card>

      <Card>
        <Table<TaskItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={tasks}
          pagination={{ pageSize: 12 }}
          scroll={{ x: 1600 }}
        />
      </Card>

      <Modal
        title={editingTask ? '編輯任務' : '新增任務'}
        open={isModalOpen}
        onOk={() => void submitTask()}
        onCancel={() => setIsModalOpen(false)}
        okText={editingTask ? '儲存變更' : '新增'}
        cancelText="取消"
        confirmLoading={saving}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            label="客戶（必填）"
            name="customerId"
            rules={[{ required: true, message: '請選擇客戶' }]}
          >
            <Select options={customers.map((item) => ({ value: item.id, label: item.companyName }))} />
          </Form.Item>

          <Space style={{ width: '100%' }} wrap>
            <Form.Item
              label="任務類型（必填）"
              name="taskType"
              rules={[{ required: true, message: '請輸入任務類型' }]}
              style={{ width: 180 }}
            >
              <Input />
            </Form.Item>
            <Form.Item label="稅目（選填）" name="taxType" style={{ width: 180 }}>
              <Select
                allowClear
                options={taxTypeOptions.map((value) => ({ value, label: value }))}
              />
            </Form.Item>
            <Form.Item
              label="期別年份（必填）"
              name="periodYear"
              rules={[{ required: true, message: '請選擇年份' }]}
              style={{ width: 150 }}
            >
              <Select options={yearOptions()} />
            </Form.Item>
            <Form.Item
              label="期別月份（必填）"
              name="periodMonth"
              rules={[{ required: true, message: '請選擇月份' }]}
              style={{ width: 140 }}
            >
              <Select options={monthOptions()} />
            </Form.Item>
          </Space>

          <Space style={{ width: '100%' }} wrap>
            <Form.Item label="到期日（選填，未填則套用模板）" name="dueDate" style={{ width: 220 }}>
              <DatePicker format="YYYY-MM-DD" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              label="狀態（必填）"
              name="status"
              rules={[{ required: true, message: '請選擇狀態' }]}
              style={{ width: 180 }}
            >
              <Select
                options={[
                  { value: 'pending', label: '待辦' },
                  { value: 'in_progress', label: '進行中' },
                  { value: 'completed', label: '已完成' },
                  { value: 'filed', label: '已申報' }
                ]}
              />
            </Form.Item>
            <Form.Item label="承辦人（選填）" name="assigneeUser" style={{ width: 180 }}>
              <Input />
            </Form.Item>
            <Form.Item label="提醒天數（選填）" name="reminderDaysBefore" style={{ width: 140 }}>
              <InputNumber min={0} max={30} style={{ width: '100%' }} />
            </Form.Item>
          </Space>

          <Form.Item label="備註（選填）" name="note">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="複製上期資料"
        open={isCopyModalOpen}
        onOk={() => void submitCopyPrevious()}
        onCancel={() => setIsCopyModalOpen(false)}
        okText="開始複製"
        cancelText="取消"
        confirmLoading={copying}
      >
        <Form form={copyForm} layout="vertical">
          <Space style={{ width: '100%' }} wrap>
            <Form.Item
              label="目標年份（必填）"
              name="targetYear"
              rules={[{ required: true, message: '請選擇目標年份' }]}
              style={{ width: 180 }}
            >
              <Select options={yearOptions()} />
            </Form.Item>
            <Form.Item
              label="目標月份（必填）"
              name="targetMonth"
              rules={[{ required: true, message: '請選擇目標月份' }]}
              style={{ width: 180 }}
            >
              <Select options={monthOptions()} />
            </Form.Item>
            <Form.Item label="稅目（選填）" name="taxType" style={{ width: 220 }}>
              <Select
                allowClear
                options={taxTypeOptions.map((value) => ({ value, label: value }))}
              />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </Space>
  );
}
