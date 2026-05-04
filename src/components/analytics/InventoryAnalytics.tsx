import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Package, 
  Clock, 
  DollarSign, 
  Activity,
  Calendar,
  Download,
  Filter,
  Search,
  RefreshCw,
  Eye,
  Settings,
  Zap,
  ArrowUp,
  ArrowDown,
  Target,
  BarChart,
  PieChart,
  LineChart,
  FileText,
  Mail
} from 'lucide-react';

interface InventoryTurnoverKPI {
  id: string;
  sku: string;
  productName: string;
  category: string;
  currentStock: number;
  avgMonthlySales: number;
  turnoverRate: number;
  daysOnHand: number;
  status: 'fast' | 'normal' | 'slow' | 'critical';
  value: number;
  cost: number;
  lastSold: string;
  warehouse: string;
  location: string;
}

interface TurnoverAlert {
  id: string;
  type: 'slow_moving' | 'fast_moving' | 'out_of_stock' | 'overstock';
  sku: string;
  productName: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recommendation: string;
  autoDetected: boolean;
  createdAt: string;
}

interface TurnoverReport {
  id: string;
  period: string;
  generatedAt: string;
  status: 'completed' | 'in_progress' | 'scheduled';
  summary: {
    totalSKUs: number;
    avgTurnoverRate: number;
    fastMoving: number;
    slowMoving: number;
    critical: number;
    totalValue: number;
    opportunityCost: number;
  };
  breakdown: Array<{
    category: string;
    skuCount: number;
    avgTurnover: number;
    totalValue: number;
  }>;
}

