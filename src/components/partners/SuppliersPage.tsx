import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building, Plus, Search, Filter, Download, TrendingUp, Users, Package, AlertCircle } from 'lucide-react';
import { useSuppliers, type Supplier } from '../../lib/useSuppliers';
import VirtualTable from '../common/VirtualTable';
import KPICard from '../common/KPICard';
import SupplierDrawer from './SupplierDrawer';
import { useLang } from '../../contexts/LangContext';
import { useAuth } from '../../contexts/AuthContext';

export default function SuppliersPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const { currentOrgId, user } = useAuth();
  const { suppliers, createSupplier, updateSupplier } = useSuppliers(currentOrgId);
  const loading = false;
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filters, setFilters] = useState({
    status: 'all',
    category: 'all'
  });

  // Calculate KPIs with error handling
  const kpis = useMemo(() => {
    try {
      if (!suppliers || !Array.isArray(suppliers)) {
        return {
          total: 0,
          active: 0,
          inactive: 0,
          products: 0,
          activeRate: '0'
        };
      }

      const total = suppliers.length;
      const active = suppliers.filter(s => s.status === 'ACTIVE').length;
      const inactive = suppliers.filter(s => s.status === 'PAUSED').length;
      const products = suppliers.reduce((sum, s) => sum + (s.txnCount || 0), 0);

      return {
        total,
        active,
        inactive,
        products,
        activeRate: total > 0 ? ((active / total) * 100).toFixed(1) : '0'
      };
    } catch (error) {
      console.error('Error calculating KPIs:', error);
      return {
        total: 0,
        active: 0,
        inactive: 0,
        products: 0,
        activeRate: '0'
      };
    }
  }, [suppliers]);

  // Filter suppliers with error handling
  const filteredSuppliers = useMemo(() => {
    try {
      if (!suppliers || !Array.isArray(suppliers)) {
        return [];
      }

      return suppliers.filter(supplier => {
        if (!supplier) return false;
        
        const matchesSearch = !searchTerm || 
          supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          supplier.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (supplier.phone && supplier.phone.includes(searchTerm)) ||
          (supplier.email && supplier.email.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesStatus = filters.status === 'all' || supplier.status === filters.status;
        const matchesCategory = filters.category === 'all' || supplier.category === filters.category;

        return matchesSearch && matchesStatus && matchesCategory;
      });
    } catch (error) {
      console.error('Error filtering suppliers:', error);
      return [];
    }
  }, [suppliers, searchTerm, filters]);

  // Table columns
  const columns = [
    {
      key: 'code',
      label: t('suppliers.code'),
      width: '100px',
      render: (supplier: Supplier) => (
        <span className="font-mono text-sm font-medium">{supplier.code}</span>
      )
    },
    {
      key: 'name',
      label: t('suppliers.name'),
      width: '300px',
      render: (supplier: Supplier) => (
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-50 rounded-lg">
            <Building className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <div className="font-medium text-gray-900">{supplier.name}</div>
            {supplier.category && (
              <div className="text-xs text-gray-500">{supplier.category}</div>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'category',
      label: t('suppliers.productType'),
      width: '150px',
      render: (supplier: Supplier) => (
        <span className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full">
          {supplier.category || '—'}
        </span>
      )
    },
    {
      key: 'phone',
      label: t('suppliers.phone'),
      width: '120px',
      render: (supplier: Supplier) => supplier.phone || '—'
    },
    {
      key: 'email',
      label: t('suppliers.email'),
      width: '200px',
      render: (supplier: Supplier) => supplier.email || '—'
    },
    {
      key: 'taxId',
      label: t('suppliers.taxId'),
      width: '120px',
      render: (supplier: Supplier) => supplier.taxId || '—'
    },
    {
      key: 'status',
      label: t('suppliers.status'),
      width: '120px',
      render: (supplier: Supplier) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          supplier.status === 'ACTIVE' 
            ? 'bg-green-100 text-green-700' 
            : supplier.status === 'PAUSED'
            ? 'bg-yellow-100 text-yellow-700'
            : 'bg-red-100 text-red-700'
        }`}>
          {supplier.status === 'ACTIVE' ? 'Hoạt động' : 
           supplier.status === 'PAUSED' ? 'Tạm dừng' : 'Đã chặn'}
        </span>
      )
    },
    {
      key: 'actions',
      label: t('common.actions'),
      width: '120px',
      render: (supplier: Supplier) => (
        <div className="flex items-center space-x-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/admin/suppliers/${encodeURIComponent(supplier.code)}`);
            }}
            className="p-1 text-gray-400 hover:text-blue-600"
            title="Xem chi tiết"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setSelectedSupplier(supplier);
              setDrawerOpen(true);
            }}
            className="p-1 text-muted-foreground hover:text-green-600"
            title="Sửa"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={(e) => e.stopPropagation()}
            className="p-1 text-muted-foreground hover:text-red-600"
            title="Xóa"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Building className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-xl font-semibold" data-lang-key="suppliers_title">{t('suppliers.title')}</h1>
              <p className="text-sm text-muted-foreground" data-lang-key="suppliers_subtitle">{t('suppliers.subtitle')}</p>
            </div>
          </div>
          <button
            onClick={() => {
              setSelectedSupplier(null);
              setDrawerOpen(true);
            }}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-sm font-medium" data-lang-key="suppliers_add">{t('suppliers.add')}</span>
          </button>
        </div>
      </div>

      {/* KPI Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title={t('suppliers.total')}
          value={kpis.total}
          icon={<Building className="w-5 h-5 text-blue-600" />}
          color="blue"
        />
        <KPICard
          title={t('suppliers.active')}
          value={kpis.active}
          subtitle={`${kpis.activeRate}% ${t('suppliers.activeRate')}`}
          icon={<Users className="w-5 h-5 text-green-600" />}
          color="green"
        />
        <KPICard
          title={t('suppliers.inactive')}
          value={kpis.inactive}
          icon={<AlertCircle className="w-5 h-5 text-gray-600" />}
          color="gray"
        />
        <KPICard
          title={t('suppliers.products')}
          value={kpis.products.toLocaleString()}
          icon={<Package className="w-5 h-5 text-purple-600" />}
          color="purple"
        />
      </div>

      {/* Search and Filters */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('suppliers.searchPlaceholder')}
              data-lang-key="suppliers_search"
              className="w-full pl-10 pr-4 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">{t('suppliers.allStatus')}</option>
              <option value="ACTIVE">{t('suppliers.active')}</option>
              <option value="PAUSED">{t('suppliers.paused')}</option>
              <option value="BLACKLIST">{t('suppliers.blacklisted')}</option>
            </select>
            
            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">{t('suppliers.allTypes')}</option>
              <option value="Thực phẩm">Thực phẩm</option>
              <option value="Đồ uống">Đồ uống</option>
              <option value="Điện tử">Điện tử</option>
              <option value="Quần áo">Quần áo</option>
              <option value="Khác">Khác</option>
            </select>

            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <Download className="w-4 h-4" />
              <span className="text-sm font-medium" data-lang-key="suppliers_export_excel">{t('suppliers.exportExcel')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Virtual Table */}
      <div className="bg-card border border-border rounded-lg">
        <VirtualTable
          data={filteredSuppliers}
          columns={columns}
          loading={loading}
          searchable={false}
          filterable={false}
          onRowClick={(s: Supplier) => navigate(`/admin/suppliers/${encodeURIComponent(s.code)}`)}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showQuickJumper: true
          }}
        />
      </div>

      {/* Supplier Detail Drawer */}
      <SupplierDrawer
        supplier={selectedSupplier}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedSupplier(null);
        }}
        onSave={() => {
          setDrawerOpen(false);
          setSelectedSupplier(null);
        }}
      />
    </div>
  );
}
