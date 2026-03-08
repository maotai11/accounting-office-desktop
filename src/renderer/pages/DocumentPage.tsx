import { Button, Card, Form, Input, Select, Space, Table, Typography, message as antdMessage } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useState } from 'react';
import { formatDateTimeZh } from '../utils/task';

interface DocumentItem {
  id: number;
  customerId: number | null;
  companyName: string | null;
  documentType: string;
  fileName: string;
  filePath: string;
  note: string | null;
  updatedAt: string;
}

export default function DocumentPage() {
  const [form] = Form.useForm();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: number; companyName: string }>>([]);
  const [baseDir, setBaseDir] = useState('');
  const [filePath, setFilePath] = useState('');

  const load = async () => {
    try {
      const [docs, customerRows] = await Promise.all([
        window.accountingApi.listDocuments(),
        window.accountingApi.listCustomers({})
      ]);
      setDocuments(docs);
      setCustomers(customerRows.items.map((item: any) => ({ id: item.id, companyName: item.companyName })));
    } catch (error) {
      antdMessage.error(error instanceof Error ? error.message : '讀取文件資料失敗');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const columns: ColumnsType<DocumentItem> = [
    { title: '客戶', dataIndex: 'companyName', key: 'companyName', width: 180, render: (v) => v || '-' },
    { title: '文件類型', dataIndex: 'documentType', key: 'documentType', width: 140 },
    { title: '檔名', dataIndex: 'fileName', key: 'fileName', width: 220 },
    { title: '路徑', dataIndex: 'filePath', key: 'filePath' },
    { title: '更新時間', dataIndex: 'updatedAt', key: 'updatedAt', width: 180, render: (v) => formatDateTimeZh(v) },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      render: (_v, row) => (
        <Space>
          <Button size="small" onClick={async () => {
          try {
            await window.accountingApi.openPath(row.filePath);
          } catch (error) {
            antdMessage.error(error instanceof Error ? error.message : '無法開啟檔案，請確認檔案是否存在');
          }
        }}>開啟檔案</Button>
        </Space>
      )
    }
  ];

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={16}>
      <Card title="文件管理基礎版">
        <Space wrap>
          <Input
            placeholder="客戶資料夾基底路徑"
            value={baseDir}
            onChange={(e) => setBaseDir(e.target.value)}
            style={{ width: 360 }}
          />
          <Button
            onClick={async () => {
              const selected = await window.accountingApi.selectDirectory();
              if (!selected.canceled && selected.directoryPath) setBaseDir(selected.directoryPath);
            }}
          >
            選擇資料夾
          </Button>
          <Button
            onClick={async () => {
              try {
                const customerId = form.getFieldValue('customerId');
                if (!customerId) { antdMessage.error('請先選擇客戶'); return; }
                const result = await window.accountingApi.createDocumentFolder({ customerId, baseDir });
                antdMessage.success(`已建立資料夾：${result.folderPath}`);
              } catch (error) {
                antdMessage.error(error instanceof Error ? error.message : '建立資料夾失敗');
              }
            }}
          >
            建立客戶資料夾
          </Button>
        </Space>

        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Space wrap align="start">
            <Form.Item label="客戶" name="customerId" rules={[{ required: true, message: '請選擇客戶' }]}>
              <Select style={{ width: 220 }} options={customers.map((c) => ({ value: c.id, label: c.companyName }))} />
            </Form.Item>
            <Form.Item label="文件類型" name="documentType" rules={[{ required: true, message: '請輸入文件類型' }]}>
              <Input style={{ width: 180 }} />
            </Form.Item>
            <Form.Item label="檔案路徑" name="filePath" rules={[{ required: true, message: '請輸入檔案路徑' }]}>
              <Input style={{ width: 360 }} value={filePath} onChange={(e) => setFilePath(e.target.value)} />
            </Form.Item>
            <Form.Item label="">
              <Button
                onClick={async () => {
                  const selected = await window.accountingApi.selectFile();
                  if (!selected.canceled && selected.filePath) {
                    form.setFieldValue('filePath', selected.filePath);
                    setFilePath(selected.filePath);
                  }
                }}
              >
                選擇檔案
              </Button>
            </Form.Item>
            <Form.Item label="備註" name="note">
              <Input style={{ width: 220 }} />
            </Form.Item>
            <Form.Item label="">
              <Button
                type="primary"
                onClick={async () => {
                  const values = await form.validateFields();
                  await window.accountingApi.addDocumentRecord(values);
                  antdMessage.success('文件路徑已記錄');
                  form.resetFields(['documentType', 'filePath', 'note']);
                  setFilePath('');
                  await load();
                }}
              >
                記錄文件路徑
              </Button>
            </Form.Item>
          </Space>
        </Form>

        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
          路徑操作支援 Windows 中文路徑；請使用「選擇檔案 / 選擇資料夾」避免手動輸入錯誤。
        </Typography.Paragraph>
      </Card>

      <Card>
        <Table rowKey="id" columns={columns} dataSource={documents} pagination={{ pageSize: 10 }} />
      </Card>
    </Space>
  );
}