export default function InventoryAnalytics() {
  const [kpis] = useState<InventoryTurnoverKPI[]>([
    {
      id: '1',
      sku: 'SKU001',
      productName: 'Sản phẩm A',
      category: 'Thực phẩm',
      currentStock: 150,
      avgMonthlySales: 300,
      turnoverRate: 2.4,
      daysOnHand: 15,
      status: 'fast',
      value: 15000000,
      cost: 10000000,
      lastSold: '2024-01-18',
      warehouse: 'Kho chính',
      location: 'A-01-01-01'
    },
    {
      id: '2',
      sku: 'SKU002',
      productName: 'Sản phẩm B',
      category: 'Điện tử',
      currentStock: 200,
      avgMonthlySales: 50,
      turnoverRate: 0.3,
      daysOnHand: 120,
      status: 'slow',
      value: 80000000,
      cost: 60000000,
      lastSold: '2023-12-15',
      warehouse: 'Kho chính',
      location: 'B-02-03-01'
    },
    {
      id: '3',
      sku: 'SKU003',
      productName: 'Sản phẩm C',
      category: 'Thời trang',
      currentStock: 5,
      avgMonthlySales: 100,
      turnoverRate: 6.0,
      daysOnHand: 6,
      status: 'critical',
      value: 500000,
      cost: 300000,
      lastSold: '2024-01-17',
      warehouse: 'Kho phụ',
      location: 'C-01-01-01'
    }
  ]);

  const [alerts] = useState<TurnoverAlert[]>([
    {
      id: '1',
      type: 'slow_moving',
      sku: 'SKU002',
      productName: 'Sản phẩm B',
      message: 'Sản phẩm bán chậm, vòng quay 0.3/tháng',
      severity: 'high',
      recommendation: 'Giảm giá hoặc chạy khuyến mãi để tăng doanh số',
      autoDetected: true,
      createdAt: '2024-01-18 10:00'
    },
    {
      id: '2',
      type: 'out_of_stock',
      sku: 'SKU003',
      productName: 'Sản phẩm C',
      message: 'Sắp hết hàng, chỉ còn 5 units',
      severity: 'critical',
      recommendation: 'Nhập hàng ngay để tránh mất doanh thu',
      autoDetected: true,
      createdAt: '2024-01-18 09:30'
    }
  ]);

  const [reports] = useState<TurnoverReport[]>([
    {
      id: '1',
      period: 'Tháng 1/2024',
      generatedAt: '2024-01-18 16:00',
      status: 'completed',
      summary: {
        totalSKUs: 1250,
        avgTurnoverRate: 2.8,
        fastMoving: 450,
        slowMoving: 180,
        critical: 25,
        totalValue: 2500000000,
        opportunityCost: 45000000
      },
      breakdown: [
        { category: 'Thực phẩm', skuCount: 400, avgTurnover: 4.2, totalValue: 800000000 },
        { category: 'Điện tử', skuCount: 300, avgTurnover: 1.8, totalValue: 1200000000 },
        { category: 'Thời trang', skuCount: 350, avgTurnover: 3.1, totalValue: 500000000 },
        { category: 'Khác', skuCount: 200, avgTurnover: 2.1, totalValue: 200000000 }
      ]
    }
  ]);

  const [activeTab, setActiveTab] = useState<'kpis' | 'alerts' | 'reports'>('kpis');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const getStatusColor = (status: InventoryTurnoverKPI['status'] | TurnoverAlert['severity']) => {
    switch (status) {
      case 'fast':
      case 'low':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'normal':
      case 'medium':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'slow':
      case 'high':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      case 'critical':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: InventoryTurnoverKPI['status'] | TurnoverAlert['severity']) => {
    switch (status) {
      case 'fast':
        return 'Bán nhanh';
      case 'normal':
        return 'Bình thường';
      case 'slow':
        return 'Bán chậm';
      case 'critical':
        return 'Nguy cấp';
      case 'low':
        return 'Thấp';
      case 'medium':
        return 'Trung bình';
      case 'high':
        return 'Cao';
      default:
        return 'Không xác định';
    }
  };

  const getAlertIcon = (type: TurnoverAlert['type']) => {
    switch (type) {
      case 'slow_moving':
        return TrendingDown;
      case 'fast_moving':
        return TrendingUp;
      case 'out_of_stock':
        return AlertTriangle;
      case 'overstock':
        return Package;
      default:
        return AlertTriangle;
    }
  };

  const getAlertTypeText = (type: TurnoverAlert['type']) => {
    switch (type) {
      case 'slow_moving':
        return 'Bán chậm';
      case 'fast_moving':
        return 'Bán nhanh';
      case 'out_of_stock':
        return 'Hết hàng';
      case 'overstock':
        return 'Tồn kho cao';
      default:
        return 'Không xác định';
    }
  };

  const filteredKPIs = kpis.filter(kpi => {
    const matchesSearch = kpi.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         kpi.productName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || kpi.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-orange-50 rounded-lg">
              <BarChart3 className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Phân tích Vòng quay Hàng tồn</h3>
              <p className="text-sm text-gray-500">Tự động tính KPI vòng quay theo SKU/kho</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" />
              <span className="text-sm font-medium">Làm mới</span>
            </button>
            <button className="flex items-center space-x-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700">
              <FileText className="w-4 h-4" />
              <span className="text-sm font-medium">Tạo báo cáo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Tổng SKU</p>
              <p className="text-2xl font-bold text-gray-900">1,250</p>
              <p className="text-xs text-gray-500 mt-1">Tăng 5% so với tháng trước</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <Package className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Vòng quay TB</p>
              <p className="text-2xl font-bold text-gray-900">2.8</p>
              <p className="text-xs text-green-600 mt-1">Tăng 0.3 so với tháng trước</p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">SKU bán chậm</p>
              <p className="text-2xl font-bold text-gray-900">180</p>
              <p className="text-xs text-yellow-600 mt-1">Giảm 15 so với tháng trước</p>
            </div>
            <div className="p-3 bg-yellow-100 rounded-lg">
              <TrendingDown className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Chi phí cơ hội</p>
              <p className="text-2xl font-bold text-gray-900">45M</p>
              <p className="text-xs text-red-600 mt-1">Giảm 10% so với tháng trước</p>
            </div>
            <div className="p-3 bg-red-100 rounded-lg">
              <DollarSign className="w-6 h-6 text-red-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {[
              { id: 'kpis', name: 'KPI Vòng quay', icon: BarChart3 },
              { id: 'alerts', name: 'Cảnh báo', icon: AlertTriangle },
              { id: 'reports', name: 'Báo cáo', icon: FileText }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "flex items-center space-x-2 py-4 border-b-2 transition-colors",
                    activeTab === tab.id
                      ? "border-orange-500 text-orange-600"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{tab.name}</span>
                  {tab.id === 'alerts' && (
                    <span className="px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded-full">
                      {alerts.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Search and Filter */}
        {activeTab === 'kpis' && (
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center space-x-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm kiếm theo SKU, tên sản phẩm..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="fast">Bán nhanh</option>
                <option value="normal">Bình thường</option>
                <option value="slow">Bán chậm</option>
                <option value="critical">Nguy cấp</option>
              </select>
              <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                <Filter className="w-4 h-4" />
                <span className="text-sm font-medium">Lọc</span>
              </button>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="p-6">
          {activeTab === 'kpis' && (
            <div className="space-y-4">
              {filteredKPIs.map((kpi) => (
                <div key={kpi.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className={cn(
                        "p-3 rounded-lg",
                        kpi.status === 'fast' ? 'bg-green-100' :
                        kpi.status === 'normal' ? 'bg-blue-100' :
                        kpi.status === 'slow' ? 'bg-yellow-100' : 'bg-red-100'
                      )}>
                        {kpi.status === 'fast' ? 
                          <TrendingUp className="w-6 h-6 text-green-600" /> :
                          kpi.status === 'normal' ?
                          <Activity className="w-6 h-6 text-blue-600" /> :
                          kpi.status === 'slow' ?
                          <TrendingDown className="w-6 h-6 text-yellow-600" /> :
                          <AlertTriangle className="w-6 h-6 text-red-600" />
                        }
                      </div>
                      <div>
                        <div className="flex items-center space-x-3">
                          <h4 className="font-medium text-gray-900">{kpi.productName}</h4>
                          <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded-full">
                            {kpi.sku}
                          </span>
                          <span className={cn(
                            "px-2 py-0.5 text-xs font-medium rounded-full border",
                            getStatusColor(kpi.status)
                          )}>
                            {getStatusText(kpi.status)}
                          </span>
                        </div>
                        <div className="flex items-center space-x-4 mt-1">
                          <span className="text-sm text-gray-600">{kpi.category}</span>
                          <span className="text-sm text-gray-500">{kpi.warehouse} - {kpi.location}</span>
                          <span className="text-sm text-gray-500">Bán cuối: {kpi.lastSold}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <div className="text-right">
                        <div className="text-lg font-medium text-gray-900">
                          Vòng quay: {kpi.turnoverRate}
                        </div>
                        <div className="text-sm text-gray-500">
                          {kpi.daysOnHand} ngày tồn
                        </div>
                      </div>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Tồn kho hiện tại</div>
                      <div className="text-lg font-medium text-gray-900">{kpi.currentStock}</div>
                    </div>
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Bán TB/tháng</div>
                      <div className="text-lg font-medium text-gray-900">{kpi.avgMonthlySales}</div>
                    </div>
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Giá trị tồn</div>
                      <div className="text-lg font-medium text-gray-900">
                        {(kpi.value / 1000000).toFixed(1)}M
                      </div>
                    </div>
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Giá vốn</div>
                      <div className="text-lg font-medium text-gray-900">
                        {(kpi.cost / 1000000).toFixed(1)}M
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'alerts' && (
            <div className="space-y-4">
              {alerts.map((alert) => {
                const Icon = getAlertIcon(alert.type);
                return (
                  <div key={alert.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className={cn(
                        "p-3 rounded-lg",
                        alert.severity === 'critical' ? 'bg-red-100' :
                        alert.severity === 'high' ? 'bg-orange-100' :
                        alert.severity === 'medium' ? 'bg-yellow-100' : 'bg-blue-100'
                      )}>
                        <Icon className={cn(
                          "w-6 h-6",
                          alert.severity === 'critical' ? 'text-red-600' :
                          alert.severity === 'high' ? 'text-orange-600' :
                          alert.severity === 'medium' ? 'text-yellow-600' : 'text-blue-600'
                        )} />
                      </div>
                      <div>
                        <div className="flex items-center space-x-3">
                          <h4 className="font-medium text-gray-900">{alert.productName}</h4>
                          <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded-full">
                            {alert.sku}
                          </span>
                          <span className={cn(
                            "px-2 py-0.5 text-xs font-medium rounded-full border",
                            getStatusColor(alert.severity)
                          )}>
                            {getStatusText(alert.severity)}
                          </span>
                          {alert.autoDetected && (
                            <span className="text-xs text-orange-600 flex items-center space-x-1">
                              <Zap className="w-3 h-3" />
                              <span>Tự động</span>
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{alert.message}</p>
                        <div className="flex items-center space-x-4 mt-2">
                          <span className="text-xs text-gray-500">
                            Loại: {getAlertTypeText(alert.type)}
                          </span>
                          <span className="text-xs text-gray-500">{alert.createdAt}</span>
                        </div>
                        <div className="mt-2 p-2 bg-white rounded border border-gray-200">
                          <div className="text-sm font-medium text-gray-900 mb-1">Đề xuất:</div>
                          <div className="text-sm text-gray-600">{alert.recommendation}</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button className="px-3 py-1 text-sm bg-orange-600 text-white rounded-lg hover:bg-orange-700">
                        Xử lý
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-4">
              {reports.map((report) => (
                <div key={report.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="flex items-center space-x-3">
                        <h4 className="font-medium text-gray-900">Báo cáo {report.period}</h4>
                        <span className={cn(
                          "px-2 py-0.5 text-xs font-medium rounded-full border",
                          report.status === 'completed' ? 'bg-green-50 text-green-700 border-green-200' :
                          report.status === 'in_progress' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          'bg-gray-50 text-gray-700 border-gray-200'
                        )}>
                          {report.status === 'completed' ? 'Hoàn thành' :
                           report.status === 'in_progress' ? 'Đang xử lý' : 'Lên lịch'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">Tạo lúc: {report.generatedAt}</p>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Download className="w-4 h-4" />
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Mail className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Summary */}
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-4">
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Tổng SKU</div>
                      <div className="text-lg font-medium text-gray-900">{report.summary.totalSKUs}</div>
                    </div>
                    <div className="bg-blue-50 p-3 rounded-lg">
                      <div className="text-xs text-blue-600 mb-1">Vòng quay TB</div>
                      <div className="text-lg font-medium text-blue-700">{report.summary.avgTurnoverRate}</div>
                    </div>
                    <div className="bg-green-50 p-3 rounded-lg">
                      <div className="text-xs text-green-600 mb-1">Bán nhanh</div>
                      <div className="text-lg font-medium text-green-700">{report.summary.fastMoving}</div>
                    </div>
                    <div className="bg-yellow-50 p-3 rounded-lg">
                      <div className="text-xs text-yellow-600 mb-1">Bán chậm</div>
                      <div className="text-lg font-medium text-yellow-700">{report.summary.slowMoving}</div>
                    </div>
                    <div className="bg-red-50 p-3 rounded-lg">
                      <div className="text-xs text-red-600 mb-1">Nguy cấp</div>
                      <div className="text-lg font-medium text-red-700">{report.summary.critical}</div>
                    </div>
                    <div className="bg-orange-50 p-3 rounded-lg">
                      <div className="text-xs text-orange-600 mb-1">Chi phí cơ hội</div>
                      <div className="text-lg font-medium text-orange-700">
                        {(report.summary.opportunityCost / 1000000).toFixed(1)}M
                      </div>
                    </div>
                  </div>

                  {/* Category Breakdown */}
                  <div className="space-y-3">
                    <h5 className="text-sm font-medium text-gray-900">Phân tích theo danh mục</h5>
                    <div className="space-y-2">
                      {report.breakdown.map((category, index) => (
                        <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center space-x-4">
                            <span className="text-sm font-medium text-gray-900">{category.category}</span>
                            <span className="text-xs text-gray-500">{category.skuCount} SKU</span>
                          </div>
                          <div className="flex items-center space-x-4">
                            <span className="text-sm text-gray-600">
                              Vòng quay: {category.avgTurnover}
                            </span>
                            <span className="text-sm font-medium text-gray-900">
                              {(category.totalValue / 1000000).toFixed(1)}M
                            </span>
                          </div>
                        </div>
                      ))}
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
            <h4 className="font-medium text-gray-900">Tính KPI tự động</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-orange-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Tính toán hàng ngày</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động tính KPI vòng quay cuối mỗi ngày</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-orange-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Cập nhật thời gian thực</span>
                  <p className="text-xs text-gray-500 mt-1">Cập nhật KPI khi có giao dịch</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-orange-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Phân tích theo kho</span>
                  <p className="text-xs text-gray-500 mt-1">Tính KPI riêng cho từng kho/vị trí</p>
                </div>
              </label>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Cảnh báo & Báo cáo</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-orange-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Cảnh báo SKU chậm luân chuyển</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động cảnh báo khi vòng quay thấp</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-orange-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Báo cáo hiệu quả vốn</span>
                  <p className="text-xs text-gray-500 mt-1">Gửi báo cáo định kỳ về hiệu quả vốn</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-orange-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Gợi ý tối ưu</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động gợi ý cải thiện vòng quay</p>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
