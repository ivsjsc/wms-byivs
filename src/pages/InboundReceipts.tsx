import { useEffect, useState, useMemo } from 'react';
import { collection, getDocs, onSnapshot, query, where, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Search,
  Filter,
  Building,
  Package,
  DollarSign,
  CreditCard,
  Receipt,
  Download,
  ChevronRight,
  TrendingDown,
  Wallet
} from 'lucide-react';
import { formatVND, formatDateVN, formatNumberVN } from '../lib/format';
import { useSuppliers } from '../lib/useSuppliers';

interface Transaction {
  id: string;
  type: string;
  date: string;
  total: number;
  supplierCode: string;
  supplierName: string;
  status: string;
  invoice?: string;
  items: Array<{
    sku: string;
    name: string;
    qty: number;
    cost: number;
  }>;
}

interface Invoice {
  id: string;
  partnerCode: string;
  partnerType: string;
  total: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentStatus: string;
  type: string;
  date: string;
  invoiceNumber?: string;
  transactionId?: string;
}

export default function InboundReceipts() {
  const { currentOrgId } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const { suppliers } = useSuppliers(currentOrgId);
  
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    supplier: 'all',
    fromDate: '',
    toDate: '',
    paymentStatus: 'all'
  });

  // Subscribe to transactions
  useEffect(() => {
    if (!currentOrgId) return;
    
    const q = query(
      collection(db, 'organizations', currentOrgId, 'transactions'),
      where('type', '==', 'IN'),
      orderBy('date', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const txns: Transaction[] = [];
      snapshot.forEach(doc => {
        txns.push({ id: doc.id, ...(doc.data() as any) });
      });
      setTransactions(txns);
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, [currentOrgId]);

  // Subscribe to invoices
  useEffect(() => {
    if (!currentOrgId) return;
    
    const q = query(
      collection(db, 'organizations', currentOrgId, 'invoices'),
      where('type', '==', 'PURCHASE')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const invs: Invoice[] = [];
      snapshot.forEach(doc => {
        invs.push({ id: doc.id, ...(doc.data() as any) });
      });
      setInvoices(invs);
    });
    
    return () => unsubscribe();
  }, [currentOrgId]);

  // Calculate KPIs
  const kpis = useMemo(() => {
    const filteredInvoices = invoices.filter(inv => {
      if (filters.paymentStatus !== 'all' && inv.paymentStatus !== filters.paymentStatus) return false;
      return true;
    });
    
    const totalInboundValue = transactions.reduce((sum, txn) => sum + (txn.total || 0), 0);
    const totalDebt = filteredInvoices.reduce((sum, inv) => sum + (inv.outstandingAmount || 0), 0);
    const totalPaid = filteredInvoices.reduce((sum, inv) => sum + (inv.paidAmount || 0), 0);
    const totalInvoices = filteredInvoices.length;
    
    return {
      totalInboundValue,
      totalDebt,
      totalPaid,
      totalInvoices
    };
  }, [invoices, transactions, filters]);

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter(txn => {
      // Supplier filter
      if (filters.supplier !== 'all' && txn.supplierCode !== filters.supplier) return false;
      
      // Date filters
      if (filters.fromDate && txn.date < filters.fromDate) return false;
      if (filters.toDate && txn.date > filters.toDate) return false;
      
      return true;
    });
  }, [transactions, filters]);

  const exportCSV = () => {
    const headers = ['Mã phiếu', 'Ngày', 'NCC', 'Tổng tiền', 'SL mặt hàng', 'Trạng thái thanh toán'];
    const rows = filteredTransactions.map(txn => {
      const invoice = invoices.find(inv => inv.transactionId === txn.id);
      return [
        txn.id.slice(-8).toUpperCase(),
        formatDateVN(txn.date),
        txn.supplierName || txn.supplierCode || '',
        String(txn.total || 0),
        String(txn.items?.length || 0),
        invoice?.paymentStatus || 'Chưa có hóa đơn'
      ];
    });
    
    const BOM = '\uFEFF';
    const csvContent = BOM + [headers.join(','), ...rows.map(row => row.map(field => `"${field}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phieu_nhap_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <TrendingDown className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">{t('inboundReceipts.title')}</h1>
              <p className="text-sm text-muted-foreground">{t('inboundReceipts.subtitle')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('inboundReceipts.totalValue')}</p>
              <p className="text-lg font-bold">{formatVND(kpis.totalInboundValue)}</p>
            </div>
            <div className="p-2 bg-blue-100 rounded-md">
              <DollarSign className="w-4 h-4 text-blue-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('inboundReceipts.totalPaid')}</p>
              <p className="text-lg font-bold text-success">{formatVND(kpis.totalPaid)}</p>
            </div>
            <div className="p-2 bg-green-100 rounded-md">
              <Wallet className="w-4 h-4 text-green-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('inboundReceipts.outstandingDebt')}</p>
              <p className="text-lg font-bold text-warning">{formatVND(kpis.totalDebt)}</p>
            </div>
            <div className="p-2 bg-yellow-100 rounded-md">
              <CreditCard className="w-4 h-4 text-yellow-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('inboundReceipts.totalInvoices')}</p>
              <p className="text-lg font-bold">{formatNumberVN(kpis.totalInvoices)}</p>
            </div>
            <div className="p-2 bg-purple-100 rounded-md">
              <Receipt className="w-4 h-4 text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Building className="h-3 w-3" /> {t('inboundReceipts.supplier')}
            </label>
            <select
              value={filters.supplier}
              onChange={(e) => setFilters({...filters, supplier: e.target.value})}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="all">{t('common.all')}</option>
              {suppliers.map(supplier => (
                <option key={supplier.code} value={supplier.code}>{supplier.name}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> {t('report.fromDate')}
            </label>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters({...filters, fromDate: e.target.value})}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>
          
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> {t('report.toDate')}
            </label>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters({...filters, toDate: e.target.value})}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>
          
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block">
              {t('payment.status')}
            </label>
            <select
              value={filters.paymentStatus}
              onChange={(e) => setFilters({...filters, paymentStatus: e.target.value})}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="all">{t('common.all')}</option>
              <option value="UNPAID">{t('payment.statusUnpaid')}</option>
              <option value="PARTIAL">{t('payment.statusPartial')}</option>
              <option value="PAID">{t('payment.statusPaid')}</option>
            </select>
          </div>
          
          <div className="flex items-end">
            <button
              onClick={exportCSV}
              className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-md border border-input bg-background text-sm hover:bg-muted"
            >
              <Download className="h-4 w-4" /> {t('common.export')}
            </button>
          </div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-3 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold inline-flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            {t('inboundReceipts.list')}
            <span className="text-xs font-normal text-muted-foreground">({formatNumberVN(filteredTransactions.length)})</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase">
              <tr>
                <th className="text-left p-3 font-medium">Mã phiếu</th>
                <th className="text-left p-3 font-medium">{t('payment.invoiceDate')}</th>
                <th className="text-left p-3 font-medium">{t('inboundReceipts.supplier')}</th>
                <th className="text-right p-3 font-medium">{t('payment.total')}</th>
                <th className="text-right p-3 font-medium">Số mặt hàng</th>
                <th className="text-center p-3 font-medium">{t('payment.status')}</th>
                <th className="text-right p-3 font-medium">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground">
                    {t('inboundReceipts.noReceipts')}
                  </td>
                </tr>
              ) : filteredTransactions.map(txn => {
                const invoice = invoices.find(inv => inv.transactionId === txn.id);
                
                return (
                  <tr 
                    key={txn.id} 
                    className="hover:bg-muted/30 cursor-pointer"
                    onClick={() => navigate(`/suppliers/${txn.supplierCode}`)}
                  >
                    <td className="p-3 font-mono text-xs text-muted-foreground">
                      {txn.id.slice(-8).toUpperCase()}
                    </td>
                    <td className="p-3 whitespace-nowrap">{formatDateVN(txn.date)}</td>
                    <td className="p-3">
                      <div className="font-medium">{txn.supplierName}</div>
                      <div className="text-xs text-muted-foreground">{txn.supplierCode}</div>
                    </td>
                    <td className="p-3 text-right tabular font-medium">{formatVND(txn.total || 0)}</td>
                    <td className="p-3 text-right tabular">{formatNumberVN(txn.items?.length || 0)}</td>
                    <td className="p-3 text-center">
                      {invoice ? (
                        invoice.paymentStatus === 'PAID' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-success/10 text-success border border-success/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-success"></span> {t('payment.statusPaid')}
                          </span>
                        ) : invoice.paymentStatus === 'PARTIAL' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-warning/10 text-warning border border-warning/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-warning"></span> {t('payment.statusPartial')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-destructive/10 text-destructive border border-destructive/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-destructive"></span> {t('payment.statusUnpaid')}
                          </span>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-600">
                          Chưa lập HĐ
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <button 
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/suppliers/${txn.supplierCode}`);
                        }}
                      >
                        Xem <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}