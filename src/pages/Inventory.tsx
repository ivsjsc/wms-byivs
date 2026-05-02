import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { formatNumberVN } from '../lib/format';
import { Search, AlertTriangle } from 'lucide-react';

interface InventoryRow {
  sku: string;
  name?: string;
  warehouse?: string;
  zone?: string;
  lot?: string;
  serial?: string;
  qty?: number;
  expiry?: string;
  reorderPoint?: number;
}

export default function TonKho() {
  const { currentOrgId } = useAuth();
  const { t } = useLang();
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [filter, setFilter] = useState('');
  const [warehouse, setWarehouse] = useState<string>('all');

  useEffect(() => {
    if (!currentOrgId) return;
    const unsub = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'inventory')), (snap) => {
      const list: InventoryRow[] = [];
      snap.forEach((d) => list.push({ ...(d.data() as any), sku: d.data().sku ?? d.id }));
      list.sort((a, b) => a.sku.localeCompare(b.sku));
      setRows(list);
    }, (err) => console.error('inventory snapshot', err));
    return () => unsub();
  }, [currentOrgId]);

  const warehouses = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.warehouse && set.add(r.warehouse));
    return ['all', ...Array.from(set)];
  }, [rows]);

  const filtered = rows.filter((r) => {
    const wOk = warehouse === 'all' || r.warehouse === warehouse;
    const f = filter.toLowerCase();
    const fOk = !f ||
      r.sku.toLowerCase().includes(f) ||
      r.name?.toLowerCase().includes(f) ||
      r.lot?.toLowerCase().includes(f) ||
      r.serial?.toLowerCase().includes(f);
    return wOk && fOk;
  });

  const cols: VTColumn<InventoryRow>[] = [
    { key: 'sku', header: 'SKU', width: 130, render: (r) => <span className="mono">{r.sku}</span> },
    { key: 'name', header: 'Tên hàng', render: (r) => <span className="truncate">{r.name ?? '—'}</span> },
    { key: 'warehouse', header: 'Kho', width: 110, render: (r) => r.warehouse ?? '—' },
    { key: 'zone', header: 'Vị trí', width: 110, render: (r) => <span className="mono">{r.zone ?? '—'}</span> },
    { key: 'lot', header: 'Lot', width: 110, render: (r) => <span className="mono">{r.lot ?? '—'}</span> },
    { key: 'qty', header: 'SL', width: 100, align: 'right', render: (r) => <span className="tabular">{formatNumberVN(r.qty ?? 0)}</span> },
    {
      key: 'alert',
      header: 'Cảnh báo',
      width: 160,
      render: (r) => {
        if ((r.qty ?? 0) <= (r.reorderPoint ?? 0)) return <span className="tag tag-warning">{t('inventory.belowReorder')}</span>;
        if (r.expiry) {
          const d = new Date(r.expiry);
          const diff = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
          if (diff < 30) return <span className="tag tag-danger">{t('inventory.nearExpiry')}</span>;
        }
        return <span className="tag tag-success">OK</span>;
      },
    },
  ];

  return (
    <div className="page-container space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{t('inventory.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('inventory.subtitle')} <kbd className="hidden md:inline bg-muted px-1.5 py-0.5 rounded text-[10px]">Ctrl+K</kbd></p>
      </header>

      <div className="bg-card border border-border rounded-lg p-3 flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('inventory.searchPlaceholder')}
            className="w-full h-9 pl-9 pr-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
          />
        </div>
        <select
          value={warehouse}
          onChange={(e) => setWarehouse(e.target.value)}
          className="h-9 px-2 rounded-md border border-input bg-background text-sm"
        >
          {warehouses.map((w) => <option key={w} value={w}>{w === 'all' ? t('inventory.allWarehouses') : w}</option>)}
        </select>
      </div>

      <VirtualTable
        rows={filtered}
        columns={cols}
        height="calc(100vh - 280px)"
        getRowKey={(r, i) => `${r.sku}-${r.lot ?? r.serial ?? i}`}
        emptyText={t('inventory.noData')}
      />

      {filtered.length > 0 && (
        <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
          <AlertTriangle className="h-3.5 w-3.5 text-warning" />
          Tổng {formatNumberVN(filtered.length)} dòng tồn — virtual scroll đang hoạt động.
        </p>
      )}
    </div>
  );
}
