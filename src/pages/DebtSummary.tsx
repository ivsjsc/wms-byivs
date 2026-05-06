import { useEffect, useState, useMemo } from 'react';
import { collection, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Building,
  User,
  FileText,
  DollarSign,
  CreditCard,
  Download,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  PieChart,
  BarChart,
  Activity,
  Calendar,
  Mail
} from 'lucide-react';
import { formatVND, formatDateVN, formatNumberVN } from '../lib/format';
import { Bar, BarChart as RechartsBarChart, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Pie, Cell } from 'recharts';

interface Partner {
  code: string;
  name: string;
  outstandingDebt: number;
  totalPurchase?: number;
  totalSpent?: number;
  txnCount?: number;
  orderCount?: number;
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

export default function DebtSummary() {
  const { currentOrgId } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  
  const [suppliers, setSuppliers] = useState<Partner[]>([]);
  const [customers, setCustomers] = useState<Partner[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  // Subscribe to suppliers
  useEffect(() => {
    if (!currentOrgId) return;
    
    const q = query(collection(db, 'organizations', currentOrgId, 'suppliers'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sups: Partner[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        sups.push({
          code: data.code || doc.id,
          name: data.name || '',
          outstandingDebt: data.outstandingDebt || 0,
          totalPurchase: data.totalPurchase || 0,
          txnCount: data.txnCount || 0
        });
      });
      setSuppliers(sups);
    });
    
    return () => unsubscribe();
  }, [currentOrgId]);

  // Subscribe to customers
  useEffect(() => {
    if (!currentOrgId) return;
    
    const q = query(collection(db, 'organizations', currentOrgId, 'customers'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const custs: Partner[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        custs.push({
          code: data.code || doc.id,
          name: data.name || '',
          outstandingDebt: data.outstandingDebt || 0,
          totalSpent: data.totalSpent || 0,
          orderCount: data.orderCount || 0
        });
      });
      setCustomers(custs);
    });
    
    return () => unsubscribe();
  }, [currentOrgId]);

