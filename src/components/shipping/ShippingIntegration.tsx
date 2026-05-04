import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  Truck, 
  Package, 
  MapPin, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  Settings, 
  RefreshCw,
  ExternalLink,
  Zap,
  BarChart3,
  FileText,
  Download,
  Eye,
  Edit,
  Plus,
  Search,
  Filter,
  Calendar,
  DollarSign,
  Phone,
  Mail,
  User,
  Navigation
} from 'lucide-react';

interface ShippingProvider {
  id: string;
  name: string;
  logo: string;
  status: 'connected' | 'disconnected' | 'error';
  apiKey: string;
  autoCreate: boolean;
  autoUpdate: boolean;
  supportedServices: string[];
  lastSync: string;
}

interface ShippingOrder {
  id: string;
  trackingNumber: string;
  provider: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  weight: number;
  dimensions: {
    length: number;
    width: number;
    height: number;
  };
  service: string;
  fee: number;
  status: 'pending' | 'confirmed' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled';
  estimatedDelivery: string;
  actualDelivery?: string;
  autoCreated: boolean;
  createdAt: string;
}

interface ShippingReport {
  id: string;
  period: string;
  provider: string;
  totalOrders: number;
  totalRevenue: number;
  totalFees: number;
  averageDeliveryTime: number;
  successRate: number;
}

