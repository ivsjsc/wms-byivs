import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCarriers } from '../../lib/useCarriers';
import { Truck, Plus, Search, Filter, FileText, Phone, Mail, MapPin, MoreVertical, Edit, Trash2, Eye, AlertTriangle, Clock, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '../../lib/cn';
import { VirtualTable, type VTColumn } from '../../components/VirtualTable';
import CarrierDrawer from '../../components/partners/CarrierDrawer';

export default function Carriers() {
  const { currentOrgId } = useAuth();
  const { carriers, search } = useCarriers(currentOrgId);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCarrier, setSelectedCarrier] = useState<any>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');

  const filteredCarriers = carriers.filter(c => {
    const matchesSearch = !searchTerm || 
      c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.shortName || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    const matchesService = serviceFilter === 'all' || c.serviceTypes.includes(serviceFilter as any);
    
    return matchesSearch && matchesStatus && matchesService;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'bg-green-100 text-green-700 border-green-200';
      case 'PAUSED': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'TERMINATED': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'Đang hoạt động';
      case 'PAUSED': return 'Tạm dừng';
      case 'TERMINATED': return 'Đã chấm dứt';
      default: return status;
    }
  };

  const getOnTimeRateColor = (rate: number) => {
    if (rate >= 0.95) return 'text-green-600';
    if (rate >= 0.85) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getOnTimeRateIcon = (rate: number) => {
    if (rate >= 0.95) return <TrendingUp className="w-3 h-3" />;
    if (rate >= 0.85) return null;
    return <TrendingDown className="w-3 h-3" />;
  };

  const columns: VTColumn<any>[] = [
    {
      key: 'code',
      header: 'Mã',
      width: 100,
      render: (row: any) => <span className="font-medium">{row.code}</span>
    },
    {
      key: 'name',
      header: 'Tên Đơn Vị',
      width: 200,
      render: (row: any) => (
        <div>
          <div className="font-medium text-gray-900">{row.name}</div>
          {row.shortName && <div className="text-xs text-gray-500">{row.shortName}</div>}
        </div>
      )
    },
    {
      key: 'services',
      header: 'Dịch vụ',
      width: 200,
      render: (row: any) => (
        <div className="flex flex-wrap gap-1">
          {row.serviceTypes.map((type: string, idx: number) => (
            <span key={idx} className="px-2 py-0.5 text-xs bg-blue-50 text-blue-700 rounded-full">
              {type}
            </span>
          ))}
        </div>
      )
    },
    {
      key: 'stats',
      header: 'Đơn',
      width: 100,
      render: (row: any) => (
        <div>
          <span className="font-medium text-gray-900">
            {row.totalShipments ? row.totalShipments.toLocaleString() : '—'}
          </span>
        </div>
      )
    },
    {
      key: 'onTimeRate',
      header: 'Đúng hạn',
      width: 120,
      render: (row: any) => (
        <div className="flex items-center space-x-1">
          {row.onTimeRate !== undefined ? (
            <>
              {getOnTimeRateIcon(row.onTimeRate)}
              <span className={`font-medium ${getOnTimeRateColor(row.onTimeRate)}`}>
                {(row.onTimeRate * 100).toFixed(0)}%
              </span>
            </>
          ) : (
            <span className="text-gray-400">—</span>
          )}
        </div>
      )
    },
    {
      key: 'avgCost',
      header: 'Chi phí TB',
      width: 100,
      render: (row: any) => (
        <div>
          {row.avgCost ? (
            <span className="font-medium text-gray-900">
              ₫{row.avgCost.toLocaleString('vi-VN')}
            </span>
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
            onClick={() => { setSelectedCarrier(row); setDrawerOpen(true); }}
            className="p-1 text-gray-400 hover:text-gray-600"
            title="Xem chi tiết"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setSelectedCarrier(row); setDrawerOpen(true); }}
            className="p-1 text-gray-400 hover:text-gray-600"
            title="Sửa"
          >
            <Edit className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  const activeCount = carriers.filter(c => c.status === 'ACTIVE').length;
  const avgOnTimeRate = carriers.length > 0 
    ? carriers.reduce((sum, c) => sum + (c.onTimeRate || 0), 0) / carriers.length 
    : 0;
  const avgCost = carriers.length > 0 
    ? carriers.reduce((sum, c) => sum + (c.avgCost || 0), 0) / carriers.length 
    : 0;
  const lowPerformanceCount = carriers.filter(c => c.onTimeRate && c.onTimeRate < 0.85).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-orange-50 rounded-lg">
              <Truck className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Đơn vị vận chuyển</h3>
              <p className="text-sm text-gray-500">
                {carriers.length} carriers · {activeCount} đang hoạt động
              </p>
            </div>
          </div>
          <button
            onClick={() => { setSelectedCarrier(null); setDrawerOpen(true); }}
            className="flex items-center space-x-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-sm font-medium">Thêm Carrier</span>
          </button>
        </div>
      </div>

      {/* KPI Dashboard */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="grid grid-cols-4 gap-4">
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <Truck className="w-5 h-5 text-orange-600" />
              <div>
                <div className="text-2xl font-bold text-gray-900">{carriers.length}</div>
                <div className="text-sm text-gray-500">Carriers</div>
              </div>
            </div>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <Clock className="w-5 h-5 text-green-600" />
              <div>
                <div className="text-2xl font-bold text-gray-900">
                  {(avgOnTimeRate * 100).toFixed(0)}%
                </div>
                <div className="text-sm text-gray-500">On-time</div>
              </div>
            </div>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <TrendingUp className="w-5 h-5 text-blue-600" />
              <div>
                <div className="text-2xl font-bold text-gray-900">
                  ₫{avgCost.toLocaleString('vi-VN')}
                </div>
                <div className="text-sm text-gray-500">Avg Cost</div>
              </div>
            </div>
          </div>
          <div className={`p-4 rounded-lg ${lowPerformanceCount > 0 ? 'bg-red-50' : 'bg-gray-50'}`}>
            <div className="flex items-center space-x-3">
              <AlertTriangle className={`w-5 h-5 ${lowPerformanceCount > 0 ? 'text-red-600' : 'text-gray-400'}`} />
              <div>
                <div className={`text-2xl font-bold ${lowPerformanceCount > 0 ? 'text-red-600' : 'text-gray-900'}`}>
                  {lowPerformanceCount}
                </div>
                <div className="text-sm text-gray-500">Alerts</div>
              </div>
            </div>
          </div>
        </div>
        {lowPerformanceCount > 0 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center space-x-2 text-yellow-800">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-sm font-medium">
                {lowPerformanceCount} carrier có tỷ lệ đúng hạn dưới 85%
              </span>
            </div>
          </div>
        )}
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
              placeholder="Tìm tên/mã…"
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
          </div>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          >
            <option value="all">Tất cả dịch vụ</option>
            <option value="DOMESTIC">Nội địa</option>
            <option value="INTERNATIONAL">Quốc tế</option>
            <option value="EXPRESS">Express</option>
            <option value="STANDARD">Standard</option>
            <option value="COD">COD</option>
            <option value="COLD_CHAIN">Cold Chain</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="PAUSED">Tạm dừng</option>
            <option value="TERMINATED">Đã chấm dứt</option>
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
          rows={filteredCarriers}
          columns={columns}
          height="60vh"
        />
      </div>

      {/* Drawer */}
      {drawerOpen && (
        <CarrierDrawer
          carrier={selectedCarrier}
          open={drawerOpen}
          onClose={() => { setDrawerOpen(false); setSelectedCarrier(null); }}
          onSave={() => { setDrawerOpen(false); setSelectedCarrier(null); }}
        />
      )}
    </div>
  );
}
