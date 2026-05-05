import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCustomers } from '../../lib/useCustomers';
import { User, Plus, Search, Filter, FileText, Phone, Mail, MapPin, MoreVertical, Edit, Trash2, Eye, Building, Crown, Star, Shield } from 'lucide-react';
import { cn } from '../../lib/cn';
import { VirtualTable, type VTColumn } from '../../components/VirtualTable';
import CustomerDrawer from '../../components/partners/CustomerDrawer';

export default function Customers() {
  const { currentOrgId } = useAuth();
  const { customers, search } = useCustomers(currentOrgId);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = !searchTerm || 
      c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    const matchesTier = tierFilter === 'all' || c.tier === tierFilter;
    const matchesType = typeFilter === 'all' || c.type === typeFilter;
    
    return matchesSearch && matchesStatus && matchesTier && matchesType;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'bg-green-100 text-green-700 border-green-200';
      case 'INACTIVE': return 'bg-gray-100 text-gray-700 border-gray-200';
      case 'BLOCKED': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'Đang hoạt động';
      case 'INACTIVE': return 'Ngừng hoạt động';
      case 'BLOCKED': return 'Đã chặn';
      default: return status;
    }
  };

  const getTierIcon = (tier: string) => {
    switch (tier) {
      case 'VIP': return <Crown className="w-3 h-3 text-yellow-500" />;
      case 'WHOLESALE': return <Building className="w-3 h-3 text-blue-500" />;
      case 'REGULAR': return <Star className="w-3 h-3 text-gray-500" />;
      case 'NEW': return <Shield className="w-3 h-3 text-green-500" />;
      default: return null;
    }
  };

  const getTypeIcon = (type: string) => {
    return type === 'BUSINESS' ? <Building className="w-3 h-3" /> : <User className="w-3 h-3" />;
  };

  const columns: VTColumn<any>[] = [
    {
      key: 'code',
      header: 'Mã KH',
      width: 100,
      render: (row: any) => <span className="font-medium">{row.code}</span>
    },
    {
      key: 'name',
      header: 'Tên Khách Hàng',
      width: 200,
      render: (row: any) => (
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-medium text-gray-900">{row.name}</span>
            {getTierIcon(row.tier)}
          </div>
          <div className="flex items-center space-x-1 mt-1">
            {getTypeIcon(row.type)}
            <span className="text-xs text-gray-500">
              {row.type === 'BUSINESS' ? 'Doanh nghiệp' : 'Cá nhân'}
            </span>
          </div>
        </div>
      )
    },
    {
      key: 'contact',
      header: 'Liên hệ',
      width: 180,
      render: (row: any) => (
        <div className="space-y-1">
          <div className="flex items-center text-xs text-gray-600">
            <Phone className="w-3 h-3 mr-1" />
            {row.phone}
          </div>
          {row.email && (
            <div className="flex items-center text-xs text-gray-600">
              <Mail className="w-3 h-3 mr-1" />
              {row.email}
            </div>
          )}
        </div>
      )
    },
    {
      key: 'stats',
      header: 'Thống kê',
      width: 150,
      render: (row: any) => (
        <div className="space-y-1">
          <div className="text-xs text-gray-600">
            {row.orderCount || 0} đơn
          </div>
          <div className="text-xs font-medium text-gray-900">
            {row.totalSpent ? `₫${(row.totalSpent / 1000000).toFixed(1)}M` : '—'}
          </div>
        </div>
      )
    },
    {
      key: 'debt',
      header: 'Công nợ',
      width: 120,
      render: (row: any) => (
        <div>
          {row.outstandingDebt && row.outstandingDebt > 0 ? (
            <span className="text-sm font-medium text-red-600">
              ₫{(row.outstandingDebt / 1000000).toFixed(1)}M
            </span>
          ) : (
            <span className="text-sm text-gray-400">—</span>
          )}
        </div>
      )
    },
    {
      key: 'status',
      header: 'TT',
      width: 100,
      render: (row: any) => (
        <span className={cn('px-2 py-1 text-xs font-medium rounded-full border', getStatusColor(row.status))}>
          {getStatusText(row.status)}
        </span>
      )
    },
    {
      key: 'actions',
      header: '',
      width: 80,
      render: (row: any) => (
        <div className="flex items-center space-x-1">
          <button
            onClick={() => { setSelectedCustomer(row); setDrawerOpen(true); }}
            className="p-1 text-gray-400 hover:text-gray-600"
            title="Xem chi tiết"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setSelectedCustomer(row); setDrawerOpen(true); }}
            className="p-1 text-gray-400 hover:text-gray-600"
            title="Sửa"
          >
            <Edit className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  const activeCount = customers.filter(c => c.status === 'ACTIVE').length;
  const vipCount = customers.filter(c => c.tier === 'VIP').length;
  const debtCount = customers.filter(c => c.outstandingDebt && c.outstandingDebt > 0).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-green-50 rounded-lg">
              <User className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Khách hàng</h3>
              <p className="text-sm text-gray-500">
                {customers.length} KH · {activeCount} đang hoạt động · {vipCount} VIP · {debtCount} có công nợ
              </p>
            </div>
          </div>
          <button
            onClick={() => { setSelectedCustomer(null); setDrawerOpen(true); }}
            className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-sm font-medium">Thêm KH</span>
          </button>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex items-center space-x-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm tên/SĐT/email…"
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
          >
            <option value="all">Tất cả loại</option>
            <option value="INDIVIDUAL">Cá nhân</option>
            <option value="BUSINESS">Doanh nghiệp</option>
          </select>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
          >
            <option value="all">Tất cả hạng</option>
            <option value="VIP">VIP</option>
            <option value="WHOLESALE">Sỉ</option>
            <option value="REGULAR">Thường</option>
            <option value="NEW">Mới</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="INACTIVE">Ngừng hoạt động</option>
            <option value="BLOCKED">Đã chặn</option>
          </select>
          <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
            <Filter className="w-4 h-4" />
            <span className="text-sm font-medium">Lọc</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <VirtualTable
          rows={filteredCustomers}
          columns={columns}
          height="60vh"
        />
      </div>

      {/* Drawer */}
      {drawerOpen && (
        <CustomerDrawer
          customer={selectedCustomer}
          open={drawerOpen}
          onClose={() => { setDrawerOpen(false); setSelectedCustomer(null); }}
          onSave={() => { setDrawerOpen(false); setSelectedCustomer(null); }}
        />
      )}
    </div>
  );
}