export default function ShippingIntegration() {
  const [providers] = useState<ShippingProvider[]>([
    {
      id: '1',
      name: 'Giao Hàng Nhanh (GHN)',
      logo: 'GHN',
      status: 'connected',
      apiKey: 'ghn_************',
      autoCreate: true,
      autoUpdate: true,
      supportedServices: ['Nhanh', 'Hỏa tốc', 'Tiết kiệm'],
      lastSync: '2024-01-18 15:30'
    },
    {
      id: '2',
      name: 'Giao Hàng Tiết Kiệm (GHTK)',
      logo: 'GHTK',
      status: 'connected',
      apiKey: 'ghtk_************',
      autoCreate: true,
      autoUpdate: true,
      supportedServices: ['Nhanh', 'Tiết kiệm'],
      lastSync: '2024-01-18 15:25'
    },
    {
      id: '3',
      name: 'Viettel Post',
      logo: 'VTP',
      status: 'disconnected',
      apiKey: '',
      autoCreate: false,
      autoUpdate: false,
      supportedServices: ['Chuyển phát nhanh', 'Chuyển phát thường'],
      lastSync: '-'
    }
  ]);

  const [orders] = useState<ShippingOrder[]>([
    {
      id: '1',
      trackingNumber: 'GHN123456789',
      provider: 'GHN',
      customerName: 'Nguyễn Văn A',
      customerPhone: '0901234567',
      customerAddress: '123 Nguyễn Huệ, Q.1, TP.HCM',
      weight: 1.5,
      dimensions: { length: 20, width: 15, height: 10 },
      service: 'Nhanh',
      fee: 25000,
      status: 'in_transit',
      estimatedDelivery: '2024-01-20',
      autoCreated: true,
      createdAt: '2024-01-18 10:00'
    },
    {
      id: '2',
      trackingNumber: 'GHTK987654321',
      provider: 'GHTK',
      customerName: 'Trần Thị B',
      customerPhone: '0912345678',
      customerAddress: '456 Lê Lợi, Q.5, TP.HCM',
      weight: 0.8,
      dimensions: { length: 15, width: 10, height: 8 },
      service: 'Tiết kiệm',
      fee: 18000,
      status: 'delivered',
      estimatedDelivery: '2024-01-19',
      actualDelivery: '2024-01-19',
      autoCreated: true,
      createdAt: '2024-01-17 14:30'
    }
  ]);

  const [reports] = useState<ShippingReport[]>([
    {
      id: '1',
      period: 'Tháng 1/2024',
      provider: 'Tất cả',
      totalOrders: 156,
      totalRevenue: 3120000,
      totalFees: 2808000,
      averageDeliveryTime: 2.5,
      successRate: 98.5
    },
    {
      id: '2',
      period: 'Tháng 1/2024',
      provider: 'GHN',
      totalOrders: 89,
      totalRevenue: 1780000,
      totalFees: 1560000,
      averageDeliveryTime: 2.2,
      successRate: 99.2
    }
  ]);

  const [activeTab, setActiveTab] = useState<'providers' | 'orders' | 'reports'>('providers');
  const [searchTerm, setSearchTerm] = useState('');

  const getStatusColor = (status: ShippingProvider['status'] | ShippingOrder['status']) => {
    switch (status) {
      case 'connected':
      case 'delivered':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'disconnected':
      case 'cancelled':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'error':
      case 'pending':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      case 'confirmed':
      case 'picked_up':
      case 'in_transit':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: ShippingProvider['status'] | ShippingOrder['status']) => {
    switch (status) {
      case 'connected':
        return 'Đã kết nối';
      case 'disconnected':
        return 'Chưa kết nối';
      case 'error':
        return 'Lỗi';
      case 'pending':
        return 'Chờ xử lý';
      case 'confirmed':
        return 'Đã xác nhận';
      case 'picked_up':
        return 'Đã lấy hàng';
      case 'in_transit':
        return 'Đang vận chuyển';
      case 'delivered':
        return 'Đã giao';
      case 'cancelled':
        return 'Đã hủy';
      default:
        return 'Không xác định';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Truck className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Tích hợp Vận chuyển</h3>
              <p className="text-sm text-gray-500">Tự động tạo vận đơn qua API GHN, GHTK, Viettel Post</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" />
              <span className="text-sm font-medium">Đồng bộ</span>
            </button>
            <button className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              <Plus className="w-4 h-4" />
              <span className="text-sm font-medium">Thêm nhà cung cấp</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {[
              { id: 'providers', name: 'Nhà cung cấp', icon: Truck },
              { id: 'orders', name: 'Đơn hàng vận chuyển', icon: Package },
              { id: 'reports', name: 'Báo cáo', icon: BarChart3 }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "flex items-center space-x-2 py-4 border-b-2 transition-colors",
                    activeTab === tab.id
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{tab.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Search and Filter */}
        {activeTab === 'orders' && (
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center space-x-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm kiếm theo mã vận đơn, khách hàng..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                <Filter className="w-4 h-4" />
                <span className="text-sm font-medium">Lọc</span>
              </button>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="p-6">
          {activeTab === 'providers' && (
            <div className="space-y-4">
              {providers.map((provider) => (
                <div key={provider.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className={cn(
                      "w-12 h-12 rounded-lg flex items-center justify-center font-bold text-white",
                      provider.status === 'connected' ? 'bg-green-500' : 
                      provider.status === 'error' ? 'bg-red-500' : 'bg-gray-400'
                    )}>
                      {provider.logo}
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">{provider.name}</h4>
                      <div className="flex items-center space-x-4 mt-1">
                        <span className={cn(
                          "px-2 py-0.5 text-xs font-medium rounded-full border",
                          getStatusColor(provider.status)
                        )}>
                          {getStatusText(provider.status)}
                        </span>
                        <span className="text-xs text-gray-500">
                          Đồng bộ cuối: {provider.lastSync}
                        </span>
                        {provider.autoCreate && (
                          <span className="text-xs text-blue-600 flex items-center space-x-1">
                            <Zap className="w-3 h-3" />
                            <span>Tự động tạo</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <div className="text-sm text-gray-600">Dịch vụ hỗ trợ</div>
                      <div className="text-xs text-gray-500">
                        {provider.supportedServices.join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center space-x-1">
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Settings className="w-4 h-4" />
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              {orders.filter(order => 
                order.trackingNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                order.customerName.toLowerCase().includes(searchTerm.toLowerCase())
              ).map((order) => (
                <div key={order.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <Package className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-3">
                        <h4 className="font-medium text-gray-900">{order.trackingNumber}</h4>
                        <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded-full">
                          {order.provider}
                        </span>
                        {order.autoCreated && (
                          <span className="text-xs text-blue-600 flex items-center space-x-1">
                            <Zap className="w-3 h-3" />
                            <span>Tự động</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-4 mt-1">
                        <span className="text-xs text-gray-500 flex items-center space-x-1">
                          <User className="w-3 h-3" />
                          <span>{order.customerName}</span>
                        </span>
                        <span className="text-xs text-gray-500 flex items-center space-x-1">
                          <Phone className="w-3 h-3" />
                          <span>{order.customerPhone}</span>
                        </span>
                        <span className="text-xs text-gray-500 flex items-center space-x-1">
                          <MapPin className="w-3 h-3" />
                          <span>{order.customerAddress}</span>
                        </span>
                      </div>
                      <div className="flex items-center space-x-4 mt-2">
                        <span className="text-xs text-gray-500">
                          {order.weight}kg | {order.dimensions.length}x{order.dimensions.width}x{order.dimensions.height}cm
                        </span>
                        <span className="text-xs text-gray-500">
                          Dịch vụ: {order.service}
                        </span>
                        <span className="text-xs font-medium text-gray-900">
                          Phí: {order.fee.toLocaleString('vi-VN')}đ
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <span className={cn(
                        "px-2 py-1 text-xs font-medium rounded-full border",
                        getStatusColor(order.status)
                      )}>
                        {getStatusText(order.status)}
                      </span>
                      <div className="text-xs text-gray-500 mt-1">
                        Dự kiến: {order.estimatedDelivery}
                        {order.actualDelivery && (
                          <span> | Thực tế: {order.actualDelivery}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-1">
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Navigation className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-4">
              {reports.map((report) => (
                <div key={report.id} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="font-medium text-gray-900">Báo cáo {report.period}</h4>
                      <p className="text-sm text-gray-500">Nhà cung cấp: {report.provider}</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Download className="w-4 h-4" />
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Tổng đơn hàng</div>
                      <div className="text-lg font-medium text-gray-900">{report.totalOrders}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Doanh thu</div>
                      <div className="text-lg font-medium text-green-600">
                        {report.totalRevenue.toLocaleString('vi-VN')}đ
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Phí vận chuyển</div>
                      <div className="text-lg font-medium text-red-600">
                        {report.totalFees.toLocaleString('vi-VN')}đ
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Tỷ lệ thành công</div>
                      <div className="text-lg font-medium text-blue-600">{report.successRate}%</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="bg-white p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Thời gian giao trung bình</div>
                      <div className="text-sm font-medium text-gray-900">{report.averageDeliveryTime} ngày</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Lợi nhuận vận chuyển</div>
                      <div className="text-sm font-medium text-green-600">
                        {(report.totalRevenue - report.totalFees).toLocaleString('vi-VN')}đ
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Automation Settings */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Cài đặt Tự động hóa</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Tự động tạo vận đơn</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Tạo tự động khi xác nhận đơn</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động tạo vận đơn khi đơn hàng được xác nhận</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Chọn nhà cung cấp tối ưu</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động chọn nhà cung cấp tốt nhất dựa trên giá và thời gian</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">In phiếu tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động in phiếu gửi hàng sau khi tạo vận đơn</p>
                </div>
              </label>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Cập nhật trạng thái</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Đồng bộ trạng thái tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Cập nhật trạng thái giao hàng tự động từ API</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Thông báo khách hàng</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động gửi thông báo khi trạng thái thay đổi</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Cập nhật báo cáo</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động đồng bộ phí vận chuyển vào báo cáo tài chính</p>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
