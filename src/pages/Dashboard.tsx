import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, orderBy, where, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import {
  Package,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  TrendingUp,
  Clock,
  BarChart3,
  ShoppingCart,
  ArrowLeftRight,
  type LucideIcon,
} from 'lucide-react';
import { formatNumberVN, formatVND, formatDateVN } from '../lib/format';

interface Txn {
  id: string;
  type?: 'IN' | 'OUT';
  total?: number;
  status?: string;
  date?: string;
  createdAt?: any;
  items?: any[];
}

interface InventoryRow {
  sku: string;
  qty?: number;
  reorderPoint?: number;
  expiry?: string;
  name?: string;
}

interface OrderRow {
  id: string;
  status?: string;
  total?: number;
}

export default function Dashboard() {
  const { currentOrgId } = useAuth();
  const [txns, setTxns] = useState<Txn[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);

  useEffect(() => {
    if (!currentOrgId) return;
    const unsubs: (() => void)[] = [];

    // Transactions (last 90 days)
    const q1 = query(
      collection(db, 'organizations', currentOrgId, 'transactions'),
      orderBy('createdAt', 'desc'),
    );
    unsubs.push(onSnapshot(q1, (snap) => {
      const list: Txn[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setTxns(list);
    }, (e) => console.warn('txn snapshot', e)));

    // Inventory
    unsubs.push(onSnapshot(
      collection(db, 'organizations', currentOrgId, 'inventory'),
      (snap) => {
        const list: InventoryRow[] = [];
        snap.forEach((d) => list.push({ sku: d.id, ...(d.data() as any) }));
        setInventory(list);
      },
      (e) => console.warn('inventory snapshot', e),
    ));

    // Orders
    unsubs.push(onSnapshot(
      collection(db, 'organizations', currentOrgId, 'orders'),
      (snap) => {
        const list: OrderRow[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
        setOrders(list);
      },
      (e) => console.warn('orders snapshot', e),
    ));

    return () => unsubs.forEach((u) => u());
  }, [currentOrgId]);

  // Computed KPIs
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayISO = today.toISOString().slice(0, 10);

  const todayIn = txns.filter((t) => t.type === 'IN' && t.date?.startsWith(todayISO));
  const todayOut = txns.filter((t) => t.type === 'OUT' && t.date?.startsWith(todayISO));
  const totalInventoryValue = inventory.reduce((s, r) => s + (r.qty ?? 0), 0);

  // Alerts
  const alerts: { text: string; level: 'warning' | 'danger' }[] = [];
  inventory.forEach((r) => {
    if ((r.qty ?? 0) <= (r.reorderPoint ?? 0) && r.reorderPoint) {
      alerts.push({ text: `${r.name ?? r.sku}: dưới định mức (${formatNumberVN(r.qty ?? 0)}/${formatNumberVN(r.reorderPoint)})`, level: 'warning' });
    }
    if (r.expiry) {
      const diff = (new Date(r.expiry).getTime() - Date.now()) / (86400000);
      if (diff < 30 && diff > 0) {
        alerts.push({ text: `${r.name ?? r.sku}: sắp hết hạn (${formatDateVN(r.expiry)})`, level: 'danger' });
      }
    }
  });
  const newOrders = orders.filter((o) => o.status === 'NEW').length;
  if (newOrders > 0) {
    alerts.push({ text: `${newOrders} đơn hàng mới cần xử lý`, level: 'warning' });
  }

  // Last 30 days chart data
  const chartData = useMemo(() => {
    const days: { date: string; nhap: number; xuat: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      const nhap = txns.filter((t) => t.type === 'IN' && t.date?.startsWith(key)).length;
      const xuat = txns.filter((t) => t.type === 'OUT' && t.date?.startsWith(key)).length;
      days.push({ date: label, nhap, xuat });
    }
    return days;
  }, [txns]);

  const maxChart = Math.max(1, ...chartData.map((d) => Math.max(d.nhap, d.xuat)));

  return (
    <div className="p-4 md:p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Tổng quan</h1>
        <p className="text-sm text-muted-foreground">Trạng thái vận hành kho theo thời gian thực</p>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng tồn kho"
          value={formatNumberVN(totalInventoryValue)}
          trend={`${inventory.length} SKU đang theo dõi`}
          tone="primary"
          icon={Package}
        />
        <KpiCard
          label="Phiếu nhập hôm nay"
          value={formatNumberVN(todayIn.length)}
          trend={todayIn.length > 0 ? `${formatVND(todayIn.reduce((s, t) => s + (t.total ?? 0), 0))}` : undefined}
          tone="success"
          icon={ArrowDownToLine}
        />
        <KpiCard
          label="Phiếu xuất hôm nay"
          value={formatNumberVN(todayOut.length)}
          trend={todayOut.length > 0 ? `${formatVND(todayOut.reduce((s, t) => s + (t.total ?? 0), 0))}` : undefined}
          tone="warning"
          icon={ArrowUpFromLine}
        />
        <KpiCard
          label="Cảnh báo"
          value={formatNumberVN(alerts.length)}
          tone={alerts.length > 0 ? 'danger' : 'success'}
          icon={AlertTriangle}
          trend={alerts.length === 0 ? 'Không có cảnh báo' : undefined}
        />
      </div>

      {/* Row 2: Stats cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MiniCard label="Tổng phiếu nhập" value={formatNumberVN(txns.filter((t) => t.type === 'IN').length)} icon={ArrowDownToLine} />
        <MiniCard label="Tổng phiếu xuất" value={formatNumberVN(txns.filter((t) => t.type === 'OUT').length)} icon={ArrowUpFromLine} />
        <MiniCard label="Đơn hàng" value={formatNumberVN(orders.length)} icon={ShoppingCart} />
        <MiniCard label="Tổng giao dịch" value={formatNumberVN(txns.length)} icon={ArrowLeftRight} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chart */}
        <div className="lg:col-span-2 bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> Nhập / Xuất 30 ngày
            </h2>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-success" /> Nhập</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-warning" /> Xuất</span>
            </div>
          </div>
          {txns.length === 0 ? (
            <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground border border-dashed border-border rounded-md">
              <div className="text-center">
                <BarChart3 className="h-10 w-10 mx-auto text-muted-foreground/40 mb-2" />
                <p>Chưa có giao dịch để vẽ biểu đồ.</p>
                <p className="text-xs">Tạo phiếu nhập/xuất đầu tiên để bắt đầu.</p>
              </div>
            </div>
          ) : (
            <div className="h-[280px] flex items-end gap-px">
              {chartData.map((d, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-0.5 group relative" title={`${d.date}: ${d.nhap} nhập, ${d.xuat} xuất`}>
                  <div className="flex-1 w-full flex items-end gap-px justify-center">
                    <div
                      className="w-[45%] bg-success/70 rounded-t-sm transition-all hover:bg-success min-h-[2px]"
                      style={{ height: `${(d.nhap / maxChart) * 100}%` }}
                    />
                    <div
                      className="w-[45%] bg-warning/70 rounded-t-sm transition-all hover:bg-warning min-h-[2px]"
                      style={{ height: `${(d.xuat / maxChart) * 100}%` }}
                    />
                  </div>
                  {i % 5 === 0 && (
                    <span className="text-[9px] text-muted-foreground mt-1 whitespace-nowrap">{d.date}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Alerts panel */}
        <div className="bg-card border border-border rounded-lg p-5 lg:sticky lg:top-20 self-start">
          <h2 className="text-base font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" /> Cảnh báo Action
          </h2>
          {alerts.length === 0 ? (
            <div className="rounded-md bg-success/10 text-success border border-success/30 p-3 text-sm">
              ✅ Trạng thái ổn định. Không có cảnh báo.
            </div>
          ) : (
            <ul className="space-y-2 max-h-[300px] overflow-y-auto">
              {alerts.slice(0, 20).map((a, i) => (
                <li key={i} className={`rounded-md px-3 py-2 text-xs font-medium ${a.level === 'danger' ? 'bg-danger/10 text-danger border border-danger/20' : 'bg-warning/10 text-warning border border-warning/20'}`}>
                  {a.level === 'danger' ? '🔴' : '🟡'} {a.text}
                </li>
              ))}
              {alerts.length > 20 && (
                <li className="text-xs text-muted-foreground text-center">…và {alerts.length - 20} cảnh báo khác</li>
              )}
            </ul>
          )}
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> Realtime via Firestore</span>
            <span className="tabular">{formatDateVN(new Date())}</span>
          </div>
        </div>
      </div>

      {/* Recent transactions */}
      {txns.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-5">
          <h2 className="text-base font-semibold mb-3">Giao dịch gần đây</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground border-b border-border">
                <tr>
                  <th className="text-left py-2 pr-3">Mã</th>
                  <th className="text-left py-2 pr-3">Loại</th>
                  <th className="text-left py-2 pr-3">Kho</th>
                  <th className="text-right py-2 pr-3">Số dòng</th>
                  <th className="text-right py-2 pr-3">Tổng tiền</th>
                  <th className="text-left py-2">Ngày</th>
                </tr>
              </thead>
              <tbody>
                {txns.slice(0, 10).map((t) => (
                  <tr key={t.id} className="border-b border-border hover:bg-muted/30">
                    <td className="py-2 pr-3 mono text-xs">#{t.id.slice(-8).toUpperCase()}</td>
                    <td className="py-2 pr-3">
                      <span className={`tag ${t.type === 'IN' ? 'tag-success' : 'tag-warning'}`}>
                        {t.type === 'IN' ? 'Nhập' : 'Xuất'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-xs">{(t as any).warehouse ?? '—'}</td>
                    <td className="py-2 pr-3 text-right tabular">{Array.isArray(t.items) ? t.items.length : '—'}</td>
                    <td className="py-2 pr-3 text-right tabular font-medium">{formatVND(t.total ?? 0)}</td>
                    <td className="py-2 text-xs">{formatDateVN(t.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  trend,
  tone = 'primary',
  icon: Icon,
}: {
  label: string;
  value: string;
  trend?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger';
  icon: LucideIcon;
}) {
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

function MiniCard({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="bg-card border border-border rounded-lg p-3 flex items-center gap-3">
      <span className="h-9 w-9 rounded-md bg-muted inline-flex items-center justify-center text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <div className="text-[11px] text-muted-foreground">{label}</div>
        <div className="text-lg font-bold tabular">{value}</div>
      </div>
    </div>
  );
}
