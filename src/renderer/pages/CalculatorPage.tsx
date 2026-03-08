import {
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useMemo, useState } from 'react';
import { formatDateTimeZh } from '../utils/task';

type CalculatorType =
  | 'labor_insurance'
  | 'health_insurance'
  | 'labor_pension'
  | 'withholding_basic'
  | 'vat_basic';

interface CalculationResult {
  historyId: number;
  calculatorType: CalculatorType;
  inputSummary: Record<string, string | number>;
  details: Array<{ label: string; value: string | number }>;
  finalResult: Record<string, string | number>;
  rule: {
    version: number;
    effectiveFrom: string | null;
    effectiveTo: string | null;
  };
  references: Array<{
    resultKey: string;
    text: string;
    source: string;
    version: number;
  }>;
  amountAlerts: Array<{
    level: 'info' | 'warning';
    message: string;
    source: string;
    version: number | null;
  }>;
  riskAlerts: Array<{
    level: 'info' | 'warning';
    message: string;
    source: string;
    version: number | null;
  }>;
}

interface TemplateItem {
  id: number;
  calculatorType: CalculatorType;
  templateName: string;
  input: Record<string, unknown>;
  updatedAt: string;
}

interface HistoryItem {
  id: number;
  calculatorType: string;
  ruleVersion: number | null;
  executedBy: string | null;
  createdAt: string;
}

const calculatorOptions = [
  { value: 'labor_insurance', label: '勞保計算' },
  { value: 'health_insurance', label: '健保計算' },
  { value: 'labor_pension', label: '勞退計算' },
  { value: 'withholding_basic', label: '薪資扣繳基礎版' },
  { value: 'vat_basic', label: '營業稅基本試算' }
] as const;

function getFieldSchema(type: CalculatorType) {
  switch (type) {
    case 'labor_insurance':
      return [{ name: 'monthlySalary', label: '月投保薪資', required: true }];
    case 'health_insurance':
      return [
        { name: 'monthlySalary', label: '月投保薪資', required: true },
        { name: 'dependents', label: '眷屬人數', required: false }
      ];
    case 'labor_pension':
      return [{ name: 'monthlySalary', label: '月提繳工資', required: true }];
    case 'withholding_basic':
      return [{ name: 'monthlySalary', label: '月薪資', required: true }];
    case 'vat_basic':
      return [
        { name: 'taxableSales', label: '銷項金額', required: true },
        { name: 'taxablePurchases', label: '進項金額', required: true }
      ];
    default:
      return [];
  }
}

