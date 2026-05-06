import { useEffect, useMemo, useState } from 'react';
import { useParams, useLocation, Link, useNavigate } from 'react-router-dom';
import { collection, doc, onSnapshot, query, where, getDocs } from 'firebase/firestore';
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
  Package,
  DollarSign,
  ReceiptText,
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

interface Transaction {
  id: string;
  type: string;
  date: string;
  total: number;
  supplierCode: string;
  supplierName: string;
  invoice?: string;
  items: Array<{
    sku: string;
    name: string;
    qty: number;
    cost: number;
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

export default function SupplierDetail() {
  const { code = '' } = useParams<{ code: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { currentOrgId } = useAuth();
  const { t } = useLang();

  const partnerType = useMemo(() => partnerTypeFromPath(location.pathname), [location.pathname]);
  const partnerColl = partnerCollection(partnerType);

  const [partner, setPartner] = useState<PartnerDoc | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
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

  // Fetch transactions for this supplier
  useEffect(() => {
    if (!currentOrgId || !code) { setTransactions([]); return; }
    
    const fetchTransactions = async () => {
      const q = query(
        collection(db, 'organizations', currentOrgId, 'transactions'),
        where('supplierCode', '==', code),
        where('type', '==', 'IN')
      );
      
      const snapshot = await getDocs(q);
      const txns: Transaction[] = [];
      snapshot.forEach(doc => {
        txns.push({ id: doc.id, ...(doc.data() as any) });
      });
      
      // Sort by date descending
      txns.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      setTransactions(txns);
    };
    
    fetchTransactions();
  }, [currentOrgId, code]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((txn) => {
      const dt = (txn.date ?? '').slice(0, 10);
      if (from && dt && dt < from) return false;
      if (to && dt && dt > to) return false;
      if (search) {
        const lower = search.toLowerCase();
        const hit = 
          (txn.id ?? '').toLowerCase().includes(lower) ||
          (txn.invoice ?? '').toLowerCase().includes(lower) ||
          txn.items.some(item => 
            item.sku.toLowerCase().includes(lower) || 
            item.name.toLowerCase().includes(lower)
          );
        if (!hit) return false;
      }
      return true;
    });
  }, [transactions, search, from, to]);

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
        <button 
          onClick={() => navigate(-1)} 
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {t('partnerDetail.back')}
        </button>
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
    const rows = filteredTransactions.map((txn) => [
      formatDateVN(txn.date),
      txn.id.slice(-8).toUpperCase(),
      txn.invoice || '',
      String(txn.items.reduce((sum, item) => sum + item.qty * item.cost, 0)),
      String(txn.items.length),
      txn.items.map(item => item.sku).join('; ')
    ]);
    const headers = ['Ngày', 'Mã phiếu', 'Số HĐ', 'Tổng tiền', 'Số mặt hàng', 'SKU'];
    const BOM = '﻿';
    const csv = BOM + [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phieu-nhap-ncc-${code}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-container space-y-4">
      <button 
        onClick={() => navigate(-1)} 
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {t('partnerDetail.back')}
      </button>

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
          <div className="text-xs text-muted-foreground">{t('debt.paymentMethod')}</div>
          <div className="text-lg font-bold tabular mt-1">
            {partner.paymentTerms || 'Chuyển khoản'}
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs text-muted-foreground">Số HĐ VAT</div>
          <div className="text-lg font-bold tabular mt-1">
            {formatNumberVN(invoices.filter(inv => inv.type === 'PURCHASE').length)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> {t('report.fromDate')}
            </label>
            <input 
              type="date" 
              value={from} 
              onChange={(e) => setFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" 
            />
          </div>
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> {t('report.toDate')}
            </label>
            <input 
              type="date" 
              value={to} 
              onChange={(e) => setTo(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" 
            />
          </div>
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Search className="h-3 w-3" /> {t('common.search')}
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('partnerDetail.searchPlaceholder')}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block invisible">
              Action
            </label>
            <button
              onClick={exportCSV}
              className="w-full inline-flex items-center justify-center gap-1 h-10 rounded-md border border-input bg-background text-sm hover:bg-muted"
            >
              <Download className="h-4 w-4" /> CSV
            </button>
          </div>
        </div>
      </div>

      {/* Inbound receipts list */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-3 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold inline-flex items-center gap-2">
            <Receipt className="h-4 w-4 text-primary" />
            {t('partnerDetail.inboundReceipts')}
            <span className="text-xs font-normal text-muted-foreground">({formatNumberVN(filteredTransactions.length)})</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase">
              <tr>
                <th className="text-left p-3 font-medium">{t('payment.invoiceDate')}</th>
                <th className="text-left p-3 font-medium">Mã phiếu</th>
                <th className="text-left p-3 font-medium">Số HĐ</th>
                <th className="text-right p-3 font-medium">{t('payment.total')}</th>
                <th className="text-right p-3 font-medium">Số mặt hàng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTransactions.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">{t('debt.noInvoices')}</td></tr>
              ) : filteredTransactions.map((txn) => (
                <tr key={txn.id} className="hover:bg-muted/30">
                  <td className="p-3 whitespace-nowrap">{formatDateVN(txn.date)}</td>
                  <td className="p-3 font-mono text-xs text-muted-foreground">
                    {txn.id ? `#${txn.id.slice(-8).toUpperCase()}` : '—'}
                  </td>
                  <td className="p-3 font-medium">{txn.invoice || '—'}</td>
                  <td className="p-3 text-right tabular font-medium">{formatVND(txn.items.reduce((sum, item) => sum + item.qty * item.cost, 0))}</td>
                  <td className="p-3 text-right tabular">{formatNumberVN(txn.items.length)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice / receipt list */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-3 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold inline-flex items-center gap-2">
            <ReceiptText className="h-4 w-4 text-primary" />
            Hoá đơn VAT
            <span className="text-xs font-normal text-muted-foreground">({formatNumberVN(invoices.filter(inv => inv.type === 'PURCHASE').length)})</span>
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
              {invoices.filter(inv => inv.type === 'PURCHASE').length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">{t('debt.noInvoices')}</td></tr>
              ) : invoices.filter(inv => inv.type === 'PURCHASE').map((inv) => (
                <tr key={inv.id} className="hover:bg-muted/30">
                  <td className="p-3 whitespace-nowrap">{formatDateVN(inv.date)}</td>
                  <td className="p-3 font-medium">{inv.invoiceNumber || '—'}</td>
                  <td className="p-3 font-mono text-xs text-muted-foreground">
                    {inv.transactionId ? `#${inv.transactionId.slice(-8).toUpperCase()}` : '—'}
                  </td>
                  <td className="p-3 text-right tabular">{formatVND(inv.total)}</td>
                  <td className="p-3 text-right tabular text-success">{formatVND(inv.paidAmount)}</td>
                  <td className="p-3 text-right tabular font-bold text-warning">{formatVND(inv.outstandingAmount)}</td>
                  <td className="p-3 text-center">
                    {inv.paymentStatus === 'PAID' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-success/10 text-success border border-success/30">
                        <CheckCircle2 className="h-3 w-3" /> {t('payment.statusPaid')}
                      </span>
                    ) : inv.paymentStatus === 'PARTIAL' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-warning/10 text-warning border border-warning/30">
                        <Clock className="h-3 w-3" /> {t('payment.statusPartial')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-destructive/10 text-destructive border border-destructive/30">
                        <AlertCircle className="h-3 w-3" /> {t('payment.statusUnpaid')}
                      </span>
                    )}
                  </td>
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