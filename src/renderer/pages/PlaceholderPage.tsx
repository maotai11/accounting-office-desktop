import { Card, Typography } from 'antd';

const { Paragraph, Title } = Typography;

interface PlaceholderPageProps {
  title: string;
  description: string;
}

export default function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <Card>
      <Title level={3}>{title}</Title>
      <Paragraph>{description}</Paragraph>
      <Paragraph type="secondary">此頁面尚未實作完整功能，將於後續版本逐步擴充。</Paragraph>
    </Card>
  );
}
