import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Package, 
  ShoppingCart,
  Activity,
  Download,
  Calendar,
  Filter,
  RefreshCw,
  Trash2
} from 'lucide-react';
import { useAnalytics, usePerformanceMonitor } from '../../lib/analytics';

interface AnalyticsDashboardProps {
  className?: string;
}

export default function AnalyticsDashboard({ className }: AnalyticsDashboardProps) {
  const { getSummary, exportData, clearData } = useAnalytics();
  const { metrics, getMetricStats } = usePerformanceMonitor();
  
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('7d');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  
  // Calculate date range
  const getDateRange = () => {
    const end = new Date();
    const start = new Date();
    
    switch (timeRange) {
      case '7d':
        start.setDate(end.getDate() - 7);
        break;
      case '30d':
        start.setDate(end.getDate() - 30);
        break;
      case '90d':
        start.setDate(end.getDate() - 90);
        break;
    }
    
    return { start, end };
  };

  const summary = getSummary(getDateRange());
  
  // Format large numbers
  const formatNumber = (num: number) => {
    if (num >= 1000000) {
      return `${(num / 1000000).toFixed(1)}M`;
    } else if (num >= 1000) {
      return `${(num / 1000).toFixed(1)}K`;
    }
    return num.toString();
  };

  // Format percentage
  const formatPercentage = (value: number, total: number) => {
    if (total === 0) return '0%';
    return `${((value / total) * 100).toFixed(1)}%`;
  };

  // Category colors
  const categoryColors: Record<string, string> = {
    user: 'bg-blue-500',
    product: 'bg-green-500',
    customer: 'bg-purple-500',
    order: 'bg-orange-500',
    inventory: 'bg-red-500',
    system: 'bg-gray-500'
  };

  return (
    <div className={cn("space-y-6", className)}>
      <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <BarChart3 className="h-6 w-6 mr-2" />
            Analytics Dashboard
          </h2>
          
          <div className="flex items-center space-x-4">
            {/* Time Range Selector */}
            <div className="flex items-center space-x-2">
              <label className="text-sm font-medium text-gray-700">Khoảng thời gian:</label>
              <select
                value={timeRange}
                onChange={(e) => setTimeRange(e.target.value as any)}
                className="border border-gray-300 rounded-md px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="7d">7 ngày qua</option>
                <option value="30d">30 ngày qua</option>
                <option value="90d">90 ngày qua</option>
              </select>
            </div>

            {/* Category Filter */}
            <div className="flex items-center space-x-2">
              <label className="text-sm font-medium text-gray-700">Danh mục:</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Tất cả</option>
                <option value="user">Người dùng</option>
                <option value="product">Sản phẩm</option>
                <option value="customer">Khách hàng</option>
                <option value="order">Đơn hàng</option>
                <option value="inventory">Tồn kho</option>
                <option value="system">Hệ thống</option>
              </select>
            </div>

            {/* Actions */}
            <div className="flex space-x-2">
              <button
                onClick={() => window.location.reload()}
                className="flex items-center px-3 py-1 text-sm border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <RefreshCw className="h-4 w-4 mr-1" />
                Làm mới
              </button>
              
              <button
                onClick={() => exportData('json')}
                className="flex items-center px-3 py-1 text-sm border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <Download className="h-4 w-4 mr-1" />
                Export
              </button>
              
              <button
                onClick={() => {
                  if (confirm('Bạn có chắc chắn muốn xóa tất cả dữ liệu analytics?')) {
                    clearData();
                  }
                }}
                className="flex items-center px-3 py-1 text-sm border border-red-300 rounded-md text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Xóa
              </button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {/* Total Events */}
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-gray-500">Tổng sự kiện</h3>
              <Activity className="h-4 w-4 text-blue-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{formatNumber(summary.events.total)}</p>
            <p className="text-xs text-gray-500 mt-1">
              {formatNumber(summary.events.total - summary.events.total * 0.1)} so với tuần trước
            </p>
          </div>

          {/* Active Users */}
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-gray-500">Người dùng active</h3>
              <Users className="h-4 w-4 text-green-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">1,234</p>
            <p className="text-xs text-green-600 mt-1">+12% so với tháng trước</p>
          </div>

          {/* Avg Response Time */}
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-gray-500">Thời gian response</h3>
              <TrendingUp className="h-4 w-4 text-orange-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {getMetricStats('search_time')?.avg || 0}ms
            </p>
            <p className="text-xs text-orange-600 mt-1">
              {getMetricStats('search_time')?.avg && getMetricStats('search_time').avg > 500 ? 'Cần tối ưu' : 'Tốt'}
            </p>
          </div>

          {/* Error Rate */}
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-gray-500">Tỷ lệ lỗi</h3>
              <Activity className="h-4 w-4 text-red-500" />
            </div>
            <p className="text-2xl font-bold text-gray-900">2.3%</p>
            <p className="text-xs text-red-600 mt-1">-0.5% so với tuần trước</p>
          </div>
        </div>

        {/* Charts Section */}
        <div className="space-y-6">
          {/* Events by Category */}
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Sự kiện theo Danh mục</h3>
            
            <div className="space-y-3">
              {Object.entries(summary.events.byCategory).map(([category, count]) => (
                <div key={category} className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className={cn(
                      "w-3 h-3 rounded-full mr-3",
                      categoryColors[category as keyof typeof categoryColors]
                    )}></div>
                    <span className="text-sm font-medium text-gray-700 capitalize">{category}</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-32 bg-gray-200 rounded-full h-2 mr-2">
                      <div 
                        className={cn(
                          "h-2 rounded-full",
                          categoryColors[category as keyof typeof categoryColors]
                        )}
                        style={{ width: `${formatPercentage(count as number, summary.events.total)}%` }}
                      ></div>
                    </div>
                    <span className="text-sm text-gray-900 font-medium">{count}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Actions */}
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Actions</h3>
            
            <div className="space-y-2">
              {summary.events.recent.slice(0, 10).map((event, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">
                      <span className="capitalize">{event.category}</span> - {event.action}
                    </p>
                    {event.label && (
                      <p className="text-xs text-gray-500">{event.label}</p>
                    )}
                  </div>
                  <div className="text-xs text-gray-500">
                    {new Date(event.timestamp).toLocaleString('vi-VN')}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Performance Metrics */}
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Metrics</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {['search_time', 'page_load_time', 'api_response_time'].map(metricName => {
                const stats = getMetricStats(metricName);
                if (!stats) return null;

                return (
                  <div key={metricName} className="border border-gray-200 rounded p-3">
                    <h4 className="text-sm font-medium text-gray-700 mb-2 capitalize">
                      {metricName.replace(/_/g, ' ')}
                    </h4>
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Trung bình:</span>
                        <span className="font-medium text-gray-900">{stats.avg?.toFixed(2)} {stats.unit}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Min:</span>
                        <span className="font-medium text-gray-900">{stats.min} {stats.unit}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Max:</span>
                        <span className="font-medium text-gray-900">{stats.max} {stats.unit}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Usage Patterns */}
        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Usage Patterns</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.patterns.slice(0, 6).map((pattern, index) => (
              <div key={index} className="border border-gray-200 rounded p-3">
                <h4 className="text-sm font-medium text-gray-700 mb-2">
                  {pattern.pattern}
                </h4>
                <div className="space-y-1 text-sm text-gray-600">
                  <div>Tần suất: {pattern.frequency} lần</div>
                  <div>Lần cuối: {new Date(pattern.lastSeen).toLocaleString('vi-VN')}</div>
                  {pattern.metadata && Object.keys(pattern.metadata).length > 0 && (
                    <div className="text-xs text-gray-500">
                      Chi tiết: {JSON.stringify(pattern.metadata, null, 2)}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
