import { Button, Card, DatePicker, Form, Input, InputNumber, Select, Space, Table, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import { formatDateTimeZh } from '../utils/task';

interface AssetItem {
  id: number;
  assetName: string;
  acquiredDate: string;
  originalCost: number;
  usefulYears: number;
  depreciationMethod: 'straight_line';
  annualDepreciation: number;
  monthlyDepreciation: number;
  note: string | null;
  updatedAt: string;
}

export default function ReportPage() {
  const [form] = Form.useForm();
  const [items, setItems] = useState<AssetItem[]>([]);

  const load = async () => {
    const rows = await window.accountingApi.listAssets();
    setItems(rows);
  };

  useEffect(() => {
    void load();
  }, []);

  const columns: ColumnsType<AssetItem> = [
    { title: '資產名稱', dataIndex: 'assetName', key: 'assetName', width: 180 },
    { title: '取得日期', dataIndex: 'acquiredDate', key: 'acquiredDate', width: 120 },
    { title: '原始成本', dataIndex: 'originalCost', key: 'originalCost', width: 120 },
    { title: '耐用年數', dataIndex: 'usefulYears', key: 'usefulYears', width: 100 },
    { title: '折舊方法', dataIndex: 'depreciationMethod', key: 'depreciationMethod', width: 120, render: () => '直線法' },
    { title: '年折舊', dataIndex: 'annualDepreciation', key: 'annualDepreciation', width: 120 },
    { title: '月折舊', dataIndex: 'monthlyDepreciation', key: 'monthlyDepreciation', width: 120 },
    { title: '更新時間', dataIndex: 'updatedAt', key: 'updatedAt', width: 170, render: (v) => formatDateTimeZh(v) },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: (_v, row) => (
        <Button
          danger
          size="small"
          onClick={async () => {
            await window.accountingApi.deleteAsset(row.id);
            message.success('固定資產已刪除');
            await load();
          }}
        >
          刪除
        </Button>
      )
    }
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title="固定資產管理基礎版">
        <Form form={form} layout="inline">
          <Form.Item label="資產名稱" name="assetName" rules={[{ required: true, message: '請輸入資產名稱' }]}>
            <Input style={{ width: 160 }} />
          </Form.Item>
          <Form.Item label="取得日期" name="acquiredDate" rules={[{ required: true, message: '請選擇取得日期' }]}>
            <DatePicker format="YYYY-MM-DD" style={{ width: 130 }} />
          </Form.Item>
          <Form.Item label="原始成本" name="originalCost" rules={[{ required: true, message: '請輸入原始成本' }]}>
            <InputNumber min={0} style={{ width: 130 }} />
          </Form.Item>
          <Form.Item label="耐用年數" name="usefulYears" rules={[{ required: true, message: '請輸入耐用年數' }]}>
            <InputNumber min={1} style={{ width: 120 }} />
          </Form.Item>
          <Form.Item label="折舊方法" name="depreciationMethod" initialValue="straight_line">
            <Select style={{ width: 120 }} options={[{ value: 'straight_line', label: '直線法' }]} />
          </Form.Item>
          <Form.Item label="備註" name="note">
            <Input style={{ width: 180 }} />
          </Form.Item>
          <Form.Item>
            <Button
              type="primary"
              onClick={async () => {
                const values = await form.validateFields();
                await window.accountingApi.createAsset({
                  ...values,
                  acquiredDate: (values.acquiredDate as Dayjs).format('YYYY-MM-DD')
                });
                message.success('固定資產已新增');
                form.resetFields();
                await load();
              }}
            >
              新增資產
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Card>
        <Table rowKey="id" columns={columns} dataSource={items} pagination={{ pageSize: 10 }} />
      </Card>
    </Space>
  );
}
