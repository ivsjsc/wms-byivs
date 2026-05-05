import React, { useState, useMemo } from 'react';
import { User, Plus, Search, Filter, Download, TrendingUp, Users, DollarSign, Crown, Building, Star, Shield } from 'lucide-react';
import { useCustomers, type Customer } from '../../lib/useCustomers';
import VirtualTable from '../common/VirtualTable';
import KPICard from '../common/KPICard';
import CustomerDrawer from './CustomerDrawer';
import { useAuth } from '../../contexts/AuthContext';

export default function CustomersPage() {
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
      label: 'Mã KH',
      width: '100px',
      render: (customer: Customer) => (
        <span className="font-mono text-sm font-medium">{customer.code}</span>
      )
    },
    {
      key: 'name',
      label: 'Tên Khách Hàng',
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
      label: 'Loại',
      width: '120px',
      render: (customer: Customer) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          customer.type === 'BUSINESS' 
            ? 'bg-blue-100 text-blue-700' 
            : 'bg-green-100 text-green-700'
        }`}>
          {customer.type === 'BUSINESS' ? 'Doanh nghiệp' : 'Cá nhân'}
        </span>
      )
    },
    {
      key: 'phone',
      label: 'SĐT',
      width: '120px',
      render: (customer: Customer) => customer.phone || '—'
    },
    {
      key: 'email',
      label: 'Email',
      width: '200px',
      render: (customer: Customer) => customer.email || '—'
    },
    {
      key: 'status',
      label: 'Trạng thái',
      width: '120px',
      render: (customer: Customer) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          customer.status === 'ACTIVE' 
            ? 'bg-green-100 text-green-700' 
            : customer.status === 'INACTIVE'
            ? 'bg-gray-100 text-gray-700'
            : 'bg-red-100 text-red-700'
        }`}>
          {customer.status === 'ACTIVE' ? 'Hoạt động' : 
           customer.status === 'INACTIVE' ? 'Ngừng HD' : 'Đã chặn'}
        </span>
      )
    },
    {
      key: 'outstandingDebt',
      label: 'Công nợ',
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
      label: 'Thao tác',
      width: '120px',
      render: (customer: Customer) => (
        <div className="flex items-center space-x-1">
          <button
            onClick={() => {
              setSelectedCustomer(customer);
              setDrawerOpen(true);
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
            onClick={() => {
              setSelectedCustomer(customer);
              setDrawerOpen(true);
            }}
            className="p-1 text-gray-400 hover:text-green-600"
            title="Sửa"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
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
            <div className="p-2 bg-green-50 rounded-lg">
              <User className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">Khách Hàng</h1>
              <p className="text-sm text-muted-foreground">Quản lý danh sách khách hàng</p>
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
            <span className="text-sm font-medium">Thêm KH</span>
          </button>
        </div>
      </div>

      {/* KPI Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Tổng KH"
          value={kpis.total}
          icon={<Users className="w-5 h-5 text-green-600" />}
          color="green"
        />
        <KPICard
          title="Cá nhân"
          value={kpis.individuals}
          icon={<User className="w-5 h-5 text-blue-600" />}
          color="blue"
        />
        <KPICard
          title="Doanh nghiệp"
          value={kpis.businesses}
          subtitle={`${kpis.businessRate}% tỷ lệ`}
          icon={<Building className="w-5 h-5 text-purple-600" />}
          color="purple"
        />
        <KPICard
          title="Công nợ"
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
              placeholder="Tìm kiếm theo tên, mã KH, SĐT, email..."
              className="w-full pl-10 pr-4 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="INACTIVE">Ngừng hoạt động</option>
              <option value="BLOCKED">Đã chặn</option>
            </select>
            
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">Tất cả loại</option>
              <option value="INDIVIDUAL">Cá nhân</option>
              <option value="BUSINESS">Doanh nghiệp</option>
            </select>

            <select
              value={filters.tier}
              onChange={(e) => setFilters({ ...filters, tier: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">Tất cả hạng</option>
              <option value="NEW">Mới</option>
              <option value="REGULAR">Thường</option>
              <option value="VIP">VIP</option>
              <option value="WHOLESALE">Sỉ</option>
            </select>

            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <Download className="w-4 h-4" />
              <span className="text-sm font-medium">Xuất Excel</span>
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