export default function CalculatorPage() {
  const [form] = Form.useForm<Record<string, number>>();
  const [calculatorType, setCalculatorType] = useState<CalculatorType>('labor_insurance');
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | undefined>(undefined);
  const [templateName, setTemplateName] = useState('');
  const [loading, setLoading] = useState(false);
  const [exportingId, setExportingId] = useState<number | null>(null);

  const schema = useMemo(() => getFieldSchema(calculatorType), [calculatorType]);

  const loadSideData = async () => {
    try {
      const [tpl, his] = await Promise.all([
        window.accountingApi.listCalculatorTemplates(calculatorType),
        window.accountingApi.listCalculatorHistory(calculatorType)
      ]);
      setTemplates(tpl);
      setHistory(his);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '讀取計算工具資料失敗');
    }
  };

  useEffect(() => {
    form.resetFields();
    setResult(null);
    setSelectedTemplateId(undefined);
    setTemplateName('');
    void loadSideData();
  }, [calculatorType]);

  const runCalculation = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      const calcResult = await window.accountingApi.calculate({
        calculatorType,
        input: values,
        executedBy: '桌面使用者'
      });

      setResult(calcResult);
      message.success('計算完成');
      await loadSideData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const saveTemplate = async () => {
    try {
      const values = await form.validateFields();
      if (!templateName.trim()) {
        message.error('請先輸入範本名稱');
        return;
      }

      await window.accountingApi.saveCalculatorTemplate({
        calculatorType,
        templateName: templateName.trim(),
        input: values
      });

      message.success('範本已儲存');
      await loadSideData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    }
  };

  const applyTemplate = (templateId: number) => {
    setSelectedTemplateId(templateId);
    const template = templates.find((item) => item.id === templateId);
    if (!template) {
      return;
    }

    const values: Record<string, number> = {};
    for (const field of schema) {
      const raw = template.input[field.name];
      if (typeof raw === 'number') {
        values[field.name] = raw;
      }
    }
    form.setFieldsValue(values);
  };

  const exportCsv = async (historyId: number) => {
    try {
      setExportingId(historyId);
      const resultExport = await window.accountingApi.exportCalculationCsv(historyId);
      message.success(`CSV 已匯出：${resultExport.filePath}`);
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setExportingId(null);
    }
  };

  const historyColumns: ColumnsType<HistoryItem> = [
    {
      title: '時間',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (value: string) => formatDateTimeZh(value)
    },
    {
      title: '規則版本',
      dataIndex: 'ruleVersion',
      key: 'ruleVersion',
      width: 120,
      render: (value: number | null) => (value ? `v${value}` : '-')
    },
    {
      title: '執行者',
      dataIndex: 'executedBy',
      key: 'executedBy',
      width: 140,
      render: (value: string | null) => value || '-'
    },
    {
      title: '匯出',
      key: 'action',
      width: 120,
      render: (_value, row) => (
        <Button
          size="small"
          onClick={() => void exportCsv(row.id)}
          loading={exportingId === row.id}
        >
          匯出 CSV
        </Button>
      )
    }
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title="高頻核心計算工具">
        <Space wrap>
          <span>計算器：</span>
          <Select
            value={calculatorType}
            onChange={(value) => setCalculatorType(value as CalculatorType)}
            options={calculatorOptions.map((item) => ({ value: item.value, label: item.label }))}
            style={{ width: 240 }}
          />

          <Select
            placeholder="套用範本"
            value={selectedTemplateId}
            onChange={applyTemplate}
            allowClear
            style={{ width: 240 }}
            options={templates.map((item) => ({ value: item.id, label: item.templateName }))}
          />

          <Input
            placeholder="輸入範本名稱"
            value={templateName}
            onChange={(event) => setTemplateName(event.target.value)}
            style={{ width: 220 }}
          />

          <Button onClick={() => void saveTemplate()}>儲存常用範本</Button>
        </Space>
      </Card>

      <Card title="輸入表單">
        <Form form={form} layout="vertical">
          <Space wrap>
            {schema.map((field) => (
              <Form.Item
                key={field.name}
                label={`${field.label}${field.required ? '（必填）' : '（選填）'}`}
                name={field.name}
                rules={
                  field.required
                    ? [{ required: true, message: `請輸入${field.label}` }]
                    : undefined
                }
                style={{ width: 220 }}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            ))}
          </Space>
        </Form>

        <Button type="primary" loading={loading} onClick={() => void runCalculation()}>
          立即計算
        </Button>
      </Card>

      <Card title="計算結果">
        {!result ? (
          <Typography.Text type="secondary">尚未執行計算</Typography.Text>
        ) : (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Descriptions column={1} bordered size="small" title="使用規則資訊">
              <Descriptions.Item label="規則版本">v{result.rule.version}</Descriptions.Item>
              <Descriptions.Item label="生效起">{result.rule.effectiveFrom || '-'}</Descriptions.Item>
              <Descriptions.Item label="生效迄">{result.rule.effectiveTo || '目前有效'}</Descriptions.Item>
            </Descriptions>

            <Descriptions column={1} bordered size="small" title="輸入摘要">
              {Object.entries(result.inputSummary).map(([key, value]) => (
                <Descriptions.Item key={key} label={key}>
                  {value}
                </Descriptions.Item>
              ))}
            </Descriptions>

            <Descriptions column={1} bordered size="small" title="計算明細">
              {result.details.map((item) => (
                <Descriptions.Item key={item.label} label={item.label}>
                  {item.value}
                </Descriptions.Item>
              ))}
            </Descriptions>

            <Descriptions column={1} bordered size="small" title="最終結果">
              {Object.entries(result.finalResult).map(([key, value]) => (
                <Descriptions.Item key={key} label={key}>
                  <Tag color="blue">{value}</Tag>
                </Descriptions.Item>
              ))}
            </Descriptions>

            <Descriptions column={1} bordered size="small" title="法條依據（可追溯）">
              {result.references.length === 0 ? (
                <Descriptions.Item label="系統提示">資料不足，無法判定</Descriptions.Item>
              ) : (
                result.references.map((ref) => (
                  <Descriptions.Item key={`${ref.resultKey}-${ref.source}`} label={ref.resultKey}>
                    <Space direction="vertical" size={2}>
                      <Typography.Text>{ref.text}</Typography.Text>
                      <Typography.Text type="secondary">
                        依據來源：{ref.source} / v{ref.version}
                      </Typography.Text>
                    </Space>
                  </Descriptions.Item>
                ))
              )}
            </Descriptions>

            <Descriptions column={1} bordered size="small" title="金額異常提醒（規則型）">
              {result.amountAlerts.map((item, idx) => (
                <Descriptions.Item key={`amount-${idx}`} label={item.level === 'warning' ? '警示' : '資訊'}>
                  <Space direction="vertical" size={2}>
                    <Typography.Text>{item.message}</Typography.Text>
                    <Typography.Text type="secondary">
                      依據來源：{item.source}
                      {item.version ? ` / v${item.version}` : ''}
                    </Typography.Text>
                  </Space>
                </Descriptions.Item>
              ))}
            </Descriptions>

            <Descriptions column={1} bordered size="small" title="稅務風險提示（規則型）">
              {result.riskAlerts.map((item, idx) => (
                <Descriptions.Item key={`risk-${idx}`} label={item.level === 'warning' ? '警示' : '資訊'}>
                  <Space direction="vertical" size={2}>
                    <Typography.Text>{item.message}</Typography.Text>
                    <Typography.Text type="secondary">
                      依據來源：{item.source}
                      {item.version ? ` / v${item.version}` : ''}
                    </Typography.Text>
                  </Space>
                </Descriptions.Item>
              ))}
            </Descriptions>
          </Space>
        )}
      </Card>

      <Card title="計算歷程（可匯出）">
        <Table<HistoryItem>
          rowKey="id"
          columns={historyColumns}
          dataSource={history}
          pagination={{ pageSize: 8 }}
          locale={{ emptyText: '尚無計算歷程' }}
        />
      </Card>
    </Space>
  );
}
