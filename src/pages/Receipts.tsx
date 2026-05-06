/**
 * Receipts (Phiếu nhập / xuất) management page.
 * Shows all transactions (IN/OUT) with filters, detail drawer, and status updates.
 */
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { ArrowDownToLine, ArrowUpFromLine, FileSpreadsheet, Search, X, Loader2, Lock, CheckCircle2, AlertTriangle, Printer, Calendar, Wallet } from 'lucide-react';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { formatDateTimeVN, formatVND, formatNumberVN } from '../lib/format';
import { writeAuditLog } from '../lib/auditLog';
import { ReceiptA5 } from '../components/ReceiptA5';
import { useSuppliers } from '../lib/useSuppliers';
import { useCustomers } from '../lib/useCustomers';
import type { Invoice, PaymentStatus } from '../lib/useInvoices';

interface TransactionItem {
  sku: string;
  name: string;
  qty: number;
  cost?: number;
  price?: number;
  lot?: string;
  expiry?: string;
}

interface Transaction {
  id: string;
  orgId?: string;
  type: 'IN' | 'OUT';
  // Inbound fields
  supplier?: string;
  supplierCode?: string;
  supplierName?: string;
  invoice?: string;
  // Outbound fields
  customer?: string;
  customerCode?: string;
  customerName?: string;
  carrier?: string;
  carrierCode?: string;
  carrierName?: string;
  reason?: string;
  strategy?: string;
  isDisposal?: boolean;
  // Common fields
  warehouse?: string;
  items?: TransactionItem[];
  total?: number;
  status?: string;
  note?: string;
  date?: string;
  createdAt?: any;
  createdBy?: string;
  createdByName?: string;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  LOCKED: 'Đã khoá',
  CANCELLED: 'Đã huỷ',
};

const STATUS_TONE: Record<string, string> = {
  PENDING: 'tag-warning',
  CONFIRMED: 'tag-success',
  LOCKED: 'tag-info',
  CANCELLED: 'tag-danger',
};

