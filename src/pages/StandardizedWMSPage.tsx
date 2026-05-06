import React from 'react';
import { WMSLanguageProvider, WMSLanguageSwitcher, useWMSLanguage } from '../components/WMSLanguageProvider';

/**
 * WMS Page Demo với data-lang-key chuẩn hóa hoàn chỉnh
 * Hiển thị toàn bộ modules với đa ngôn ngữ
 */
function StandardizedWMSContent() {
  const { t } = useWMSLanguage();

  const modules = [
    {
      key: 'admin_dashboard',
      title: 'Quản trị',
      icon: '⚙️',
      description: 'Quản trị hệ thống WMS',
      path: '/admin'
    },
    {
      key: 'products',
      title: 'Hàng hóa',
      icon: '📦',
      description: 'Quản lý thông tin hàng hóa',
      path: '/products'
    },
    {
      key: 'inventory',
      title: 'Tồn kho',
      icon: '📊',
      description: 'Theo dõi tồn kho thực tế',
      path: '/inventory'
    },
    {
      key: 'warehouses',
      title: 'Kho',
      icon: '🏭',
      description: 'Quản lý kho bãi',
      path: '/warehouses'
    },
    {
      key: 'customers',
      title: 'Khách hàng',
      icon: '👥',
      description: 'Quản lý thông tin khách hàng',
      path: '/customers'
    },
    {
      key: 'suppliers',
      title: 'Nhà cung cấp',
      icon: '🏢',
      description: 'Quản lý nhà cung cấp',
      path: '/suppliers'
    },
    {
      key: 'carriers',
      title: 'Đơn vị vận chuyển',
      icon: '🚚',
      description: 'Quản lý đơn vị vận chuyển',
      path: '/carriers'
    },
    {
      key: 'orders',
      title: 'Đơn hàng',
      icon: '📋',
      description: 'Quản lý đơn hàng',
      path: '/orders'
    },
    {
      key: 'reports',
      title: 'Báo cáo',
      icon: '📈',
      description: 'Báo cáo hệ thống',
      path: '/reports'
    },
    {
      key: 'settings',
      title: 'Cài đặt',
      icon: '⚙️',
      description: 'Cài đặt hệ thống',
      path: '/settings'
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold text-gray-900" data-lang-key="admin_dashboard">
                Bảng điều khiển
              </h1>
            </div>
            
            <WMSLanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Title */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900" data-lang-key="admin_title">
            Quản trị hệ thống
          </h2>
          <p className="mt-2 text-gray-600">
            Chào mừng đến với Hệ thống Quản lý Kho Thông minh WMS
          </p>
        </div>

        {/* Module Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {modules.map((module) => (
            <div 
              key={module.key}
              className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 p-6 cursor-pointer group"
              onClick={() => console.log(`Navigate to ${module.path}`)}
            >
              <div className="flex items-center mb-4">
                <span className="text-3xl mr-3 group-hover:scale-110 transition-transform">
                  {module.icon}
                </span>
                <div>
                  <h3 
                    className="text-lg font-semibold text-gray-900 group-hover:text-blue-600"
                    data-lang-key={module.key}
                  >
                    {module.title}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {module.description}
                  </p>
                </div>
              </div>
              
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">
                  {module.path}
                </span>
                <button 
                  className="text-blue-600 hover:text-blue-800 font-medium"
                  data-lang-key="action_view"
                >
                  Xem
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4" data-lang-key="settings_title">
            Cài đặt hệ thống
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <button className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
              <span className="text-xl mr-3">👥</span>
              <div className="text-left">
                <div className="font-medium text-gray-900" data-lang-key="customers_add">
                  Thêm khách hàng
                </div>
                <div className="text-sm text-gray-500">
                  Tạo mới khách hàng
                </div>
              </div>
            </button>
            
            <button className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
              <span className="text-xl mr-3">🏢</span>
              <div className="text-left">
                <div className="font-medium text-gray-900" data-lang-key="suppliers_add">
                  Thêm nhà cung cấp
                </div>
                <div className="text-sm text-gray-500">
                  Tạo mới NCC
                </div>
              </div>
            </button>
            
            <button className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
              <span className="text-xl mr-3">📦</span>
              <div className="text-left">
                <div className="font-medium text-gray-900" data-lang-key="products_add">
                  Thêm hàng hóa
                </div>
                <div className="text-sm text-gray-500">
                  Nhập sản phẩm mới
                </div>
              </div>
            </button>
            
            <button className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
              <span className="text-xl mr-3">📋</span>
              <div className="text-left">
                <div className="font-medium text-gray-900" data-lang-key="orders_add">
                  Tạo đơn hàng
                </div>
                <div className="text-sm text-gray-500">
                  Tạo đơn hàng mới
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4" data-lang-key="admin_logs">
            Nhật ký hệ thống
          </h3>
          
          <div className="space-y-3">
            {[
              { action: 'Thêm khách hàng ABC', user: 'Admin', time: '10:30' },
              { action: 'Cập nhật tồn kho', user: 'User1', time: '10:25' },
              { action: 'Tạo đơn hàng #123', user: 'User2', time: '10:15' },
              { action: 'Xuất báo cáo', user: 'Admin', time: '10:10' }
            ].map((log, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span className="text-sm font-medium text-gray-900">
                    {log.action}
                  </span>
                  <span className="text-sm text-gray-500">
                    {log.user}
                  </span>
                </div>
                <span className="text-sm text-gray-500">
                  {log.time}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* System Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h4 className="text-lg font-semibold text-gray-900 mb-2" data-lang-key="status_active">
              Hoạt động
            </h4>
            <div className="text-3xl font-bold text-green-600">
              8/10
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Modules đang hoạt động
            </p>
          </div>
          
          <div className="bg-white rounded-lg shadow-md p-6">
            <h4 className="text-lg font-semibold text-gray-900 mb-2" data-lang-key="customers_title">
              Khách hàng
            </h4>
            <div className="text-3xl font-bold text-blue-600">
              1,234
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Tổng số khách hàng
            </p>
          </div>
          
          <div className="bg-white rounded-lg shadow-md p-6">
            <h4 className="text-lg font-semibold text-gray-900 mb-2" data-lang-key="products_title">
              Hàng hóa
            </h4>
            <div className="text-3xl font-bold text-purple-600">
              5,678
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Tổng số sản phẩm
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="text-center text-sm text-gray-500">
            <p data-lang-key="msg_save_success">
              © 2024 WMS by IVS - Hệ thống quản lý kho thông minh
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/**
 * Main Standardized WMS Page
 */
export default function StandardizedWMSPage() {
  return (
    <WMSLanguageProvider>
      <StandardizedWMSContent />
    </WMSLanguageProvider>
  );
}
