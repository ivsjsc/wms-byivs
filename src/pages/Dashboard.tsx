import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, orderBy, where, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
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
  Database,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import { formatNumberVN, formatVND, formatDateVN } from '../lib/format';
import { seedAllData } from '../lib/seedData';
import { computeDashboardKpis } from '../lib/commercialService';
import type { InventoryBalance, OrderChannel, OrderV2 } from '../types/inventory';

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
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const [txns, setTxns] = useState<Txn[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [p1Balances, setP1Balances] = useState<InventoryBalance[]>([]);
  const [p3Orders, setP3Orders] = useState<OrderV2[]>([]);
  const [arEntries, setArEntries] = useState<{ amount: number; sourceType?: string }[]>([]);
  const [cashReceipts, setCashReceipts] = useState<{ amount: number }[]>([]);
  const [kpiChannel, setKpiChannel] = useState<'ALL' | OrderChannel>('ALL');
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  const handleSeed = async () => {
    if (!currentOrgId || !user?.uid) return;
    if (!confirm('Tạo dữ liệu mẫu? Dữ liệu cũ sẽ không bị xoá.')) return;
    setSeeding(true);
    try {
      await seedAllData(currentOrgId, user.uid, (msg) => setSeedMsg(msg));
    } catch (e: any) {
      alert(e?.message ?? 'Lỗi khi tạo dữ liệu mẫu');
    } finally {
      setSeeding(false);
      setSeedMsg('');
    }
  };

  useEffect(() => {
    if (!currentOrgId || !user) return;
    const unsubs: (() => void)[] = [];

    console.log('Dashboard: Setting up listeners for org', currentOrgId, 'user', user.uid);

    // Transactions (last 90 days)
    const q1 = query(
      collection(db, 'organizations', currentOrgId, 'transactions'),
      orderBy('createdAt', 'desc'),
    );
    unsubs.push(onSnapshot(q1, (snap) => {
      const list: Txn[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setTxns(list);
    }, (e) => {
      console.error('txn snapshot error:', e);
      console.error('User auth:', user.uid, 'Org:', currentOrgId);
    }));

    // Inventory
    unsubs.push(onSnapshot(
      collection(db, 'organizations', currentOrgId, 'inventory'),
      (snap) => {
        const list: InventoryRow[] = [];
        snap.forEach((d) => list.push({ sku: d.id, ...(d.data() as any) }));
        setInventory(list);
      },
      (e) => {
        console.error('inventory snapshot error:', e);
        console.error('User auth:', user.uid, 'Org:', currentOrgId);
      },
    ));

    // Orders
    unsubs.push(onSnapshot(
      collection(db, 'organizations', currentOrgId, 'orders'),
      (snap) => {
        const list: OrderRow[] = [];
        const v2List: OrderV2[] = [];
        snap.forEach((d) => {
          const data = d.data() as any;
          list.push({ id: d.id, ...data });
          if (data.channel && Array.isArray(data.items)) {
            v2List.push({ ...data, orderId: d.id } as OrderV2);
          }
        });
        setOrders(list);
        setP3Orders(v2List);
      },
      (e) => console.warn('orders snapshot', e),
    ));

    // P1 Inventory Balances (real-time 4-bucket KPIs)
    unsubs.push(onSnapshot(
      collection(db, 'organizations', currentOrgId, 'inventoryBalances'),
      (snap) => setP1Balances(snap.docs.map((d) => d.data() as InventoryBalance)),
      (e) => console.warn('inventoryBalances snapshot', e),
    ));

    // P2/P3 AR Ledger
    unsubs.push(onSnapshot(
      collection(db, 'organizations', currentOrgId, 'arLedger'),
      (snap) => setArEntries(snap.docs.map((d) => ({
        amount: Number(d.data().amount ?? 0),
        sourceType: typeof d.data().sourceType === 'string' ? d.data().sourceType : undefined,
      }))),
      (e) => console.warn('arLedger snapshot', e),
    ));

    // P3 Cash Receipts
    unsubs.push(onSnapshot(
      collection(db, 'organizations', currentOrgId, 'cashReceipts'),
      (snap) => setCashReceipts(snap.docs.map((d) => ({ amount: Number(d.data().amount ?? 0) }))),
      (e) => console.warn('cashReceipts snapshot', e),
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

  const realKpi = useMemo(() => {
    try {
      return computeDashboardKpis({
        balances: p1Balances,
        orders: p3Orders,
        arEntries,
        cashReceipts,
        filterChannel: kpiChannel === 'ALL' ? undefined : kpiChannel,
      });
    } catch {
      return null;
    }
  }, [p1Balances, p3Orders, arEntries, cashReceipts, kpiChannel]);

  const isEmpty = txns.length === 0 && inventory.length === 0 && orders.length === 0 && p1Balances.length === 0;

  return (
    <div className="page-container space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('nav.dashboard')}</h1>
          <p className="text-sm text-muted-foreground">{t('dash.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(['ALL', 'WHOLESALE', 'RETAIL', 'LIVESTREAM'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setKpiChannel(ch)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${kpiChannel === ch ? 'bg-primary text-primary-foreground' : 'bg-muted/70 text-foreground hover:bg-muted'}`}
            >
              {ch === 'ALL' ? 'Tất cả kênh' : ch}
            </button>
          ))}
        </div>
      </header>

      {/* P3 Real-Time Operations & Financial KPIs (Zero Fake Data — computeDashboardKpis) */}
      {realKpi && (
        <section className="rounded-xl border border-border bg-card p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">KPI Vận hành & Tài chính Thực (P1–P3 Real Ledger)</h2>
            <span className="text-[11px] text-muted-foreground">
              Tách biệt: Doanh thu ≠ Tiền thu ≠ Công nợ AR · COGS theo dòng gốc
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-[11px] text-muted-foreground">IVS Sở hữu (Owned)</div>
              <div className="text-lg font-bold tabular mt-0.5">{formatNumberVN(realKpi.totalOwnedQty)}</div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-[11px] text-muted-foreground">Khả dụng kho chính</div>
              <div className="text-lg font-bold tabular text-emerald-600 mt-0.5">{formatNumberVN(realKpi.mainAvailable)}</div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-[11px] text-muted-foreground">Đang giữ (Reserved)</div>
              <div className="text-lg font-bold tabular text-blue-600 mt-0.5">{formatNumberVN(realKpi.reserved)}</div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-[11px] text-muted-foreground">Đang đi đường (In-Transit)</div>
              <div className="text-lg font-bold tabular text-amber-600 mt-0.5">{formatNumberVN(realKpi.inTransit)}</div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-[11px] text-muted-foreground">Ký gửi tại Store</div>
              <div className="text-lg font-bold tabular text-primary mt-0.5">{formatNumberVN(realKpi.consignedAtStores)}</div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-[11px] text-muted-foreground">Hàng lỗi (Damaged)</div>
              <div className="text-lg font-bold tabular text-red-600 mt-0.5">{formatNumberVN(realKpi.damagedQty)}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Doanh thu (Revenue)</div>
              <div className="text-base font-bold tabular mt-0.5">{formatVND(realKpi.revenue)}</div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Tiền đã thu (Cash)</div>
              <div className="text-base font-bold tabular text-emerald-600 mt-0.5">{formatVND(realKpi.cashCollected)}</div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Công nợ phải thu (AR)</div>
              <div className="text-base font-bold tabular text-amber-600 mt-0.5">{formatVND(realKpi.arBalance)}</div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Giá vốn (Exact COGS)</div>
              <div className="text-base font-bold tabular mt-0.5">{formatVND(realKpi.cogs)}</div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Lãi gộp (Gross Profit)</div>
              <div className="text-base font-bold tabular text-primary mt-0.5">{formatVND(realKpi.grossProfit)}</div>
            </div>
          </div>
          {realKpi.slowMovingSkus.length > 0 && (
            <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-md px-3 py-2">
              ⚠️ <strong>{realKpi.slowMovingSkus.length} SKU chậm luân chuyển (≥ 14 ngày):</strong>{' '}
              {realKpi.slowMovingSkus.slice(0, 4).map((s) => `${s.sku} (${s.locationId}: ${s.physicalQty} đôi, ${s.daysWithoutSale}d)`).join(' · ')}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <KpiCard
          label={t('dash.totalStock')}
          value={formatNumberVN(totalInventoryValue)}
          trend={`${inventory.length} ${t('dash.skuTracking')}`}
          tone="primary"
          icon={Package}
        />
        <KpiCard
          label={t('dash.inboundToday')}
          value={formatNumberVN(todayIn.length)}
          trend={todayIn.length > 0 ? `${formatVND(todayIn.reduce((s, t) => s + (t.total ?? 0), 0))}` : undefined}
          tone="success"
          icon={ArrowDownToLine}
        />
        <KpiCard
          label={t('dash.outboundToday')}
          value={formatNumberVN(todayOut.length)}
          trend={todayOut.length > 0 ? `${formatVND(todayOut.reduce((s, t) => s + (t.total ?? 0), 0))}` : undefined}
          tone="warning"
          icon={ArrowUpFromLine}
        />
        <KpiCard
          label={t('dash.alerts')}
          value={formatNumberVN(alerts.length)}
          tone={alerts.length > 0 ? 'danger' : 'success'}
          icon={AlertTriangle}
          trend={alerts.length === 0 ? t('dash.noAlerts') : undefined}
        />
      </div>

      {/* Row 2: Stats cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <MiniCard label={t('dash.totalInbound')} value={formatNumberVN(txns.filter((t) => t.type === 'IN').length)} icon={ArrowDownToLine} />
        <MiniCard label={t('dash.totalOutbound')} value={formatNumberVN(txns.filter((t) => t.type === 'OUT').length)} icon={ArrowUpFromLine} />
        <MiniCard label={t('dash.totalOrders')} value={formatNumberVN(orders.length)} icon={ShoppingCart} />
        <MiniCard label={t('dash.totalTxn')} value={formatNumberVN(txns.length)} icon={ArrowLeftRight} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chart */}
        <div className="lg:col-span-2 bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> {t('dash.chart30d')}
            </h2>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-success" /> {t('common.inbound')}</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-warning" /> {t('common.outbound')}</span>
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
            <AlertTriangle className="h-4 w-4 text-warning" /> {t('dash.alertAction')}
          </h2>
          {alerts.length === 0 ? (
            <div className="rounded-md bg-success/10 text-success border border-success/30 p-3 text-sm">
              ✅ {t('dash.noAlerts')}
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
          <h2 className="text-base font-semibold mb-3">{t('dash.recentTxn')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground border-b border-border">
                <tr>
                  <th className="text-left py-2 pr-3">{t('dashboard.code')}</th>
                  <th className="text-left py-2 pr-3">{t('dashboard.type')}</th>
                  <th className="text-left py-2 pr-3">{t('dashboard.warehouse')}</th>
                  <th className="text-right py-2 pr-3">{t('dashboard.lines')}</th>
                  <th className="text-right py-2 pr-3">{t('dashboard.total')}</th>
                  <th className="text-left py-2">{t('dashboard.date')}</th>
                </tr>
              </thead>
              <tbody>
                {txns.slice(0, 10).map((txn) => (
                  <tr key={txn.id} className="border-b border-border hover:bg-muted/30">
                    <td className="py-2 pr-3 mono text-xs">#{txn.id.slice(-8).toUpperCase()}</td>
                    <td className="py-2 pr-3">
                      <span className={`tag ${txn.type === 'IN' ? 'tag-success' : 'tag-warning'}`}>
                        {txn.type === 'IN' ? t('common.inbound') : t('common.outbound')}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-xs">{(txn as any).warehouse ?? '—'}</td>
                    <td className="py-2 pr-3 text-right tabular">{Array.isArray(txn.items) ? txn.items.length : '—'}</td>
                    <td className="py-2 pr-3 text-right tabular font-medium">{formatVND(txn.total ?? 0)}</td>
                    <td className="py-2 text-xs">{formatDateVN(txn.date)}</td>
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
