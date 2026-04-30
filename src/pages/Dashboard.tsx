import { Package, AlertTriangle, ArrowDownToLine, ArrowUpFromLine, TrendingUp, Clock, type LucideIcon } from 'lucide-react';
import { formatNumberVN, formatVND } from '../lib/format';

interface Kpi {
  key?: string;
  label: string;
  value: string;
  trend?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger';
  icon: LucideIcon;
}

export default function Dashboard() {
  const kpis: Kpi[] = [
    { label: 'Giá trị tồn kho', value: formatVND(0), trend: '— so với hôm qua', tone: 'primary', icon: Package },
    { label: 'Phiếu nhập hôm nay', value: formatNumberVN(0), tone: 'success', icon: ArrowDownToLine },
    { label: 'Phiếu xuất hôm nay', value: formatNumberVN(0), tone: 'warning', icon: ArrowUpFromLine },
    { label: 'Cảnh báo', value: formatNumberVN(0), tone: 'danger', icon: AlertTriangle },
  ];
  const alerts: { text: string; level: 'warning' | 'danger' }[] = [];

  return (
    <div className="p-4 md:p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Tổng quan</h1>
        <p className="text-sm text-muted-foreground">Trạng thái vận hành kho theo thời gian thực</p>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <KpiCard
            key={k.label}
            label={k.label}
            value={k.value}
            trend={k.trend}
            tone={k.tone}
            icon={k.icon}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" />Nhập / Xuất 30 ngày</h2>
            <span className="text-xs text-muted-foreground">Moving avg</span>
          </div>
          <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground border border-dashed border-border rounded-md">
            Chưa có giao dịch để vẽ biểu đồ.
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-5 lg:sticky lg:top-20 self-start">
          <h2 className="text-base font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" /> Cảnh báo Action
          </h2>
          {alerts.length === 0 ? (
            <div className="rounded-md bg-success/10 text-success border border-success/30 p-3 text-sm">
              ✅ Trạng thái ổn định.
            </div>
          ) : (
            <ul className="space-y-2">
              {alerts.map((a, i) => (
                <li key={i} className={`tag ${a.level === 'danger' ? 'tag-danger' : 'tag-warning'} w-full`}>
                  {a.text}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> Đồng bộ realtime</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, trend, tone = 'primary', icon: Icon }: Kpi) {
  const toneCls =
    tone === 'success' ? 'text-success bg-success/10'
    : tone === 'warning' ? 'text-warning bg-warning/10'
    : tone === 'danger' ? 'text-danger bg-danger/10'
    : 'text-primary bg-primary/10';
  return (
    <div className="bg-card border border-border rounded-lg p-4 hover:shadow-sm transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className={`h-8 w-8 rounded-md inline-flex items-center justify-center ${toneCls}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="text-2xl font-bold tracking-tight tabular">{value}</div>
      {trend && <div className="text-[11px] text-muted-foreground mt-1">{trend}</div>}
    </div>
  );
}