export default function PhieuNhapXuat() {
  const { currentOrgId, user } = useAuth();
  const { t, lang } = useLang();
  const [rows, setRows] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [supplierFilter, setSupplierFilter] = useState<string>('ALL');
  const [customerFilter, setCustomerFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | PaymentStatus>('ALL');
  const { suppliers } = useSuppliers(currentOrgId);
  const { customers } = useCustomers(currentOrgId);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  // Subscribe to invoices to derive payment status per transaction
  useEffect(() => {
    if (!currentOrgId) { setInvoices([]); return; }
    const unsub = onSnapshot(
      query(collection(db, 'organizations', currentOrgId, 'invoices')),
      (snap) => {
        const list: Invoice[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
        setInvoices(list);
      },
      (err) => console.error('invoices snapshot error:', err),
    );
    return () => unsub();
  }, [currentOrgId]);

  // Map transactionId → primary invoice (PURCHASE/SALES, not the CARRIER one).
  const invByTxnId = useMemo(() => {
    const m = new Map<string, Invoice>();
    for (const inv of invoices) {
      if (!inv.transactionId) continue;
      // Prefer non-CARRIER invoice as the primary one for payment status display.
      const existing = m.get(inv.transactionId);
      if (!existing || (existing.partnerType === 'CARRIER' && inv.partnerType !== 'CARRIER')) {
        m.set(inv.transactionId, inv);
      }
    }
    return m;
  }, [invoices]);

  useEffect(() => {
    if (!currentOrgId) return;
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'organizations', currentOrgId, 'transactions')),
      (snap) => {
        const list: Transaction[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
        // Sort newest first by createdAt or date
        list.sort((a, b) => {
          const aT = a.createdAt?.seconds ?? new Date(a.date || 0).getTime() / 1000;
          const bT = b.createdAt?.seconds ?? new Date(b.date || 0).getTime() / 1000;
          return bT - aT;
        });
        setRows(list);
        setLoading(false);
      },
      (err) => {
        console.error('transactions snapshot error:', err);
        setLoading(false);
      },
    );
    return () => unsub();
  }, [currentOrgId]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (typeFilter !== 'ALL' && r.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;

      // Supplier filter (only relevant for IN)
      if (supplierFilter !== 'ALL' && r.type === 'IN') {
        const code = r.supplierCode ?? r.supplier ?? '';
        if (code !== supplierFilter) return false;
      } else if (supplierFilter !== 'ALL' && r.type === 'OUT') {
        return false; // hide OUT when filtering by supplier
      }

      // Customer filter (only relevant for OUT)
      if (customerFilter !== 'ALL' && r.type === 'OUT') {
        const code = r.customerCode ?? r.customer ?? '';
        if (code !== customerFilter) return false;
      } else if (customerFilter !== 'ALL' && r.type === 'IN') {
        return false;
      }

      // Payment status (from linked invoice)
      if (paymentFilter !== 'ALL') {
        const inv = invByTxnId.get(r.id);
        if (!inv) return false;
        if (inv.paymentStatus !== paymentFilter) return false;
      }

      if (dateFrom || dateTo) {
        const d = r.date?.slice(0, 10) ?? '';
        if (dateFrom && d < dateFrom) return false;
        if (dateTo && d > dateTo) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        const code = r.id.toLowerCase();
        const partner = (r.supplierName ?? r.customerName ?? r.supplier ?? r.customer ?? '').toLowerCase();
        const inv = (r.invoice ?? '').toLowerCase();
        const wh = (r.warehouse ?? '').toLowerCase();
        const itemMatch = (r.items ?? []).some((it) =>
          it.sku.toLowerCase().includes(q) || (it.name ?? '').toLowerCase().includes(q),
        );
        if (!code.includes(q) && !partner.includes(q) && !inv.includes(q) && !wh.includes(q) && !itemMatch) {
          return false;
        }
      }
      return true;
    });
  }, [rows, typeFilter, statusFilter, dateFrom, dateTo, search, supplierFilter, customerFilter, paymentFilter, invByTxnId]);

  // Aggregate stats
  const stats = useMemo(() => {
    const inTxns = rows.filter((r) => r.type === 'IN');
    const outTxns = rows.filter((r) => r.type === 'OUT');
    const inTotal = inTxns.reduce((s, t) => s + (t.total ?? 0), 0);
    const outTotal = outTxns.reduce((s, t) => s + (t.total ?? 0), 0);
    const pending = rows.filter((r) => r.status === 'PENDING').length;
    return { inCount: inTxns.length, outCount: outTxns.length, inTotal, outTotal, pending };
  }, [rows]);

  const cols: VTColumn<Transaction>[] = [
    {
      key: 'type', header: t('receipts.type'), width: 80,
      render: (r) => (
        <span className={`tag inline-flex items-center gap-1 ${r.type === 'IN' ? 'tag-success' : 'tag-warning'}`}>
          {r.type === 'IN' ? <ArrowDownToLine className="h-3 w-3" /> : <ArrowUpFromLine className="h-3 w-3" />}
          {r.type === 'IN' ? t('receipts.inboundLabel') : t('receipts.outboundLabel')}
        </span>
      ),
    },
    {
      key: 'id', header: t('receipts.code'), width: 130,
      render: (r) => <span className="mono text-xs">#{r.id.slice(-8).toUpperCase()}</span>,
    },
    {
      key: 'date', header: t('receipts.date'), width: 150,
      render: (r) => <span className="text-xs">{formatDateTimeVN(r.date)}</span>,
    },
    {
      key: 'partner', header: t('receipts.partner'),
      render: (r) => (
        <span className="truncate">
          {r.type === 'IN'
            ? (r.supplierName ?? r.supplier ?? '—')
            : (r.customerName ?? r.customer ?? (r.isDisposal ? <em className="text-muted-foreground">— (xuất nội bộ)</em> : '—'))}
        </span>
      ),
    },
    {
      key: 'wh', header: t('receipts.warehouse'), width: 100,
      render: (r) => <span className="mono text-xs">{r.warehouse ?? '—'}</span>,
    },
    {
      key: 'items', header: t('receipts.products'), width: 60, align: 'right',
      render: (r) => <span className="tabular text-xs">{formatNumberVN(r.items?.length ?? 0)}</span>,
    },
    {
      key: 'total', header: t('receipts.total'), width: 130, align: 'right',
      render: (r) => <span className={`tabular text-xs font-medium ${r.type === 'IN' ? 'text-success' : 'text-warning'}`}>{formatVND(r.total ?? 0)}</span>,
    },
    {
      key: 'reason', header: t('receipts.reason'), width: 140,
      render: (r) => (
        <span className="text-xs text-muted-foreground truncate">
          {r.type === 'IN' ? (r.invoice ?? '—') : (r.reason ?? '—')}
        </span>
      ),
    },
    {
      key: 'staff', header: t('receipts.createdBy'), width: 120,
      render: (r) => <span className="text-xs truncate">{r.createdByName ?? r.createdBy?.slice(0, 8) ?? '—'}</span>,
    },
    {
      key: 'status', header: t('receipts.status'), width: 120,
      render: (r) => {
        const s = r.status ?? 'PENDING';
        return <span className={`tag ${STATUS_TONE[s] ?? 'tag-muted'}`}>{STATUS_LABEL[s] ?? s}</span>;
      },
    },
  ];

  const exportCSV = () => {
    const BOM = '﻿';
    const headers = ['Loại', 'Mã phiếu', 'Ngày', 'Đối tác', 'Mã ĐT', 'Kho', 'Số HĐ/Lý do', 'Số dòng', 'Tổng tiền', 'Trạng thái', 'Người tạo'];
    const csvRows: string[] = [];
    for (const r of filtered) {
      csvRows.push([
        r.type === 'IN' ? 'Nhập' : 'Xuất',
        r.id.slice(-8).toUpperCase(),
        r.date ?? '',
        r.supplierName ?? r.customerName ?? r.supplier ?? r.customer ?? '',
        r.supplierCode ?? r.customerCode ?? '',
        r.warehouse ?? '',
        r.type === 'IN' ? (r.invoice ?? '') : (r.reason ?? ''),
        String(r.items?.length ?? 0),
        String(r.total ?? 0),
        STATUS_LABEL[r.status ?? 'PENDING'] ?? '',
        r.createdByName ?? r.createdBy ?? '',
      ].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','));
    }
    const blob = new Blob([BOM + headers.join(',') + '\n' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `phieu-nhap-xuat_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const clearFilters = () => {
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    setSupplierFilter('ALL');
    setCustomerFilter('ALL');
    setPaymentFilter('ALL');
  };

  const hasFilters = typeFilter !== 'ALL' || statusFilter !== 'ALL' || dateFrom || dateTo || search
    || supplierFilter !== 'ALL' || customerFilter !== 'ALL' || paymentFilter !== 'ALL';

  return (
    <div className="page-container space-y-4">
      <header className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{lang === 'vi' ? 'Phiếu nhập / xuất' : 'Receipts (In / Out)'}</h1>
          <p className="text-sm text-muted-foreground">
            {lang === 'vi' ? 'Quản lý toàn bộ phiếu nhập kho và xuất kho — lịch sử + trạng thái + chi tiết.' : 'Manage all inbound/outbound receipts — history, status, details.'}
          </p>
        </div>
        <button onClick={exportCSV} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card text-sm">
          <FileSpreadsheet className="h-4 w-4" /> {lang === 'vi' ? 'Xuất CSV' : 'Export CSV'}
        </button>
      </header>

      {/* Stats strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label={lang === 'vi' ? 'Tổng phiếu' : 'Total'} value={formatNumberVN(rows.length)} tone="default" />
        <StatCard label={lang === 'vi' ? 'Phiếu nhập' : 'Inbound'} value={formatNumberVN(stats.inCount)} sub={formatVND(stats.inTotal)} tone="success" icon={<ArrowDownToLine className="h-4 w-4" />} />
        <StatCard label={lang === 'vi' ? 'Phiếu xuất' : 'Outbound'} value={formatNumberVN(stats.outCount)} sub={formatVND(stats.outTotal)} tone="warning" icon={<ArrowUpFromLine className="h-4 w-4" />} />
        <StatCard label={lang === 'vi' ? 'Chờ duyệt' : 'Pending'} value={formatNumberVN(stats.pending)} tone={stats.pending > 0 ? 'danger' : 'default'} icon={<AlertTriangle className="h-4 w-4" />} />
        <StatCard label={lang === 'vi' ? 'Cân đối' : 'Balance'} value={formatVND(stats.inTotal - stats.outTotal)} tone="default" />
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-3 space-y-2">
        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm mã phiếu / NCC / KH / SKU / hoá đơn / kho…' : 'Search receipt / partner / SKU / invoice / warehouse…'}
              className="w-full h-9 pl-9 pr-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="h-9 px-2 rounded-md border border-input bg-background text-sm">
            <option value="ALL">{lang === 'vi' ? 'Tất cả loại' : 'All types'}</option>
            <option value="IN">{lang === 'vi' ? 'Phiếu nhập' : 'Inbound'}</option>
            <option value="OUT">{lang === 'vi' ? 'Phiếu xuất' : 'Outbound'}</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 px-2 rounded-md border border-input bg-background text-sm">
            <option value="ALL">{lang === 'vi' ? 'Tất cả trạng thái' : 'All statuses'}</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>

        {/* Partner + payment status filters */}
        <div className="flex flex-wrap gap-2 items-center text-xs">
          {typeFilter !== 'OUT' && (
            <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} className="h-8 px-2 rounded-md border border-input bg-background text-xs min-w-[160px]">
              <option value="ALL">{lang === 'vi' ? 'Tất cả NCC' : 'All suppliers'}</option>
              {suppliers.map((s) => <option key={s.code} value={s.code}>{s.code} — {s.name}</option>)}
            </select>
          )}
          {typeFilter !== 'IN' && (
            <select value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)} className="h-8 px-2 rounded-md border border-input bg-background text-xs min-w-[160px]">
              <option value="ALL">{lang === 'vi' ? 'Tất cả KH' : 'All customers'}</option>
              {customers.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
            </select>
          )}
          <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value as any)} className="h-8 px-2 rounded-md border border-input bg-background text-xs">
            <option value="ALL">{lang === 'vi' ? 'TT thanh toán' : 'Payment'}</option>
            <option value="UNPAID">{lang === 'vi' ? 'Chưa trả' : 'Unpaid'}</option>
            <option value="PARTIAL">{lang === 'vi' ? 'Trả một phần' : 'Partial'}</option>
            <option value="PAID">{lang === 'vi' ? 'Đã trả' : 'Paid'}</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2 items-center text-xs">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">{lang === 'vi' ? 'Khoảng ngày:' : 'Date range:'}</span>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 px-2 rounded-md border border-input bg-background text-xs" />
          <span className="text-muted-foreground">→</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-8 px-2 rounded-md border border-input bg-background text-xs" />
          {hasFilters && (
            <button onClick={clearFilters} className="h-8 px-2 rounded-md border border-input text-xs hover:bg-muted inline-flex items-center gap-1">
              <X className="h-3 w-3" /> {lang === 'vi' ? 'Xoá lọc' : 'Clear'}
            </button>
          )}
          <span className="ml-auto text-muted-foreground">
            {lang === 'vi' ? 'Hiển thị' : 'Showing'} <b>{formatNumberVN(filtered.length)}</b> / {formatNumberVN(rows.length)}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin mr-2" /> {lang === 'vi' ? 'Đang tải…' : 'Loading…'}
        </div>
      ) : (
        <VirtualTable
          rows={filtered}
          columns={cols}
          height="calc(100vh - 380px)"
          onRowClick={(r) => setDetail(r)}
          emptyText={hasFilters
            ? (lang === 'vi' ? 'Không tìm thấy phiếu nào khớp bộ lọc.' : 'No receipts match the filters.')
            : (lang === 'vi' ? 'Chưa có phiếu nhập/xuất nào.' : 'No receipts yet.')}
        />
      )}

      {detail && (
        <ReceiptDetailDrawer
          tx={detail}
          orgId={currentOrgId}
          userId={user?.uid}
          userName={user?.displayName ?? user?.email ?? ''}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}

/* ─── Stat card ─── */
function StatCard({ label, value, sub, tone = 'default', icon }: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  icon?: any;
}) {
  const toneCls = {
    default: 'border-border',
    success: 'border-success/30 bg-success/5',
    warning: 'border-warning/30 bg-warning/5',
    danger: 'border-danger/30 bg-danger/5',
  }[tone];
  const valueCls = {
    default: '',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
  }[tone];
  return (
    <div className={`rounded-lg border ${toneCls} p-3 space-y-1`}>
      <div className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
        {icon} {label}
      </div>
      <div className={`text-xl font-bold tabular ${valueCls}`}>{value}</div>
      {sub && <div className="text-[10px] text-muted-foreground tabular">{sub}</div>}
    </div>
  );
}

/* ─── Detail drawer ─── */
function ReceiptDetailDrawer({ tx, orgId, userId, userName, onClose }: {
  tx: Transaction;
  orgId: string | null;
  userId?: string;
  userName: string;
  onClose: () => void;
}) {
  const { lang } = useLang();
  const [busy, setBusy] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const isLocked = tx.status === 'LOCKED';
  const isCancelled = tx.status === 'CANCELLED';

  const updateStatus = async (newStatus: string) => {
    if (!orgId) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'organizations', orgId, 'transactions', tx.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
        updatedBy: userId,
      });
      writeAuditLog(orgId, userId!, {
        action: newStatus === 'LOCKED' ? 'LOCK_TRANSACTION' : 'UPDATE_TRANSACTION',
        detail: `${tx.type === 'IN' ? 'Phiếu nhập' : 'Phiếu xuất'} #${tx.id.slice(-8).toUpperCase()}: ${tx.status ?? 'PENDING'} → ${newStatus} bởi ${userName}`,
        collectionName: 'transactions',
        docId: tx.id,
        meta: { oldStatus: tx.status, newStatus, type: tx.type },
      });
      onClose();
    } catch (e) {
      console.error(e);
      alert(lang === 'vi' ? 'Cập nhật thất bại.' : 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  if (showPrint) {
    return (
      <div className="fixed inset-0 z-50 bg-white overflow-auto p-6">
        <div className="max-w-3xl mx-auto space-y-3">
          <div className="flex justify-between no-print">
            <h2 className="text-xl font-bold">{lang === 'vi' ? 'In phiếu A5' : 'Print A5'}</h2>
            <div className="flex gap-2">
              <button onClick={() => window.print()} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">
                <Printer className="h-4 w-4" /> {lang === 'vi' ? 'In' : 'Print'}
              </button>
              <button onClick={() => setShowPrint(false)} className="h-10 px-3 rounded-md border border-input text-sm">
                {lang === 'vi' ? 'Đóng' : 'Close'}
              </button>
            </div>
          </div>
          <ReceiptA5
            title={tx.type === 'IN' ? 'PHIẾU NHẬP KHO' : 'PHIẾU XUẤT KHO'}
            id={tx.id}
            info={{
              supplier: tx.supplierName ?? tx.supplier ?? '',
              customer: tx.customerName ?? tx.customer ?? '',
              warehouse: tx.warehouse ?? '',
              invoice: tx.invoice ?? '',
              note: tx.note ?? '',
            } as any}
            items={(tx.items ?? []).map((it) => ({
              sku: it.sku,
              name: it.name,
              qty: it.qty,
              cost: it.cost ?? it.price ?? 0,
            }))}
            total={tx.total ?? 0}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-xl bg-card border-l border-border flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">{tx.type === 'IN' ? 'Phiếu nhập' : 'Phiếu xuất'}</div>
            <div className="font-semibold mono">#{tx.id.slice(-8).toUpperCase()}</div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <Info label={lang === 'vi' ? 'Loại' : 'Type'} value={tx.type === 'IN' ? 'Nhập kho' : 'Xuất kho'} />
            <Info label={lang === 'vi' ? 'Trạng thái' : 'Status'} value={STATUS_LABEL[tx.status ?? 'PENDING'] ?? tx.status ?? '—'} />
            <Info label={lang === 'vi' ? 'Ngày tạo' : 'Created'} value={formatDateTimeVN(tx.date)} />
            <Info label={lang === 'vi' ? 'Người tạo' : 'Created by'} value={tx.createdByName ?? tx.createdBy?.slice(0, 12) ?? '—'} />
            <Info label={lang === 'vi' ? 'Kho' : 'Warehouse'} value={tx.warehouse ?? '—'} />
            {tx.type === 'IN' ? (
              <>
                <Info label={lang === 'vi' ? 'Nhà cung cấp' : 'Supplier'} value={tx.supplierName ?? tx.supplier ?? '—'} />
                <Info label={lang === 'vi' ? 'Số HĐ' : 'Invoice'} value={tx.invoice ?? '—'} />
              </>
            ) : (
              <>
                <Info label={lang === 'vi' ? 'Khách hàng' : 'Customer'} value={tx.customerName ?? tx.customer ?? (tx.isDisposal ? '— (xuất nội bộ)' : '—')} />
                <Info label={lang === 'vi' ? 'Carrier' : 'Carrier'} value={tx.carrierName ?? tx.carrier ?? '—'} />
                <Info label={lang === 'vi' ? 'Lý do' : 'Reason'} value={tx.reason ?? '—'} />
                {tx.strategy && <Info label="FEFO/FIFO" value={tx.strategy} />}
              </>
            )}
          </div>

          {tx.note && (
            <div>
              <div className="text-xs text-muted-foreground">{lang === 'vi' ? 'Ghi chú' : 'Note'}</div>
              <div className="font-medium">{tx.note}</div>
            </div>
          )}

          {/* Items list */}
          <div className="border-t border-border pt-3">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-2">
              {lang === 'vi' ? 'Chi tiết hàng' : 'Items'} ({tx.items?.length ?? 0})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground border-b border-border">
                    <th className="py-1.5 pr-2">SKU</th>
                    <th className="py-1.5 pr-2">{lang === 'vi' ? 'Tên' : 'Name'}</th>
                    {tx.type === 'IN' && <th className="py-1.5 pr-2">Lot</th>}
                    {tx.type === 'IN' && <th className="py-1.5 pr-2">HSD</th>}
                    <th className="py-1.5 pr-2 text-right">SL</th>
                    <th className="py-1.5 pr-2 text-right">{tx.type === 'IN' ? 'Giá vốn' : 'Đơn giá'}</th>
                    <th className="py-1.5 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {(tx.items ?? []).map((it, i) => {
                    const unitPrice = it.cost ?? it.price ?? 0;
                    return (
                      <tr key={i} className="border-b border-border last:border-0">
                        <td className="py-1.5 pr-2 mono">{it.sku}</td>
                        <td className="py-1.5 pr-2">{it.name}</td>
                        {tx.type === 'IN' && <td className="py-1.5 pr-2 mono">{it.lot ?? '—'}</td>}
                        {tx.type === 'IN' && <td className="py-1.5 pr-2 tabular">{it.expiry ?? '—'}</td>}
                        <td className="py-1.5 pr-2 text-right tabular">{formatNumberVN(it.qty)}</td>
                        <td className="py-1.5 pr-2 text-right tabular">{formatVND(unitPrice)}</td>
                        <td className="py-1.5 text-right tabular font-medium">{formatVND(it.qty * unitPrice)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="font-semibold border-t border-border">
                    <td colSpan={tx.type === 'IN' ? 6 : 4} className="py-2 pr-2 text-right">{lang === 'vi' ? 'Tổng cộng' : 'Total'}</td>
                    <td className="py-2 text-right tabular text-primary">{formatVND(tx.total ?? 0)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Status actions */}
          {!isLocked && !isCancelled && (
            <div className="border-t border-border pt-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase mb-2">
                {lang === 'vi' ? 'Cập nhật trạng thái' : 'Update status'}
              </div>
              <div className="flex flex-wrap gap-2">
                {tx.status === 'PENDING' && (
                  <button
                    onClick={() => updateStatus('CONFIRMED')}
                    disabled={busy}
                    className="h-9 px-3 rounded-md bg-success text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    {lang === 'vi' ? 'Xác nhận' : 'Confirm'}
                  </button>
                )}
                {(tx.status === 'PENDING' || tx.status === 'CONFIRMED') && (
                  <button
                    onClick={() => updateStatus('LOCKED')}
                    disabled={busy}
                    className="h-9 px-3 rounded-md border border-input bg-card text-xs font-medium inline-flex items-center gap-1.5 hover:bg-muted disabled:opacity-50"
                  >
                    <Lock className="h-3.5 w-3.5" /> {lang === 'vi' ? 'Khoá phiếu' : 'Lock'}
                  </button>
                )}
                {tx.status === 'PENDING' && (
                  <button
                    onClick={() => updateStatus('CANCELLED')}
                    disabled={busy}
                    className="h-9 px-3 rounded-md border border-danger/40 text-danger text-xs font-medium inline-flex items-center gap-1.5 hover:bg-danger/10 disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" /> {lang === 'vi' ? 'Huỷ phiếu' : 'Cancel'}
                  </button>
                )}
              </div>
              <div className="text-[10px] text-muted-foreground mt-2">
                {lang === 'vi'
                  ? '⚠ Khi khoá phiếu, không thể chỉnh sửa nữa (chỉ admin mới mở khoá được).'
                  : '⚠ Once locked, only admin can unlock.'}
              </div>
            </div>
          )}

          {isLocked && (
            <div className="bg-info/10 border border-info/30 rounded-md p-3 text-xs flex items-center gap-2">
              <Lock className="h-4 w-4 text-info" />
              {lang === 'vi' ? 'Phiếu đã được khoá — không thể chỉnh sửa.' : 'This receipt is locked.'}
            </div>
          )}
          {isCancelled && (
            <div className="bg-danger/10 border border-danger/30 rounded-md p-3 text-xs flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-danger" />
              {lang === 'vi' ? 'Phiếu đã bị huỷ.' : 'This receipt is cancelled.'}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button onClick={() => setShowPrint(true)} className="h-10 px-3 rounded-md border border-input text-sm inline-flex items-center gap-2">
            <Printer className="h-4 w-4" /> {lang === 'vi' ? 'In phiếu A5' : 'Print A5'}
          </button>
          <button onClick={onClose} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            {lang === 'vi' ? 'Đóng' : 'Close'}
          </button>
        </div>
      </aside>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="font-medium truncate">{value}</div>
    </div>
  );
}