  // Subscribe to invoices
  useEffect(() => {
    if (!currentOrgId) return;
    
    const q = query(collection(db, 'organizations', currentOrgId, 'invoices'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const invs: Invoice[] = [];
      snapshot.forEach(doc => {
        invs.push({ id: doc.id, ...(doc.data() as any) });
      });
      setInvoices(invs);
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, [currentOrgId]);

  // Calculate summary stats
  const summaryStats = useMemo(() => {
    const totalSupplierDebt = suppliers.reduce((sum, sup) => sum + sup.outstandingDebt, 0);
    const totalCustomerDebt = customers.reduce((sum, cust) => sum + cust.outstandingDebt, 0);
    const totalDebt = totalSupplierDebt + totalCustomerDebt;
    
    const unpaidInvoices = invoices.filter(inv => inv.paymentStatus === 'UNPAID');
    const partiallyPaidInvoices = invoices.filter(inv => inv.paymentStatus === 'PARTIAL');
    const paidInvoices = invoices.filter(inv => inv.paymentStatus === 'PAID');
    
    return {
      totalSupplierDebt,
      totalCustomerDebt,
      totalDebt,
      unpaidInvoices: unpaidInvoices.length,
      partiallyPaidInvoices: partiallyPaidInvoices.length,
      paidInvoices: paidInvoices.length
    };
  }, [suppliers, customers, invoices]);

  // Prepare chart data
  const debtChartData = useMemo(() => {
    return [
      { name: 'NCC', value: summaryStats.totalSupplierDebt, color: '#fbbf24' },
      { name: 'KH', value: summaryStats.totalCustomerDebt, color: '#3b82f6' }
    ];
  }, [summaryStats]);

  // Top debtors data
  const topSupplierDebtors = useMemo(() => {
    return [...suppliers]
      .filter(s => s.outstandingDebt > 0)
      .sort((a, b) => b.outstandingDebt - a.outstandingDebt)
      .slice(0, 5);
  }, [suppliers]);

  const topCustomerDebtors = useMemo(() => {
    return [...customers]
      .filter(c => c.outstandingDebt > 0)
      .sort((a, b) => b.outstandingDebt - a.outstandingDebt)
      .slice(0, 5);
  }, [customers]);

  const exportPDF = () => {
    alert('PDF export functionality would be implemented here');
  };

  const exportExcel = () => {
    // Export supplier debt
    let csv = '"NCC","Tên NCC","Công nợ","Tổng mua","Số phiếu"\n';
    suppliers.forEach(s => {
      csv += `"${s.code}","${s.name}",${s.outstandingDebt},${s.totalPurchase || 0},${s.txnCount || 0}\n`;
    });
    
    // Add separator
    csv += '\n"KH","Tên KH","Công nợ","Tổng chi","Số đơn"\n';
    customers.forEach(c => {
      csv += `"${c.code}","${c.name}",${c.outstandingDebt},${c.totalSpent || 0},${c.orderCount || 0}\n`;
    });
    
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cong_no_tong_hop_${new Date().toISOString().slice(0, 10)}.csv`;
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
              <BarChart3 className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">{t('debtSummary.title')}</h1>
              <p className="text-sm text-muted-foreground">{t('debtSummary.subtitle')}</p>
            </div>
          </div>
          <div className="flex space-x-2">
            <button
              onClick={exportExcel}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm font-medium">Xuất Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('debtSummary.totalSupplierDebt')}</p>
              <p className="text-lg font-bold text-warning">{formatVND(summaryStats.totalSupplierDebt)}</p>
            </div>
            <div className="p-2 bg-orange-100 rounded-md">
              <TrendingDown className="w-4 h-4 text-orange-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('debtSummary.totalCustomerDebt')}</p>
              <p className="text-lg font-bold text-success">{formatVND(summaryStats.totalCustomerDebt)}</p>
            </div>
            <div className="p-2 bg-green-100 rounded-md">
              <TrendingUp className="w-4 h-4 text-green-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('debtSummary.totalDebt')}</p>
              <p className="text-lg font-bold">{formatVND(summaryStats.totalDebt)}</p>
            </div>
            <div className="p-2 bg-blue-100 rounded-md">
              <CreditCard className="w-4 h-4 text-blue-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('debtSummary.unpaidInvoices')}</p>
              <p className="text-lg font-bold">{formatNumberVN(summaryStats.unpaidInvoices)}</p>
            </div>
            <div className="p-2 bg-red-100 rounded-md">
              <FileText className="w-4 h-4 text-red-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Debt Distribution Chart */}
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2">
              <PieChart className="w-4 h-4 text-primary" />
              {t('debtSummary.debtDistribution')}
            </h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <Pie
                data={debtChartData}
                cx="50%"
                cy="50%"
                labelLine={true}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {debtChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Debtors */}
        <div className="space-y-6">
          {/* Top Supplier Debtors */}
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Building className="w-4 h-4 text-primary" />
                {t('debtSummary.topSupplierDebtors')}
              </h3>
            </div>
            <div className="space-y-3">
              {topSupplierDebtors.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">{t('debtSummary.noDebtors')}</p>
              ) : (
                topSupplierDebtors.map((supplier, index) => (
                  <div 
                    key={supplier.code} 
                    className="flex items-center justify-between p-2 hover:bg-muted rounded cursor-pointer"
                    onClick={() => navigate(`/suppliers/${supplier.code}`)}
                  >
                    <div>
                      <div className="font-medium">{supplier.name}</div>
                      <div className="text-xs text-muted-foreground">{supplier.code}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium text-warning">{formatVND(supplier.outstandingDebt)}</div>
                      <div className="text-xs text-muted-foreground">
                        {t('debtSummary.total')}: {formatVND(supplier.totalPurchase || 0)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Top Customer Debtors */}
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                <User className="w-4 h-4 text-primary" />
                {t('debtSummary.topCustomerDebtors')}
              </h3>
            </div>
            <div className="space-y-3">
              {topCustomerDebtors.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">{t('debtSummary.noDebtors')}</p>
              ) : (
                topCustomerDebtors.map((customer, index) => (
                  <div 
                    key={customer.code} 
                    className="flex items-center justify-between p-2 hover:bg-muted rounded cursor-pointer"
                    onClick={() => navigate(`/customers/${customer.code}`)}
                  >
                    <div>
                      <div className="font-medium">{customer.name}</div>
                      <div className="text-xs text-muted-foreground">{customer.code}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium text-success">{formatVND(customer.outstandingDebt)}</div>
                      <div className="text-xs text-muted-foreground">
                        {t('debtSummary.total')}: {formatVND(customer.totalSpent || 0)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Supplier List */}
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-3 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold inline-flex items-center gap-2">
              <Building className="h-4 w-4 text-primary" />
              {t('debtSummary.supplierList')}
              <span className="text-xs font-normal text-muted-foreground">({formatNumberVN(suppliers.length)})</span>
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase">
                <tr>
                  <th className="text-left p-3 font-medium">Mã NCC</th>
                  <th className="text-left p-3 font-medium">Tên NCC</th>
                  <th className="text-right p-3 font-medium">Công nợ</th>
                  <th className="text-right p-3 font-medium">Tổng mua</th>
                  <th className="text-right p-3 font-medium">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      {t('common.loading')}
                    </td>
                  </tr>
                ) : suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      {t('debtSummary.noSuppliers')}
                    </td>
                  </tr>
                ) : suppliers.map(supplier => (
                  <tr key={supplier.code} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-xs text-muted-foreground">{supplier.code}</td>
                    <td className="p-3 font-medium">{supplier.name}</td>
                    <td className="p-3 text-right tabular font-medium text-warning">{formatVND(supplier.outstandingDebt)}</td>
                    <td className="p-3 text-right tabular">{formatVND(supplier.totalPurchase || 0)}</td>
                    <td className="p-3 text-right">
                      <button 
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                        onClick={() => navigate(`/suppliers/${supplier.code}`)}
                      >
                        Xem <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Customer List */}
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-3 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold inline-flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              {t('debtSummary.customerList')}
              <span className="text-xs font-normal text-muted-foreground">({formatNumberVN(customers.length)})</span>
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase">
                <tr>
                  <th className="text-left p-3 font-medium">Mã KH</th>
                  <th className="text-left p-3 font-medium">Tên KH</th>
                  <th className="text-right p-3 font-medium">Công nợ</th>
                  <th className="text-right p-3 font-medium">Tổng chi</th>
                  <th className="text-right p-3 font-medium">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      {t('common.loading')}
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      {t('debtSummary.noCustomers')}
                    </td>
                  </tr>
                ) : customers.map(customer => (
                  <tr key={customer.code} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-xs text-muted-foreground">{customer.code}</td>
                    <td className="p-3 font-medium">{customer.name}</td>
                    <td className="p-3 text-right tabular font-medium text-success">{formatVND(customer.outstandingDebt)}</td>
                    <td className="p-3 text-right tabular">{formatVND(customer.totalSpent || 0)}</td>
                    <td className="p-3 text-right">
                      <button 
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                        onClick={() => navigate(`/customers/${customer.code}`)}
                      >
                        Xem <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}