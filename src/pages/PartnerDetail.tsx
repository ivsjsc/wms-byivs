/**
 * Partner detail page — drill-down view for one supplier / customer / carrier.
 * Routes:
 *   /admin/suppliers/:code  → partnerType = SUPPLIER
 *   /admin/customers/:code  → partnerType = CUSTOMER
 *   /admin/carriers/:code   → partnerType = CARRIER
 *
 * Shows:
 *   - Partner header card
 *   - Stats: total amount, paid, outstanding, aging buckets
 *   - Linked invoices (= linked phiếu nhập/xuất via transactionId)
 *   - Filter by date + payment status
 *   - Per-invoice payment action (uses InvoicePaymentModal)
 *   - Recent payment history (from partner.paymentHistory)
 */
import { useEffect, useMemo, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import {
  type Invoice,
  type InvoicePartnerType,
  type PaymentStatus,
  recomputeAgingForPartner,
} from '../lib/useInvoices';
import { formatVND, formatDateVN, formatNumberVN } from '../lib/format';
import {
  ArrowLeft,
  Building,
  User,
  Truck,
  Wallet,
  Phone,
  Mail,
  MapPin,
  RefreshCw,
  Calendar,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Loader2,
  Download,
  Receipt,
  CreditCard,
} from 'lucide-react';
import InvoicePaymentModal from '../components/invoices/InvoicePaymentModal';

type StatusFilter = 'ALL' | PaymentStatus;

interface PartnerDoc {
  id: string;
  code?: string;
  name?: string;
  legalName?: string;
  taxId?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  paymentTerms?: string;
  bankName?: string;
  bankAccount?: string;
  status?: string;
  // Aggregates
  totalPurchase?: number; // supplier
  totalSpent?: number;    // customer
  totalCost?: number;     // carrier
  totalShipments?: number;
  txnCount?: number;
  orderCount?: number;
  outstandingDebt?: number;
  creditLimit?: number;
  creditUsed?: number;
  lastPaymentDate?: string;
  // Aging
  days30?: number;
  days60?: number;
  days90?: number;
  daysOver90?: number;
  debtStatus?: string;
  paymentHistory?: Array<{
    date: string;
    amount: number;
    invoiceId: string;
    paymentMethod?: string;
    note?: string;
  }>;
}

function partnerTypeFromPath(pathname: string): InvoicePartnerType {
  if (pathname.includes('/customers/')) return 'CUSTOMER';
  if (pathname.includes('/carriers/')) return 'CARRIER';
  return 'SUPPLIER';
}

function partnerCollection(type: InvoicePartnerType): string {
  if (type === 'CUSTOMER') return 'customers';
  if (type === 'CARRIER') return 'carriers';
  return 'suppliers';
}

export default function PartnerDetail() {
  const { code = '' } = useParams<{ code: string }>();
  const location = useLocation();
  const { currentOrgId } = useAuth();
  const { t } = useLang();

  const partnerType = useMemo(() => partnerTypeFromPath(location.pathname), [location.pathname]);
  const partnerColl = partnerCollection(partnerType);

  const [partner, setPartner] = useState<PartnerDoc | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [recomputing, setRecomputing] = useState(false);

  // Subscribe to partner doc
  useEffect(() => {
    if (!currentOrgId || !code) { setPartner(null); return; }
    const ref = doc(db, 'organizations', currentOrgId, partnerColl, code);
    const unsub = onSnapshot(ref, (snap) => {
      if (snap.exists()) setPartner({ id: snap.id, ...(snap.data() as any) });
      else setPartner(null);
    });
    return () => unsub();
  }, [currentOrgId, code, partnerColl]);

  // Subscribe to invoices for this partner
  useEffect(() => {
    if (!currentOrgId || !code) { setInvoices([]); return; }
    const q = query(
      collection(db, 'organizations', currentOrgId, 'invoices'),
      where('partnerType', '==', partnerType),
      where('partnerCode', '==', code),
    );
    const unsub = onSnapshot(q, (snap) => {
      const list: Invoice[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      setInvoices(list);
    });
    return () => unsub();
  }, [currentOrgId, code, partnerType]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (status !== 'ALL' && inv.paymentStatus !== status) return false;
      const dt = (inv.date ?? '').slice(0, 10);
      if (from && dt && dt < from) return false;
      if (to && dt && dt > to) return false;
      if (search) {
        const lower = search.toLowerCase();
        const hit =
          (inv.invoiceNumber ?? '').toLowerCase().includes(lower) ||
          (inv.transactionId ?? '').toLowerCase().includes(lower);
        if (!hit) return false;
      }
      return true;
    });
  }, [invoices, status, search, from, to]);

  const handleRecompute = async () => {
    if (!currentOrgId || !code) return;
    setRecomputing(true);
    try {
      await recomputeAgingForPartner(currentOrgId, partnerType, code);
    } catch (e) {
      console.warn('Aging recompute failed:', e);
    } finally {
      setRecomputing(false);
    }
  };

  if (!partner) {
    return (
      <div className="page-container space-y-4">
        <Link to={listRouteFor(partnerType)} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {t('partnerDetail.back')}
        </Link>
        <div className="bg-card border border-border rounded-lg p-8 text-center text-muted-foreground">
          {t('partnerDetail.notFound')}
        </div>
      </div>
    );
  }

  const Icon = partnerType === 'SUPPLIER' ? Building : partnerType === 'CUSTOMER' ? User : Truck;
  const totalAmount = partnerType === 'SUPPLIER'
    ? (partner.totalPurchase ?? 0)
    : partnerType === 'CUSTOMER'
      ? (partner.totalSpent ?? 0)
      : (partner.totalCost ?? 0);
  const txnCount = partnerType === 'SUPPLIER'
    ? (partner.txnCount ?? 0)
    : partnerType === 'CUSTOMER'
      ? (partner.orderCount ?? 0)
      : (partner.totalShipments ?? 0);
  const outstanding = partner.outstandingDebt ?? 0;
  const paidTotal = Math.max(0, totalAmount - outstanding);

  const exportCSV = () => {
    const rows = filteredInvoices.map((inv) => [
      formatDateVN(inv.date),
      inv.invoiceNumber ?? '',
      inv.transactionId ? inv.transactionId.slice(-8).toUpperCase() : '',
      String(inv.total ?? 0),
      String(inv.paidAmount ?? 0),
      String(inv.outstandingAmount ?? 0),
      inv.paymentStatus ?? '',
    ]);
    const headers = ['Ngày', 'Số HĐ', 'Mã phiếu', 'Tổng', 'Đã trả', 'Còn nợ', 'TT'];
    const BOM = '﻿';
    const csv = BOM + [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `partner-${code}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusBadge = (s?: PaymentStatus) => {
    if (s === 'PAID') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-success/10 text-success border border-success/30"><CheckCircle2 className="h-3 w-3" /> {t('payment.statusPaid')}</span>;
    if (s === 'PARTIAL') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-warning/10 text-warning border border-warning/30"><Clock className="h-3 w-3" /> {t('payment.statusPartial')}</span>;
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-destructive/10 text-destructive border border-destructive/30"><AlertCircle className="h-3 w-3" /> {t('payment.statusUnpaid')}</span>;
  };

  return (
    <div className="page-container space-y-4">
      <Link to={listRouteFor(partnerType)} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {t('partnerDetail.back')}
      </Link>

      {/* Header card */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-primary/10 rounded-md">
              <Icon className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">{partner.code}</div>
              <h1 className="text-xl font-bold">{partner.name}</h1>
              {partner.legalName && partner.legalName !== partner.name && (
                <div className="text-sm text-muted-foreground">{partner.legalName}</div>
              )}
              <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
                {partner.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {partner.phone}</span>}
                {partner.email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {partner.email}</span>}
                {partner.address && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {partner.address}{partner.city ? `, ${partner.city}` : ''}</span>}
                {partner.taxId && <span>MST: {partner.taxId}</span>}
                {partner.paymentTerms && <span>{t('partnerDetail.paymentTerms')}: {partner.paymentTerms}</span>}
                {partner.bankName && <span><CreditCard className="h-3 w-3 inline mr-1" />{partner.bankName} {partner.bankAccount}</span>}
              </div>
            </div>
          </div>
          <button
            onClick={handleRecompute}
            disabled={recomputing}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-background text-sm hover:bg-muted disabled:opacity-50"
          >
            {recomputing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {t('debt.recomputeAging')}
          </button>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground">{t('partnerDetail.totalAmount')}</div>
          <div className="text-lg font-bold tabular mt-1">{formatVND(totalAmount)}</div>
          <div className="text-[11px] text-muted-foreground">{formatNumberVN(txnCount)} {t('partnerDetail.transactions')}</div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground">{t('partnerDetail.totalPaid')}</div>
          <div className="text-lg font-bold tabular text-success mt-1">{formatVND(paidTotal)}</div>
          {partner.lastPaymentDate && (
            <div className="text-[11px] text-muted-foreground">{t('debt.lastPayment')}: {formatDateVN(partner.lastPaymentDate)}</div>
          )}
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground">{t('debt.outstanding')}</div>
          <div className="text-lg font-bold tabular text-warning mt-1">{formatVND(outstanding)}</div>
          {partner.debtStatus && (
            <div className="text-[11px] text-muted-foreground">{partner.debtStatus}</div>
          )}
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground">{t('debt.creditLimit')}</div>
          <div className="text-lg font-bold tabular mt-1">{formatVND(partner.creditLimit ?? 0)}</div>
          {partner.creditLimit && partner.creditLimit > 0 && (
            <div className="text-[11px] text-muted-foreground">
              {t('debt.creditUsed')}: {formatVND(partner.creditUsed ?? outstanding)}
            </div>
          )}
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground">{t('debt.agingReport')}</div>
          <div className="space-y-0.5 mt-1 text-xs tabular">
            <div className="flex justify-between"><span className="text-muted-foreground">0-30:</span><span>{formatVND(partner.days30 ?? 0)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">31-60:</span><span>{formatVND(partner.days60 ?? 0)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">61-90:</span><span>{formatVND(partner.days90 ?? 0)}</span></div>
            <div className="flex justify-between font-medium"><span className="text-destructive">&gt;90:</span><span className="text-destructive">{formatVND(partner.daysOver90 ?? 0)}</span></div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block">{t('payment.status')}</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="ALL">{t('common.all')}</option>
              <option value="UNPAID">{t('payment.statusUnpaid')}</option>
              <option value="PARTIAL">{t('payment.statusPartial')}</option>
              <option value="PAID">{t('payment.statusPaid')}</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> {t('report.fromDate')}
            </label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> {t('report.toDate')}
            </label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Search className="h-3 w-3" /> {t('common.search')}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('partnerDetail.searchPlaceholder')}
                className="flex-1 h-10 px-3 rounded-md border border-input bg-background text-sm"
              />
              <button
                onClick={exportCSV}
                className="inline-flex items-center gap-1 h-10 px-3 rounded-md border border-input bg-background text-sm hover:bg-muted whitespace-nowrap"
              >
                <Download className="h-4 w-4" /> CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice / receipt list */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-3 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold inline-flex items-center gap-2">
            <Receipt className="h-4 w-4 text-primary" />
            {partnerType === 'CUSTOMER' ? t('partnerDetail.outboundReceipts') : t('partnerDetail.inboundReceipts')}
            <span className="text-xs font-normal text-muted-foreground">({formatNumberVN(filteredInvoices.length)})</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase">
              <tr>
                <th className="text-left p-3 font-medium">{t('payment.invoiceDate')}</th>
                <th className="text-left p-3 font-medium">{t('partnerDetail.vatInvoiceNumber')}</th>
                <th className="text-left p-3 font-medium">{t('partnerDetail.receiptCode')}</th>
                <th className="text-right p-3 font-medium">{t('payment.total')}</th>
                <th className="text-right p-3 font-medium">{t('payment.paid')}</th>
                <th className="text-right p-3 font-medium">{t('payment.remaining')}</th>
                <th className="text-center p-3 font-medium">{t('payment.status')}</th>
                <th className="text-right p-3 font-medium">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredInvoices.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">{t('debt.noInvoices')}</td></tr>
              ) : filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-muted/30">
                  <td className="p-3 whitespace-nowrap">{formatDateVN(inv.date)}</td>
                  <td className="p-3 font-medium">{inv.invoiceNumber || '—'}</td>
                  <td className="p-3 font-mono text-xs text-muted-foreground">
                    {inv.transactionId ? `#${inv.transactionId.slice(-8).toUpperCase()}` : '—'}
                  </td>
                  <td className="p-3 text-right tabular">{formatVND(inv.total)}</td>
                  <td className="p-3 text-right tabular text-success">{formatVND(inv.paidAmount)}</td>
                  <td className="p-3 text-right tabular font-bold text-warning">{formatVND(inv.outstandingAmount)}</td>
                  <td className="p-3 text-center">{statusBadge(inv.paymentStatus)}</td>
                  <td className="p-3 text-right">
                    {inv.paymentStatus !== 'PAID' && (
                      <button
                        onClick={() => setPaying(inv)}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium"
                      >
                        <Wallet className="h-3 w-3" /> {t('payment.pay')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment history */}
      {partner.paymentHistory && partner.paymentHistory.length > 0 && (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-3 border-b border-border">
            <h3 className="font-semibold inline-flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              {t('debt.paymentHistory')}
              <span className="text-xs font-normal text-muted-foreground">({partner.paymentHistory.length})</span>
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase">
                <tr>
                  <th className="text-left p-3 font-medium">{t('payment.date')}</th>
                  <th className="text-left p-3 font-medium">{t('payment.invoiceNumber')}</th>
                  <th className="text-right p-3 font-medium">{t('payment.amount')}</th>
                  <th className="text-left p-3 font-medium">{t('payment.method')}</th>
                  <th className="text-left p-3 font-medium">{t('payment.note')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {[...partner.paymentHistory]
                  .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                  .slice(0, 50)
                  .map((p, idx) => (
                  <tr key={`${p.invoiceId}-${idx}`}>
                    <td className="p-3">{formatDateVN(p.date)}</td>
                    <td className="p-3 font-mono text-xs">#{p.invoiceId.slice(-8).toUpperCase()}</td>
                    <td className="p-3 text-right tabular text-success">{formatVND(p.amount)}</td>
                    <td className="p-3 text-xs">{p.paymentMethod || 'CASH'}</td>
                    <td className="p-3 text-xs text-muted-foreground">{p.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <InvoicePaymentModal
        open={!!paying}
        invoice={paying}
        onClose={() => setPaying(null)}
        onPaid={() => setPaying(null)}
      />
    </div>
  );
}

function listRouteFor(type: InvoicePartnerType): string {
  if (type === 'CUSTOMER') return '/admin/customers';
  if (type === 'CARRIER') return '/admin/carriers';
  return '/admin/suppliers';
}
