import {
  Calendar,
  Card,
  List,
  Select,
  Space,
  Tag,
  Typography,
  message
} from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { formatDateTimeZh, taskStatusColor, taskStatusLabel } from '../utils/task';

interface CalendarEventItem {
  id: number;
  customerId: number | null;
  filingTaskId: number | null;
  eventType: string;
  title: string;
  startAt: string;
  endAt: string | null;
  status: string;
  note: string | null;
  companyName: string | null;
}

const { Text } = Typography;

export default function CalendarPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadEvents = async (targetYear: number, targetMonth: number) => {
    setLoading(true);
    try {
      const data = await window.accountingApi.getCalendarMonthEvents(targetYear, targetMonth);
      setEvents(data);
    } catch (error) {
      const messageText = error instanceof Error ? error.message : '讀取行事曆事件失敗';
      message.error(messageText);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEvents(year, month);
  }, [year, month]);

  const grouped = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const event of events) {
      const key = dayjs(event.startAt).format('YYYY-MM-DD');
      const current = map.get(key) ?? [];
      current.push(event);
      map.set(key, current);
    }
    return map;
  }, [events]);

  const dateCellRender = (value: Dayjs) => {
    const key = value.format('YYYY-MM-DD');
    const dayEvents = grouped.get(key) ?? [];

    return (
      <ul style={{ margin: 0, paddingLeft: 16 }}>
        {dayEvents.slice(0, 3).map((item) => (
          <li key={item.id}>
            <Tag color={taskStatusColor[item.status] ?? 'default'} style={{ marginRight: 4 }}>
              {taskStatusLabel[item.status] ?? item.status}
            </Tag>
            <Text style={{ fontSize: 12 }}>{item.title}</Text>
          </li>
        ))}
        {dayEvents.length > 3 ? <li>還有 {dayEvents.length - 3} 筆</li> : null}
      </ul>
    );
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title="行事曆（月視圖）" loading={loading}>
        <Space style={{ marginBottom: 16 }}>
          <Select
            value={year}
            onChange={(value) => setYear(value)}
            options={Array.from({ length: 7 }, (_v, idx) => {
              const y = now.getFullYear() - 3 + idx;
              return { value: y, label: `${y} 年` };
            })}
            style={{ width: 120 }}
          />
          <Select
            value={month}
            onChange={(value) => setMonth(value)}
            options={Array.from({ length: 12 }, (_v, idx) => ({
              value: idx + 1,
              label: `${idx + 1} 月`
            }))}
            style={{ width: 120 }}
          />
        </Space>

        <Calendar
          value={dayjs(`${year}-${String(month).padStart(2, '0')}-01`)}
          onPanelChange={(value) => {
            setYear(value.year());
            setMonth(value.month() + 1);
          }}
          cellRender={(value) => dateCellRender(value)}
          fullscreen={false}
        />
      </Card>

      <Card title="本月事件明細">
        <List
          dataSource={events}
          locale={{ emptyText: '本月尚無事件' }}
          renderItem={(item) => (
            <List.Item>
              <List.Item.Meta
                title={
                  <Space>
                    <Tag color={taskStatusColor[item.status] ?? 'default'}>
                      {taskStatusLabel[item.status] ?? item.status}
                    </Tag>
                    <span>{item.title}</span>
                  </Space>
                }
                description={`時間：${formatDateTimeZh(item.startAt)} | 客戶：${item.companyName ?? '-'} | 備註：${
                  item.note ?? '-'
                }`}
              />
            </List.Item>
          )}
        />
      </Card>
    </Space>
  );
}
