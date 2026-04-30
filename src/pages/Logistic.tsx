import { Truck, Container, FileBadge, AlertTriangle } from 'lucide-react';

export default function Logistic() {
  return (
    <div className="p-4 md:p-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2"><Truck className="h-6 w-6 text-primary" /> Logistic & 3PL</h1>
        <p className="text-sm text-muted-foreground">Quản lý 3PL, container, bill, tờ khai hải quan (tuỳ bật theo org).</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card title="Container đang quản lý" icon={Container} value="0" tone="primary" />
        <Card title="Bill / Vận đơn" icon={FileBadge} value="0" tone="primary" />
        <Card title="Cảnh báo quá hạn free time" icon={AlertTriangle} value="0" tone="warning" />
      </div>

      <div className="bg-card border border-border rounded-lg p-5">
        <h2 className="font-semibold mb-2">Đối soát cước</h2>
        <p className="text-sm text-muted-foreground">Module cước & đối soát theo nhà vận chuyển sẽ kích hoạt sau khi cấu hình tích hợp GHN/GHTK/Viettel Post tại trang Quản trị.</p>
      </div>
    </div>
  );
}

function Card({ title, value, icon: Icon, tone }: { title: string; value: string; icon: any; tone: 'primary' | 'warning' }) {
  const cls = tone === 'warning' ? 'text-warning bg-warning/10' : 'text-primary bg-primary/10';
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-muted-foreground">{title}</span>
        <span className={`h-8 w-8 rounded-md inline-flex items-center justify-center ${cls}`}><Icon className="h-4 w-4" /></span>
      </div>
      <div className="text-2xl font-bold tabular">{value}</div>
    </div>
  );
}
