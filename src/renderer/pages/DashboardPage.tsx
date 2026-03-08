import { Button, Card, Col, Row, Space, Statistic, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useState } from 'react';
import { formatDateTime } from '../utils/customer';

interface RecentCustomer {
  id: number;
  companyName: string;
  unifiedNo: string | null;
  assigneeUser: string | null;
  createdAt: string;
}

interface DashboardSummary {
  totalCustomers: number;
  activeCases: number;
  overdueTasks: number;
  upcomingDueTasks: number;
  recentCustomers: RecentCustomer[];
}

const { Title } = Typography;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return '讀取儀表板資料失敗';
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const loadSummary = async () => {
    setLoading(true);
    try {
      const result = await window.accountingApi.getDashboardSummary();
      setSummary(result);
      setErrorMessage('');
    } catch (error) {
      setSummary(null);
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSummary();
  }, []);

  const recentColumns: ColumnsType<RecentCustomer> = [
    {
      title: '公司名稱',
      dataIndex: 'companyName',
      key: 'companyName'
    },
    {
      title: '統一編號',
      dataIndex: 'unifiedNo',
      key: 'unifiedNo',
      width: 130,
      render: (value: string | null) => value || '-'
    },
    {
      title: '承辦人',
      dataIndex: 'assigneeUser',
      key: 'assigneeUser',
      width: 120,
      render: (value: string | null) => value || '-'
    },
    {
      title: '建立時間',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (value: string) => formatDateTime(value)
    }
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card>
        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
          <Title level={4} style={{ margin: 0 }}>
            儀表板概覽
          </Title>
          <Button onClick={() => void loadSummary()} loading={loading}>
            重新整理
          </Button>
        </Space>
      </Card>

      <Row gutter={16}>
        <Col span={6}>
          <Card loading={loading}>
            <Statistic title="客戶總數" value={summary?.totalCustomers ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card loading={loading}>
            <Statistic title="進行中案件數" value={summary?.activeCases ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card loading={loading}>
            <Statistic
              title="即將到期（7天內）"
              value={summary?.upcomingDueTasks ?? 0}
              valueStyle={{ color: (summary?.upcomingDueTasks ?? 0) > 0 ? '#fa8c16' : undefined }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card loading={loading}>
            <Statistic
              title="逾期任務數"
              value={summary?.overdueTasks ?? 0}
              valueStyle={{ color: (summary?.overdueTasks ?? 0) > 0 ? '#cf1322' : undefined }}
              suffix={
                <Tag color={(summary?.overdueTasks ?? 0) > 0 ? 'error' : 'success'}>
                  {(summary?.overdueTasks ?? 0) > 0 ? '需處理' : '正常'}
                </Tag>
              }
            />
          </Card>
        </Col>
      </Row>

      <Card title="最近新增客戶">
        <Table<RecentCustomer>
          rowKey="id"
          columns={recentColumns}
          dataSource={summary?.recentCustomers ?? []}
          loading={loading}
          pagination={false}
          locale={{ emptyText: loading ? '載入中...' : errorMessage || '尚無客戶資料' }}
        />
      </Card>
    </Space>
  );
}
