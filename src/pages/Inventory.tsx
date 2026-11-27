import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { formatNumberVN } from '../lib/format';
import { Search, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import { computeExpiryStatus, expiryLabel, EXPIRY_TONES } from '../lib/status';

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
  category?: string;
  updatedAt?: any;
  updatedBy?: string;
  staffName?: string;
}

interface ProductInfo {
  category?: string;
  isExpiryRequired?: boolean;
  minStock?: number;
}

export default function TonKho() {
  const { currentOrgId } = useAuth();
  const { t, lang } = useLang();
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [productMap, setProductMap] = useState<Record<string, ProductInfo>>({});
  const [filter, setFilter] = useState('');
  const [warehouse, setWarehouse] = useState<string>('all');
  const [category, setCategory] = useState<string>('all');
  const [expiryFilter, setExpiryFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  useEffect(() => {
    if (!currentOrgId) return;
    const unsub1 = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'inventory')), (snap) => {
      const list: InventoryRow[] = [];
      snap.forEach((d) => list.push({ ...(d.data() as any), sku: d.data().sku ?? d.id }));
      list.sort((a, b) => a.sku.localeCompare(b.sku));
      setRows(list);
    }, (err) => console.error('inventory snapshot', err));

    const unsub2 = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'products')), (snap) => {
      const map: Record<string, ProductInfo> = {};
      snap.forEach((d) => {
        const data = d.data();
        map[d.id] = {
          category: data.category,
          isExpiryRequired: data.isExpiryRequired,
          minStock: data.minStock,
        };
      });
      setProductMap(map);
    }, (err) => console.error('products snapshot', err));

    return () => { unsub1(); unsub2(); };
  }, [currentOrgId]);

  const warehouses = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.warehouse && set.add(r.warehouse));
    return ['all', ...Array.from(set)];
  }, [rows]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      const cat = r.category ?? productMap[r.sku]?.category;
      if (cat) set.add(cat);
    });
    return ['all', ...Array.from(set)];
  }, [rows, productMap]);

  const filtered = rows.filter((r) => {
    const wOk = warehouse === 'all' || r.warehouse === warehouse;
    const f = filter.toLowerCase();
    const fOk = !f ||
      r.sku.toLowerCase().includes(f) ||
      r.name?.toLowerCase().includes(f) ||
      r.lot?.toLowerCase().includes(f) ||
      r.serial?.toLowerCase().includes(f) ||
      r.expiry?.toLowerCase().includes(f);
    const rowCat = r.category ?? productMap[r.sku]?.category;
    const cOk = category === 'all' || rowCat === category;

    // Expiry filter
    let eOk = true;
    if (expiryFilter !== 'all') {
      const status = computeExpiryStatus(r.expiry);
      if (expiryFilter === 'expired') eOk = status === 'EXPIRED';
      else if (expiryFilter === '30') eOk = status === 'EXPIRY_NEAR_30' || status === 'EXPIRED';
      else if (expiryFilter === '60') eOk = status === 'EXPIRY_NEAR_60' || status === 'EXPIRY_NEAR_30' || status === 'EXPIRED';
      else if (expiryFilter === '90') eOk = status === 'EXPIRY_NEAR_90' || status === 'EXPIRY_NEAR_60' || status === 'EXPIRY_NEAR_30' || status === 'EXPIRED';
      else if (expiryFilter === 'none') eOk = !r.expiry;
    }

    // Date range filter (on updatedAt)
    let dOk = true;
    if (dateFrom || dateTo) {
      const updTs = r.updatedAt?.seconds ? r.updatedAt.seconds * 1000 : (r.updatedAt instanceof Date ? r.updatedAt.getTime() : 0);
      if (dateFrom) {
        const from = new Date(dateFrom).getTime();
        if (updTs < from) dOk = false;
      }
      if (dateTo) {
        const to = new Date(dateTo).getTime() + 24 * 60 * 60 * 1000; // include the to-date
        if (updTs > to) dOk = false;
      }
    }
    return wOk && fOk && cOk && eOk && dOk;
  });

  const cols: VTColumn<InventoryRow>[] = [
    { key: 'sku', header: t('inventory.sku'), width: 130, render: (r) => <span className="mono">{r.sku}</span> },
    { key: 'name', header: t('inventory.name'), render: (r) => <span className="truncate">{r.name ?? '—'}</span> },
    { key: 'warehouse', header: t('inventory.warehouse'), width: 100, render: (r) => r.warehouse ?? '—' },
    { key: 'zone', header: t('inventory.location'), width: 90, render: (r) => <span className="mono">{r.zone ?? '—'}</span> },
    { key: 'lot', header: t('inventory.lot'), width: 100, render: (r) => <span className="mono">{r.lot ?? '—'}</span> },
    {
      key: 'expiry', header: t('inventory.expiry'), width: 130, render: (r) => {
        if (!r.expiry) return <span className="text-muted-foreground text-xs">—</span>;
        const status = computeExpiryStatus(r.expiry);
        const dateStr = new Date(r.expiry).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US');
        if (!status || status === 'EXPIRY_OK') return <span className="tabular text-xs">{dateStr}</span>;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="tabular text-xs">{dateStr}</span>
            <span className={`tag ${EXPIRY_TONES[status]} text-[10px]`}>{expiryLabel(status, lang)}</span>
          </div>
        );
      },
    },
    { key: 'qty', header: t('inventory.qty'), width: 80, align: 'right', render: (r) => <span className={`tabular font-medium ${(r.qty ?? 0) <= 0 ? 'text-danger' : ''}`}>{formatNumberVN(r.qty ?? 0)}</span> },
    {
      key: 'alert',
      header: t('common.warning'),
      width: 140,
      render: (r) => {
        const minStock = productMap[r.sku]?.minStock ?? r.reorderPoint ?? 0;
        if ((r.qty ?? 0) <= 0) return <span className="tag tag-danger">{lang === 'vi' ? 'Hết hàng' : 'Out of stock'}</span>;
        if ((r.qty ?? 0) <= minStock) return <span className="tag tag-warning">{lang === 'vi' ? 'Sắp hết' : 'Low stock'}</span>;
        const exp = computeExpiryStatus(r.expiry);
        if (exp === 'EXPIRED') return <span className="tag tag-danger">{lang === 'vi' ? 'Hết hạn' : 'Expired'}</span>;
        if (exp === 'EXPIRY_NEAR_30') return <span className="tag tag-danger">{lang === 'vi' ? 'Cận date' : 'Near expiry'}</span>;
        return <span className="tag tag-success">OK</span>;
      },
    },
    {
      key: 'updatedAt', header: t('inventory.lastUpdate'), width: 130, render: (r) => {
        if (!r.updatedAt?.seconds) return <span className="text-muted-foreground text-xs">—</span>;
        return <span className="text-xs tabular">{new Date(r.updatedAt.seconds * 1000).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'short', timeStyle: 'short' })}</span>;
      },
    },
  ];

  const exportCSV = () => {
    const BOM = '﻿';
    const headers = ['SKU', 'Name', 'Warehouse', 'Zone', 'Lot', 'Expiry', 'Qty', 'MinStock', 'UpdatedAt'];
    const csvRows = filtered.map((r) => {
      const upd = r.updatedAt?.seconds ? new Date(r.updatedAt.seconds * 1000).toISOString() : '';
      return [r.sku, r.name ?? '', r.warehouse ?? '', r.zone ?? '', r.lot ?? '', r.expiry ?? '', String(r.qty ?? 0), String(productMap[r.sku]?.minStock ?? r.reorderPoint ?? 0), upd].map((c) => `"${c.replace(/"/g, '""')}"`).join(',');
    });
    const blob = new Blob([BOM + headers.join(',') + '\n' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ton-kho_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const expired = rows.filter((r) => computeExpiryStatus(r.expiry) === 'EXPIRED').length;
  const near30 = rows.filter((r) => computeExpiryStatus(r.expiry) === 'EXPIRY_NEAR_30').length;
  const near60 = rows.filter((r) => computeExpiryStatus(r.expiry) === 'EXPIRY_NEAR_60').length;

  return (
    <div className="page-container space-y-4">
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{t('inventory.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('inventory.subtitle')} <kbd className="hidden md:inline bg-muted px-1.5 py-0.5 rounded text-[10px]">Ctrl+K</kbd></p>
        </div>
        <button onClick={exportCSV} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card hover:bg-muted text-sm self-start sm:self-auto">
          <FileSpreadsheet className="h-4 w-4" /> CSV
        </button>
      </header>

      {/* Expiry alert banner */}
      {(expired > 0 || near30 > 0) && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-lg bg-danger/10 border border-danger/30 text-sm">
          <AlertTriangle className="h-4 w-4 text-danger" />
          {expired > 0 && <span><b className="text-danger">{expired}</b> {lang === 'vi' ? 'lô đã hết hạn' : 'lots expired'}</span>}
          {near30 > 0 && <span><b className="text-danger">{near30}</b> {lang === 'vi' ? 'lô cận hạn (≤30 ngày)' : 'lots near expiry (≤30d)'}</span>}
          {near60 > 0 && <span className="text-warning"><b>{near60}</b> {lang === 'vi' ? 'lô ≤60 ngày' : 'lots ≤60d'}</span>}
        </div>
      )}

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-3 space-y-2">
        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t('inventory.searchPlaceholder')}
              className="w-full h-9 pl-9 pr-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
            />
          </div>
          <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className="w-full md:w-auto h-9 px-2 rounded-md border border-input bg-background text-sm">
            {warehouses.map((w) => <option key={w} value={w}>{w === 'all' ? t('inventory.allWarehouses') : w}</option>)}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full md:w-auto h-9 px-2 rounded-md border border-input bg-background text-sm">
            {categories.map((c) => <option key={c} value={c}>{c === 'all' ? t('inventory.allCategories') : c}</option>)}
          </select>
          <select value={expiryFilter} onChange={(e) => setExpiryFilter(e.target.value)} className="w-full md:w-auto h-9 px-2 rounded-md border border-input bg-background text-sm">
            <option value="all">{lang === 'vi' ? 'Tất cả HSD' : 'All Expiry'}</option>
            <option value="expired">{t('inventory.expired')}</option>
            <option value="30">{t('inventory.expiry30')}</option>
            <option value="60">{t('inventory.expiry60')}</option>
            <option value="90">{t('inventory.expiry90')}</option>
            <option value="none">{lang === 'vi' ? 'Không có HSD' : 'No expiry'}</option>
          </select>
        </div>
        <div className="flex flex-col md:flex-row md:items-center gap-2 text-xs">
          <span className="text-muted-foreground shrink-0">{t('inventory.filterByDate')}:</span>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-full md:w-auto h-8 px-2 rounded-md border border-input bg-background text-xs" />
          <span className="hidden md:inline text-muted-foreground">→</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-full md:w-auto h-8 px-2 rounded-md border border-input bg-background text-xs" />
          {(dateFrom || dateTo) && (
            <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="w-full md:w-auto h-8 px-2 rounded-md border border-input text-xs hover:bg-muted">
              {lang === 'vi' ? 'Xoá lọc' : 'Clear'}
            </button>
          )}
        </div>
      </div>

      <VirtualTable
        rows={filtered}
        columns={cols}
        height="calc(100vh - 360px)"
        getRowKey={(r, i) => `${r.sku}-${r.warehouse ?? ''}-${r.lot ?? r.serial ?? i}`}
        emptyText={t('inventory.noData')}
      />

      {filtered.length > 0 && (
        <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
          <AlertTriangle className="h-3.5 w-3.5 text-warning" />
          {lang === 'vi' ? 'Tổng' : 'Total'} {formatNumberVN(filtered.length)} {lang === 'vi' ? 'dòng tồn' : 'inventory rows'} — virtual scroll {lang === 'vi' ? 'đang hoạt động' : 'active'}.
        </p>
      )}
    </div>
  );
}
