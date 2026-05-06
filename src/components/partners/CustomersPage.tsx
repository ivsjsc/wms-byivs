import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Plus, Search, Filter, Download, TrendingUp, Users, DollarSign, Crown, Building, Star, Shield } from 'lucide-react';
import { useCustomers, type Customer } from '../../lib/useCustomers';
import VirtualTable from '../common/VirtualTable';
import KPICard from '../common/KPICard';
import CustomerDrawer from './CustomerDrawer';
import { useLang } from '../../contexts/LangContext';
import { useAuth } from '../../contexts/AuthContext';

export default function CustomersPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const { currentOrgId, user } = useAuth();
  const { customers, createCustomer, updateCustomer } = useCustomers(currentOrgId);
  const loading = false;
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filters, setFilters] = useState({
    status: 'all',
    type: 'all',
    tier: 'all'
  });

  // Calculate KPIs
  const kpis = useMemo(() => {
    const total = customers.length;
    const active = customers.filter(c => c.status === 'ACTIVE').length;
    const individuals = customers.filter(c => c.type === 'INDIVIDUAL').length;
    const businesses = customers.filter(c => c.type === 'BUSINESS').length;
    const totalDebt = customers.reduce((sum, c) => sum + (c.outstandingDebt || 0), 0);

    return {
      total,
      active,
      individuals,
      businesses,
      totalDebt,
      businessRate: total > 0 ? ((businesses / total) * 100).toFixed(1) : '0'
    };
  }, [customers]);

  // Filter customers
  const filteredCustomers = useMemo(() => {
    return customers.filter(customer => {
      const matchesSearch = !searchTerm || 
        customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        customer.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        customer.phone.includes(searchTerm) ||
        (customer.email && customer.email.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus = filters.status === 'all' || customer.status === filters.status;
      const matchesType = filters.type === 'all' || customer.type === filters.type;
      const matchesTier = filters.tier === 'all' || customer.tier === filters.tier;

      return matchesSearch && matchesStatus && matchesType && matchesTier;
    });
  }, [customers, searchTerm, filters]);

  // Table columns
  const columns = [
    {
      key: 'code',
      label: t('customers.code'),
      width: '100px',
      render: (customer: Customer) => (
        <span className="font-mono text-sm font-medium">{customer.code}</span>
      )
    },
    {
      key: 'name',
      label: t('customers.name'),
      width: '300px',
      render: (customer: Customer) => (
        <div className="flex items-center space-x-3">
          <div className={`p-2 rounded-lg ${customer.type === 'BUSINESS' ? 'bg-blue-50' : 'bg-green-50'}`}>
            {customer.type === 'BUSINESS' ? (
              <Building className="w-4 h-4 text-blue-600" />
            ) : (
              <User className="w-4 h-4 text-green-600" />
            )}
          </div>
          <div>
            <div className="font-medium text-gray-900">{customer.name}</div>
            <div className="flex items-center space-x-2 mt-1">
              {customer.tier === 'VIP' && <Crown className="w-3 h-3 text-yellow-500" />}
              {customer.tier === 'WHOLESALE' && <Building className="w-3 h-3 text-blue-500" />}
              {customer.tier === 'REGULAR' && <Star className="w-3 h-3 text-gray-500" />}
              {customer.tier === 'NEW' && <Shield className="w-3 h-3 text-green-500" />}
              <span className="text-xs text-gray-500">{customer.tier}</span>
            </div>
          </div>
        </div>
      )
    },
    {
      key: 'type',
      label: t('customers.type'),
      width: '120px',
      render: (customer: Customer) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          customer.type === 'BUSINESS' 
            ? 'bg-blue-100 text-blue-700' 
            : 'bg-green-100 text-green-700'
        }`}>
          {customer.type === 'BUSINESS' ? t('customers.business') : t('customers.individual')}
        </span>
      )
    },
    {
      key: 'phone',
      label: t('customers.phone'),
      width: '120px',
      render: (customer: Customer) => customer.phone || '—'
    },
    {
      key: 'email',
      label: t('customers.email'),
      width: '200px',
      render: (customer: Customer) => customer.email || '—'
    },
    {
      key: 'status',
      label: t('customers.status'),
      width: '120px',
      render: (customer: Customer) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          customer.status === 'ACTIVE' 
            ? 'bg-green-100 text-green-700' 
            : customer.status === 'INACTIVE'
            ? 'bg-gray-100 text-gray-700'
            : 'bg-red-100 text-red-700'
        }`}>
          {customer.status === 'ACTIVE' ? t('customers.active') : 
           customer.status === 'INACTIVE' ? t('customers.inactive') : t('customers.blocked')}
        </span>
      )
    },
    {
      key: 'outstandingDebt',
      label: t('customers.outstandingDebt'),
      width: '120px',
      render: (customer: Customer) => (
        <span className={`font-medium ${
          (customer.outstandingDebt || 0) > 0 ? 'text-red-600' : 'text-gray-900'
        }`}>
          ₫{((customer.outstandingDebt || 0) / 1000000).toFixed(1)}M
        </span>
      )
    },
    {
      key: 'actions',
      label: t('common.actions'),
      width: '120px',
      render: (customer: Customer) => (
        <div className="flex items-center space-x-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/admin/customers/${encodeURIComponent(customer.code)}`);
            }}
            className="p-1 text-gray-400 hover:text-blue-600"
            title={t('customers.viewDetails')}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setSelectedCustomer(customer);
              setDrawerOpen(true);
            }}
            className="p-1 text-gray-400 hover:text-green-600"
            title={t('customers.edit')}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={(e) => e.stopPropagation()}
            className="p-1 text-muted-foreground hover:text-red-600"
            title={t('customers.delete')}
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
            <div className="p-2 bg-green-50 rounded-lg">
              <User className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h1 className="text-xl font-semibold" data-lang-key="customers_title">{t('customers.title')}</h1>
              <p className="text-sm text-muted-foreground" data-lang-key="customers_subtitle">{t('customers.subtitle')}</p>
            </div>
          </div>
          <button
            onClick={() => {
              setSelectedCustomer(null);
              setDrawerOpen(true);
            }}
            className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-sm font-medium" data-lang-key="customers_add">{t('customers.add')}</span>
          </button>
        </div>
      </div>

      {/* KPI Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title={t('customers.total')}
          value={kpis.total}
          icon={<Users className="w-5 h-5 text-green-600" />}
          color="green"
        />
        <KPICard
          title={t('customers.individuals')}
          value={kpis.individuals}
          icon={<User className="w-5 h-5 text-blue-600" />}
          color="blue"
        />
        <KPICard
          title={t('customers.businesses')}
          value={kpis.businesses}
          subtitle={`${kpis.businessRate}% ${t('customers.rate')}`}
          icon={<Building className="w-5 h-5 text-purple-600" />}
          color="purple"
        />
        <KPICard
          title={t('customers.debt')}
          value={`₫${(kpis.totalDebt / 1000000).toFixed(1)}M`}
          icon={<DollarSign className="w-5 h-5 text-red-600" />}
          color="red"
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
              placeholder={t('customers.searchPlaceholder')}
              data-lang-key="customers_search"
              className="w-full pl-10 pr-4 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">{t('customers.allStatus')}</option>
              <option value="ACTIVE">{t('customers.active')}</option>
              <option value="INACTIVE">{t('customers.inactive')}</option>
              <option value="BLOCKED">{t('customers.blocked')}</option>
            </select>
            
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">{t('customers.allTypes')}</option>
              <option value="INDIVIDUAL">{t('customers.individual')}</option>
              <option value="BUSINESS">{t('customers.business')}</option>
            </select>

            <select
              value={filters.tier}
              onChange={(e) => setFilters({ ...filters, tier: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">{t('customers.allTiers')}</option>
              <option value="NEW">{t('customers.new')}</option>
              <option value="REGULAR">{t('customers.regular')}</option>
              <option value="VIP">{t('customers.vip')}</option>
              <option value="WHOLESALE">{t('customers.wholesale')}</option>
            </select>

            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <Download className="w-4 h-4" />
              <span className="text-sm font-medium" data-lang-key="customers_export_excel">{t('customers.exportExcel')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Virtual Table */}
      <div className="bg-card border border-border rounded-lg">
        <VirtualTable
          data={filteredCustomers}
          columns={columns}
          loading={loading}
          searchable={false}
          filterable={false}
          onRowClick={(c: Customer) => navigate(`/admin/customers/${encodeURIComponent(c.code)}`)}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showQuickJumper: true
          }}
        />
      </div>

      {/* Customer Detail Drawer */}
      <CustomerDrawer
        customer={selectedCustomer}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedCustomer(null);
        }}
        onSave={() => {
          setDrawerOpen(false);
          setSelectedCustomer(null);
        }}
      />
    </div>
  );
}