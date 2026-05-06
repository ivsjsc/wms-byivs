import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, orderBy, where, Timestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useLang } from '../../contexts/LangContext';
import { UserRole, canManageStock, canManageOrders } from '../../lib/permissions';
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
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
import { formatNumberVN, formatVND, formatDateVN } from '../../lib/format';

interface Txn {
  id: string;
  type?: 'IN' | 'OUT';
  total?: number;
  status?: string;
  date?: string;
  createdAt?: any;
  items?: any[];
  warehouse?: string;
}

interface InventoryRow {
  sku: string;
  qty?: number;
  reorderPoint?: number;
  expiry?: string;
  name?: string;
  warehouse?: string;
}

interface OrderRow {
  id: string;
  status?: string;
  total?: number;
}

interface WarehouseStats {
  name: string;
  totalQty: number;
  lowStock: number;
  expiring: number;
  value: number;
}

interface DashboardProps {
  userRole: UserRole | null;
}

export default function Dashboard({ userRole }: DashboardProps) {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const [txns, setTxns] = useState<Txn[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentOrgId || !user) return;
    const unsubs: (() => void)[] = [];
    setLoading(true);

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

    // Inventory - warehouse-based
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

    // Orders - only if user can manage orders
    if (canManageOrders(userRole)) {
      unsubs.push(onSnapshot(
        collection(db, 'organizations', currentOrgId, 'orders'),
        (snap) => {
          const list: OrderRow[] = [];
          snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
          setOrders(list);
        },
        (e) => console.warn('orders snapshot', e),
      ));
    }

    setLoading(false);
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [currentOrgId, userRole]);

  // Computed KPIs
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayISO = today.toISOString().slice(0, 10);

  const todayIn = txns.filter((t) => t.type === 'IN' && t.date?.startsWith(todayISO));
  const todayOut = txns.filter((t) => t.type === 'OUT' && t.date?.startsWith(todayISO));
  const totalInventoryValue = inventory.reduce((s, r) => s + (r.qty ?? 0), 0);

  // Warehouse-based statistics
  const warehouseStats = useMemo(() => {
    const stats = new Map<string, WarehouseStats>();
    
    inventory.forEach(item => {
      const warehouse = item.warehouse || 'Kho chính';
      if (!stats.has(warehouse)) {
        stats.set(warehouse, {
          name: warehouse,
          totalQty: 0,
          lowStock: 0,
          expiring: 0,
          value: 0
        });
      }
      
      const stat = stats.get(warehouse)!;
      stat.totalQty += item.qty ?? 0;
      stat.value += (item.qty ?? 0) * 100000; // Assuming unit price, adjust as needed
      
      // Low stock alerts
      if ((item.qty ?? 0) <= (item.reorderPoint ?? 0) && item.reorderPoint) {
        stat.lowStock++;
      }
      
      // Expiry alerts
      if (item.expiry) {
        const diff = (new Date(item.expiry).getTime() - Date.now()) / (86400000);
        if (diff < 30 && diff > 0) {
          stat.expiring++;
        }
      }
    });
    
    return Array.from(stats.values());
  }, [inventory]);

  // Alerts
  const alerts = useMemo(() => {
    const alertsList: { text: string; level: 'warning' | 'danger'; warehouse?: string }[] = [];
    
    inventory.forEach((r) => {
      const warehouse = r.warehouse || 'Kho chính';
      if ((r.qty ?? 0) <= (r.reorderPoint ?? 0) && r.reorderPoint) {
        alertsList.push({ 
          text: `${r.name ?? r.sku}: dưới định mức (${formatNumberVN(r.qty ?? 0)}/${formatNumberVN(r.reorderPoint)})`,
          level: 'warning',
          warehouse
        });
      }
      if (r.expiry) {
        const diff = (new Date(r.expiry).getTime() - Date.now()) / (86400000);
        if (diff < 30 && diff > 0) {
          alertsList.push({ 
            text: `${r.name ?? r.sku}: sắp hết hạn (${formatDateVN(r.expiry)})`,
            level: 'danger',
            warehouse
          });
        }
      }
    });
    
    const newOrders = orders.filter((o) => o.status === 'NEW').length;
    if (newOrders > 0) {
      alertsList.push({ text: `${newOrders} đơn hàng mới cần xử lý`, level: 'warning' });
    }
    
    return alertsList;
  }, [inventory, orders]);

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

  const isEmpty = txns.length === 0 && inventory.length === 0 && orders.length === 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <span className="ml-2 text-sm text-muted-foreground" data-lang-key="dash.loading">Đang tải dữ liệu...</span>
      </div>
    );
  }

  return (
    <div className="page-container space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-lang-key="dash.title">{t('dash.title')}</h1>
          <p className="text-sm text-muted-foreground" data-lang-key="dash.subtitle">{t('dash.subtitle')}</p>
        </div>
      </header>

      {/* KPI Cards */}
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

      {/* Warehouse Stats - Only for stock management roles */}
      {canManageStock(userRole) && warehouseStats.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-5">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2" data-lang-key="dash.warehouseStatsTitle">
            <Warehouse className="h-4 w-4 text-primary" /> {t('dash.warehouseStatsTitle')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {warehouseStats.map((warehouse, index) => (
              <div key={index} className="bg-muted/30 rounded-lg p-4">
                <h3 className="font-medium text-sm mb-3">{warehouse.name}</h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground" data-lang-key="dash.warehouseTotalStock">{t('dash.warehouseTotalStock')}:</span>
                    <span className="font-medium">{formatNumberVN(warehouse.totalQty)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground" data-lang-key="dash.warehouseValue">{t('dash.warehouseValue')}:</span>
                    <span className="font-medium">{formatVND(warehouse.value)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground" data-lang-key="dash.warehouseLowStock">{t('dash.warehouseLowStock')}:</span>
                    <span className={`font-medium ${warehouse.lowStock > 0 ? 'text-warning' : 'text-success'}`}>
                      {warehouse.lowStock} {t('dash.underMinLevel')}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground" data-lang-key="dash.warehouseExpiring">{t('dash.warehouseExpiring')}:</span>
                    <span className={`font-medium ${warehouse.expiring > 0 ? 'text-danger' : 'text-success'}`}>
                      {warehouse.expiring} {t('dash.products')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Row 2: Stats cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <MiniCard label={t('dash.totalInbound')} value={formatNumberVN(txns.filter((t) => t.type === 'IN').length)} icon={ArrowDownToLine} />
        <MiniCard label={t('dash.totalOutbound')} value={formatNumberVN(txns.filter((t) => t.type === 'OUT').length)} icon={ArrowUpFromLine} />
        {canManageOrders(userRole) && (
          <MiniCard label={t('dash.totalOrders')} value={formatNumberVN(orders.length)} icon={ShoppingCart} />
        )}
        <MiniCard label={t('dash.totalTxn')} value={formatNumberVN(txns.length)} icon={ArrowLeftRight} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chart */}
        <div className="lg:col-span-2 bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold flex items-center gap-2" data-lang-key="dash.chart30dTitle">
              <TrendingUp className="h-4 w-4 text-primary" /> {t('dash.chart30dTitle')}
            </h2>
            <div className="flex items-center gap-3 text-xs text-muted-foreground" data-lang-key="dash.inbound_outbound_legend">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-success" /> {t('common.inbound')}</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-warning" /> {t('common.outbound')}</span>
            </div>
          </div>
          {txns.length === 0 ? (
            <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground border border-dashed border-border rounded-md">
              <div className="text-center" data-lang-key="dash.noTransactionsForChart">
                <BarChart3 className="h-10 w-10 mx-auto text-muted-foreground/40 mb-2" />
                <p>{t('dash.noTransactionsForChart')}</p>
                <p className="text-xs" data-lang-key="dash.createFirstTransaction">{t('dash.createFirstTransaction')}</p>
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
          <h2 className="text-base font-semibold mb-3 flex items-center gap-2" data-lang-key="dash.alertActionTitle">
            <AlertTriangle className="h-4 w-4 text-warning" /> {t('dash.alertActionTitle')}
          </h2>
          {alerts.length === 0 ? (
            <div className="rounded-md bg-success/10 text-success border border-success/30 p-3 text-sm" data-lang-key="dash.noAlertsMessage">
              ✅ {t('dash.noAlertsMessage')}
            </div>
          ) : (
            <ul className="space-y-2 max-h-[300px] overflow-y-auto">
              {alerts.slice(0, 20).map((a, i) => (
                <li key={i} className={`rounded-md px-3 py-2 text-xs font-medium ${a.level === 'danger' ? 'bg-danger/10 text-danger border border-danger/20' : 'bg-warning/10 text-warning border border-warning/20'}`}>
                  <div className="flex items-start gap-2">
                    <span>{a.level === 'danger' ? '🔴' : '🟡'}</span>
                    <div className="flex-1">
                      <div>{a.text}</div>
                      {a.warehouse && (
                        <div className="text-[10px] opacity-70 mt-1">{a.warehouse}</div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
              {alerts.length > 20 && (
                <li className="text-xs text-muted-foreground text-center" data-lang-key="dash.andMoreAlerts">…và {alerts.length - 20} {t('dash.andMoreAlerts')}</li>
              )}
            </ul>
          )}
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1" data-lang-key="dash.realtimeInfo"><Clock className="h-3 w-3" /> {t('dash.realtimeInfo')}</span>
            <span className="tabular">{formatDateVN(new Date())}</span>
          </div>
        </div>
      </div>

      {/* Recent transactions */}
      {txns.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-5">
          <h2 className="text-base font-semibold mb-3" data-lang-key="dash.recentTxnTitle">{t('dash.recentTxnTitle')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground border-b border-border">
                <tr>
                  <th className="text-left py-2 pr-3" data-lang-key="dash.txnCode">{t('dash.txnCode')}</th>
                  <th className="text-left py-2 pr-3" data-lang-key="dash.txnType">{t('dash.txnType')}</th>
                  <th className="text-left py-2 pr-3" data-lang-key="dash.warehouse">{t('dash.warehouse')}</th>
                  <th className="text-right py-2 pr-3" data-lang-key="dash.lineCount">{t('dash.lineCount')}</th>
                  <th className="text-right py-2 pr-3" data-lang-key="dash.totalAmount">{t('dash.totalAmount')}</th>
                  <th className="text-left py-2" data-lang-key="dash.date">{t('dash.date')}</th>
                </tr>
              </thead>
              <tbody>
                {txns.slice(0, 10).map((t) => (
                  <tr key={t.id} className="border-b border-border hover:bg-muted/30">
                    <td className="py-2 pr-3 mono text-xs">#{t.id.slice(-8).toUpperCase()}</td>
                    <td className="py-2 pr-3">
                      <span className={`tag ${t.type === 'IN' ? 'tag-success' : 'tag-warning'}`}>
                        {t.type === 'IN' ? t('common.inbound') : t('common.outbound')}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-xs">{t.warehouse ?? '—'}</td>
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