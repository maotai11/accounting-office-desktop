import { Button, Card, Input, Select, Space, Switch, Table, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useState } from 'react';

interface RuleVersionItem {
  ruleType: string;
  ruleName: string;
  version: number;
}

interface FaqItem {
  id: number;
  category: string;
  question: string;
  answer: string;
  keywords: string[];
  isCommon: boolean;
  source: string;
}

interface RegulationDiffItem {
  articleCode: string;
  title: string;
  localVersion: number;
  packageVersion: number;
  changeType: string;
  source: string;
}

export default function SettingsPage() {
  const [appInfo, setAppInfo] = useState<{ appName: string; version: string; dbPath: string } | null>(null);
  const [ruleVersions, setRuleVersions] = useState<RuleVersionItem[]>([]);
  const [selectedAction, setSelectedAction] = useState<'vacuum' | 'integrity_check'>('integrity_check');
  const [faqCategories, setFaqCategories] = useState<string[]>([]);
  const [faqKeyword, setFaqKeyword] = useState('');
  const [faqCategory, setFaqCategory] = useState('全部');
  const [faqOnlyCommon, setFaqOnlyCommon] = useState(false);
  const [faqItems, setFaqItems] = useState<FaqItem[]>([]);
  const [regulationDiff, setRegulationDiff] = useState<{ packageVersion: string; changedArticles: RegulationDiffItem[] } | null>(
    null
  );

  const load = async () => {
    try {
      const [info, versions, categories] = await Promise.all([
        window.accountingApi.getAppInfo(),
        window.accountingApi.getRuleVersions(),
        window.accountingApi.listFaqCategories()
      ]);
      setAppInfo(info);
      setRuleVersions(versions);
      setFaqCategories(categories);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '讀取系統資訊失敗');
    }
  };

  const loadFaq = async () => {
    try {
      const items = await window.accountingApi.listFaqArticles({
        keyword: faqKeyword.trim() || undefined,
        category: faqCategory === '全部' ? undefined : faqCategory,
        onlyCommon: faqOnlyCommon
      });
      setFaqItems(items);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '讀取 FAQ 失敗');
    }
  };

  useEffect(() => {
    void load();
    void loadFaq();
  }, []);

  const columns: ColumnsType<RuleVersionItem> = [
    { title: '規則類型', dataIndex: 'ruleType', key: 'ruleType', width: 180 },
    { title: '規則名稱', dataIndex: 'ruleName', key: 'ruleName' },
    { title: '目前版本', dataIndex: 'version', key: 'version', width: 120 }
  ];

  const regulationDiffColumns: ColumnsType<RegulationDiffItem> = [
    { title: '法條代碼', dataIndex: 'articleCode', key: 'articleCode', width: 140 },
    { title: '法條名稱', dataIndex: 'title', key: 'title' },
    { title: '本地版本', dataIndex: 'localVersion', key: 'localVersion', width: 110 },
    { title: '資料包版本', dataIndex: 'packageVersion', key: 'packageVersion', width: 120 },
    {
      title: '變更類型',
      dataIndex: 'changeType',
      key: 'changeType',
      width: 120,
      render: (value: string) => <Tag color={value === '版本更新' ? 'orange' : 'blue'}>{value}</Tag>
    }
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title="系統資訊">
        <Typography.Paragraph>系統名稱：{appInfo?.appName || '-'}</Typography.Paragraph>
        <Typography.Paragraph>系統版本：{appInfo?.version || '-'}</Typography.Paragraph>
        <Typography.Paragraph>資料庫位置：{appInfo?.dbPath || '-'}</Typography.Paragraph>
      </Card>

      <Card title="規則版本">
        <Space style={{ marginBottom: 12 }}>
          <Button
            onClick={async () => {
              try {
                const file = await window.accountingApi.selectFile([{ name: '規則更新包', extensions: ['json'] }]);
                if (file.canceled || !file.filePath) return;
                const result = await window.accountingApi.importRulesPackage(file.filePath);
                message.success(`規則更新完成，共 ${result.importedCount} 筆`);
                await load();
              } catch (error) {
                message.error(error instanceof Error ? error.message : '規則更新包匯入失敗');
              }
            }}
          >
            匯入規則更新包(JSON)
          </Button>
        </Space>
        <Table
          rowKey={(row) => `${row.ruleType}-${row.ruleName}`}
          columns={columns}
          dataSource={ruleVersions}
          pagination={{ pageSize: 8 }}
        />
      </Card>

      <Card title="FAQ 知識庫（本地版）">
        <Space wrap style={{ marginBottom: 12 }}>
          <Input
            placeholder="關鍵字搜尋（例如：營業稅）"
            value={faqKeyword}
            onChange={(event) => setFaqKeyword(event.target.value)}
            style={{ width: 260 }}
          />
          <Select
            value={faqCategory}
            onChange={setFaqCategory}
            style={{ width: 200 }}
            options={[{ value: '全部', label: '全部分類' }, ...faqCategories.map((item) => ({ value: item, label: item }))]}
          />
          <Space>
            <Typography.Text>僅顯示常見問題</Typography.Text>
            <Switch checked={faqOnlyCommon} onChange={setFaqOnlyCommon} />
          </Space>
          <Button type="primary" onClick={() => void loadFaq()}>
            查詢 FAQ
          </Button>
        </Space>
        <Table<FaqItem>
          rowKey="id"
          dataSource={faqItems}
          pagination={{ pageSize: 6 }}
          locale={{ emptyText: '找不到符合條件的 FAQ，請嘗試其他關鍵字' }}
          columns={[
            { title: '分類', dataIndex: 'category', key: 'category', width: 120 },
            {
              title: '常見',
              dataIndex: 'isCommon',
              key: 'isCommon',
              width: 80,
              render: (value: boolean) => (value ? <Tag color="green">常見</Tag> : <Tag>一般</Tag>)
            },
            { title: '問題', dataIndex: 'question', key: 'question', width: 280 },
            { title: '回答', dataIndex: 'answer', key: 'answer' },
            {
              title: '依據來源',
              dataIndex: 'source',
              key: 'source',
              width: 300,
              render: (value: string) => <Typography.Text type="secondary">{value}</Typography.Text>
            }
          ]}
        />
      </Card>

      <Card title="法規修改追蹤（基礎版）">
        <Space style={{ marginBottom: 12 }}>
          <Button
            onClick={async () => {
              try {
                const file = await window.accountingApi.selectFile([{ name: '法規資料包', extensions: ['json'] }]);
                if (file.canceled || !file.filePath) return;
                const diff = await window.accountingApi.compareRegulationPackage(file.filePath);
                setRegulationDiff(diff);
                if (diff.changedArticles.length === 0) {
                  message.info('未偵測到法條版本差異');
                } else {
                  message.success(`偵測到 ${diff.changedArticles.length} 筆法條更新`);
                }
              } catch (error) {
                message.error(error instanceof Error ? error.message : '法規資料包比對失敗');
              }
            }}
          >
            比較本地法規資料包
          </Button>
        </Space>
        <Typography.Paragraph type="secondary">資料包版本：{regulationDiff?.packageVersion ?? '-'}</Typography.Paragraph>
        <Table<RegulationDiffItem>
          rowKey={(row) => row.articleCode}
          columns={regulationDiffColumns}
          dataSource={regulationDiff?.changedArticles ?? []}
          pagination={{ pageSize: 6 }}
          locale={{ emptyText: '尚未載入比對結果' }}
        />
        {(regulationDiff?.changedArticles ?? []).length > 0 ? (
          <Typography.Paragraph type="secondary">
            依據來源：{regulationDiff?.changedArticles[0].source}
          </Typography.Paragraph>
        ) : null}
      </Card>

      <Card title="資料庫維護工具入口">
        <Space>
          <Select
            value={selectedAction}
            onChange={(value) => setSelectedAction(value)}
            options={[
              { value: 'integrity_check', label: '完整性檢查' },
              { value: 'vacuum', label: 'VACUUM 最佳化' }
            ]}
            style={{ width: 180 }}
          />
          <Button
            type="primary"
            onClick={async () => {
              try {
                const result = await window.accountingApi.runDbMaintenance(selectedAction);
                message.info(result.message);
              } catch (error) {
                message.error(error instanceof Error ? error.message : '資料庫維護操作失敗');
              }
            }}
          >
            執行
          </Button>
        </Space>
      </Card>
    </Space>
  );
}
