import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { useSuppliers } from '../lib/useSuppliers';
import { useCustomers } from '../lib/useCustomers';
import { useCarriers } from '../lib/useCarriers';
import {
  type Invoice,
  type InvoicePartnerType,
  type PaymentStatus,
  recomputeAgingForAllPartners,
} from '../lib/useInvoices';
import { formatVND, formatDateVN, formatNumberVN } from '../lib/format';
import {
  Wallet,
  RefreshCw,
  Search,
  AlertCircle,
  Building,
  User,
  Truck,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
} from 'lucide-react';
import InvoicePaymentModal from '../components/invoices/InvoicePaymentModal';

type PartnerTypeFilter = 'ALL' | InvoicePartnerType;
type StatusFilter = 'ALL' | PaymentStatus;

export default function Debts() {
  const { currentOrgId } = useAuth();
  const { t } = useLang();
  const { suppliers } = useSuppliers(currentOrgId);
  const { customers } = useCustomers(currentOrgId);
  const { carriers } = useCarriers(currentOrgId);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [partnerType, setPartnerType] = useState<PartnerTypeFilter>('ALL');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState(new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [recomputing, setRecomputing] = useState(false);
  const [recomputeMsg, setRecomputeMsg] = useState<string | null>(null);

  // Subscribe to invoices
  useEffect(() => {
    if (!currentOrgId) { setInvoices([]); return; }
    const q = query(
      collection(db, 'organizations', currentOrgId, 'invoices'),
      orderBy('createdAt', 'desc'),
    );
    const unsub = onSnapshot(q, (snap) => {
      const list: Invoice[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setInvoices(list);
    });
    return () => unsub();
  }, [currentOrgId]);

  // Filtered invoice list
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (partnerType !== 'ALL' && inv.partnerType !== partnerType) return false;
      if (status !== 'ALL' && inv.paymentStatus !== status) return false;
      const dt = (inv.date ?? '').slice(0, 10);
      if (dt && (dt < from || dt > to)) return false;
      if (search) {
        const lower = search.toLowerCase();
        const hit =
          (inv.invoiceNumber ?? '').toLowerCase().includes(lower) ||
          (inv.partnerName ?? '').toLowerCase().includes(lower) ||
          (inv.partnerCode ?? '').toLowerCase().includes(lower);
        if (!hit) return false;
      }
      return true;
    });
  }, [invoices, partnerType, status, from, to, search]);

  // Aggregate totals across the 3 partner types from current partner snapshots
  const totals = useMemo(() => {
    const sumDebt = (arr: { outstandingDebt?: number }[]) =>
      arr.reduce((s, x) => s + (x.outstandingDebt ?? 0), 0);
    return {
      supplier: sumDebt(suppliers),
      customer: sumDebt(customers),
      carrier: sumDebt(carriers),
    };
  }, [suppliers, customers, carriers]);

  const periodOutstanding = useMemo(
    () => filteredInvoices.reduce((s, inv) => s + (inv.outstandingAmount ?? 0), 0),
    [filteredInvoices],
  );

  const handleRecomputeAll = async () => {
    if (!currentOrgId) return;
    setRecomputing(true);
    setRecomputeMsg(null);
    try {
      const [s, c, k] = await Promise.all([
        recomputeAgingForAllPartners(currentOrgId, 'SUPPLIER'),
        recomputeAgingForAllPartners(currentOrgId, 'CUSTOMER'),
        recomputeAgingForAllPartners(currentOrgId, 'CARRIER'),
      ]);
      setRecomputeMsg(t('debt.recomputedMsg').replace('{s}', String(s)).replace('{c}', String(c)).replace('{k}', String(k)));
      setTimeout(() => setRecomputeMsg(null), 4000);
    } catch (e: any) {
      setRecomputeMsg(`${t('debt.recomputeFailed')}: ${e?.message ?? ''}`);
    } finally {
      setRecomputing(false);
    }
  };

  const partnerIcon = (type?: string) => {
    if (type === 'SUPPLIER') return <Building className="h-4 w-4 text-blue-600" />;
    if (type === 'CUSTOMER') return <User className="h-4 w-4 text-green-600" />;
    if (type === 'CARRIER') return <Truck className="h-4 w-4 text-purple-600" />;
    return null;
  };

  const partnerTypeLabel = (type?: string) => {
    switch (type) {
      case 'SUPPLIER': return t('debt.suppliers');
      case 'CUSTOMER': return t('debt.customers');
      case 'CARRIER': return t('debt.carriers');
      default: return '';
    }
  };

  const statusBadge = (s?: PaymentStatus) => {
    if (s === 'PAID') return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-success/10 text-success border border-success/30">
        <CheckCircle2 className="h-3 w-3" /> {t('payment.statusPaid')}
      </span>
    );
    if (s === 'PARTIAL') return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-warning/10 text-warning border border-warning/30">
        <Clock className="h-3 w-3" /> {t('payment.statusPartial')}
      </span>
    );
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-destructive/10 text-destructive border border-destructive/30">
        <AlertCircle className="h-3 w-3" /> {t('payment.statusUnpaid')}
      </span>
    );
  };

  return (
    <div className="page-container space-y-4">
      <header className="flex flex-col sm:flex-row gap-3 justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2">
            <Wallet className="h-6 w-6 text-primary" /> {t('debt.title')}
          </h1>
          <p className="text-sm text-muted-foreground">{t('debt.subtitle')}</p>
        </div>
        <button
          onClick={handleRecomputeAll}
          disabled={recomputing || !currentOrgId}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
        >
          {recomputing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {t('debt.recomputeAging')}
        </button>
      </header>

      {recomputeMsg && (
        <div className="bg-card border border-border rounded-md p-3 text-sm inline-flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-success" /> {recomputeMsg}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground inline-flex items-center gap-1">
            <Building className="h-3 w-3" /> {t('debt.suppliers')}
          </div>
          <div className="text-xl font-bold tabular text-blue-600 mt-1">{formatVND(totals.supplier)}</div>
          <div className="text-[11px] text-muted-foreground">{t('debt.payable')}</div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground inline-flex items-center gap-1">
            <User className="h-3 w-3" /> {t('debt.customers')}
          </div>
          <div className="text-xl font-bold tabular text-green-600 mt-1">{formatVND(totals.customer)}</div>
          <div className="text-[11px] text-muted-foreground">{t('debt.receivable')}</div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground inline-flex items-center gap-1">
            <Truck className="h-3 w-3" /> {t('debt.carriers')}
          </div>
          <div className="text-xl font-bold tabular text-purple-600 mt-1">{formatVND(totals.carrier)}</div>
          <div className="text-[11px] text-muted-foreground">{t('debt.payable')}</div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground">{t('debt.periodOutstanding')}</div>
          <div className="text-xl font-bold tabular mt-1">{formatVND(periodOutstanding)}</div>
          <div className="text-[11px] text-muted-foreground">{formatNumberVN(filteredInvoices.length)} {t('debt.invoices')}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block">{t('debt.partnerType')}</label>
            <select
              value={partnerType}
              onChange={(e) => setPartnerType(e.target.value as PartnerTypeFilter)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="ALL">{t('common.all')}</option>
              <option value="SUPPLIER">{t('debt.suppliers')}</option>
              <option value="CUSTOMER">{t('debt.customers')}</option>
              <option value="CARRIER">{t('debt.carriers')}</option>
            </select>
          </div>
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
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Search className="h-3 w-3" /> {t('common.search')}
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('debt.searchPlaceholder')}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>
        </div>
      </div>

      {/* Invoice list */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase">
              <tr>
                <th className="text-left p-3 font-medium">{t('payment.invoiceDate')}</th>
                <th className="text-left p-3 font-medium">{t('payment.invoiceNumber')}</th>
                <th className="text-left p-3 font-medium">{t('debt.partnerType')}</th>
                <th className="text-left p-3 font-medium">{t('payment.partner')}</th>
                <th className="text-right p-3 font-medium">{t('payment.total')}</th>
                <th className="text-right p-3 font-medium">{t('payment.paid')}</th>
                <th className="text-right p-3 font-medium">{t('payment.remaining')}</th>
                <th className="text-center p-3 font-medium">{t('payment.status')}</th>
                <th className="text-right p-3 font-medium">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-muted-foreground">
                    {t('debt.noInvoices')}
                  </td>
                </tr>
              ) : filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-muted/30">
                  <td className="p-3 whitespace-nowrap">{formatDateVN(inv.date)}</td>
                  <td className="p-3 font-medium">{inv.invoiceNumber}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1.5">
                      {partnerIcon(inv.partnerType)}
                      <span className="text-xs">{partnerTypeLabel(inv.partnerType)}</span>
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="font-medium">{inv.partnerName}</div>
                    <div className="text-xs text-muted-foreground">{inv.partnerCode}</div>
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

      <InvoicePaymentModal
        open={!!paying}
        invoice={paying}
        onClose={() => setPaying(null)}
        onPaid={() => setPaying(null)}
      />
    </div>
  );
}
