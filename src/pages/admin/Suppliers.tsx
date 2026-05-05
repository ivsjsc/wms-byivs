import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSuppliers } from '../../lib/useSuppliers';
import { cn } from '../../lib/cn';
import { Building, Plus, Search, Filter, FileText, Star, Phone, Mail, MapPin, MoreVertical, Edit, Trash2, Eye } from 'lucide-react';
import { VirtualTable, type VTColumn } from '../../components/VirtualTable';
import SupplierDrawer from '../../components/partners/SupplierDrawer';

export default function Suppliers() {
  const { currentOrgId } = useAuth();
  const { suppliers, search } = useSuppliers(currentOrgId);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filteredSuppliers = suppliers.filter(s => {
    const matchesSearch = !searchTerm || 
      s.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.taxId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.phone || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'bg-green-100 text-green-700 border-green-200';
      case 'PAUSED': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'BLACKLIST': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'Đang hợp tác';
      case 'PAUSED': return 'Tạm dừng';
      case 'BLACKLIST': return 'Ngừng hợp tác';
      default: return status;
    }
  };

  const columns: VTColumn<any>[] = [
    {
      key: 'code',
      header: 'Mã NCC',
      width: 120,
      render: (row: any) => <span className="font-medium">{row.code}</span>
    },
    {
      key: 'name',
      header: 'Tên Nhà Cung Cấp',
      width: 250,
      render: (row: any) => (
        <div>
          <div className="font-medium text-gray-900">{row.name}</div>
          {row.legalName && <div className="text-xs text-gray-500">{row.legalName}</div>}
        </div>
      )
    },
    {
      key: 'contact',
      header: 'Liên hệ',
      width: 200,
      render: (row: any) => (
        <div className="space-y-1">
          {row.phone && (
            <div className="flex items-center text-xs text-gray-600">
              <Phone className="w-3 h-3 mr-1" />
              {row.phone}
            </div>
          )}
          {row.email && (
            <div className="flex items-center text-xs text-gray-600">
              <Mail className="w-3 h-3 mr-1" />
              {row.email}
            </div>
          )}
          {row.city && (
            <div className="flex items-center text-xs text-gray-600">
              <MapPin className="w-3 h-3 mr-1" />
              {row.city}
            </div>
          )}
        </div>
      )
    },
    {
      key: 'totalPurchase',
      header: 'Tổng nhập',
      width: 120,
      render: (row: any) => (
        <span className="font-medium text-gray-900">
          {row.totalPurchase ? `₫${(row.totalPurchase / 1000000).toFixed(1)}M` : '—'}
        </span>
      )
    },
    {
      key: 'rating',
      header: '★',
      width: 80,
      render: (row: any) => (
        <div className="flex items-center">
          {row.rating ? (
            <div className="flex items-center text-yellow-600">
              <Star className="w-4 h-4 fill-current" />
              <span className="ml-1 text-sm font-medium">{row.rating.toFixed(1)}</span>
            </div>
          ) : (
            <span className="text-gray-400">—</span>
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
            onClick={() => { setSelectedSupplier(row); setDrawerOpen(true); }}
            className="p-1 text-gray-400 hover:text-gray-600"
            title="Xem chi tiết"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setSelectedSupplier(row); setDrawerOpen(true); }}
            className="p-1 text-gray-400 hover:text-gray-600"
            title="Sửa"
          >
            <Edit className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  const activeCount = suppliers.filter(s => s.status === 'ACTIVE').length;
  const pausedCount = suppliers.filter(s => s.status === 'PAUSED').length;
  const blacklistedCount = suppliers.filter(s => s.status === 'BLACKLIST').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Building className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Nhà cung cấp</h3>
              <p className="text-sm text-gray-500">
                {suppliers.length} NCC · {activeCount} đang hợp tác · {pausedCount} tạm dừng · {blacklistedCount} ngừng
              </p>
            </div>
          </div>
          <button
            onClick={() => { setSelectedSupplier(null); setDrawerOpen(true); }}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-sm font-medium">Thêm NCC</span>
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
              placeholder="Tìm tên/mã/MST/SĐT…"
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hợp tác</option>
            <option value="PAUSED">Tạm dừng</option>
            <option value="BLACKLIST">Ngừng hợp tác</option>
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
          rows={filteredSuppliers}
          columns={columns}
          height="60vh"
        />
      </div>

      {/* Drawer */}
      {drawerOpen && (
        <SupplierDrawer
          supplier={selectedSupplier}
          open={drawerOpen}
          onClose={() => { setDrawerOpen(false); setSelectedSupplier(null); }}
          onSave={() => { setDrawerOpen(false); setSelectedSupplier(null); }}
        />
      )}
    </div>
  );
}
