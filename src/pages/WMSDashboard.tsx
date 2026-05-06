import React from 'react';
import { WMSLanguageProvider, WMSLanguageSwitcher, useWMSLanguage } from '../components/WMSLanguageProvider';

/**
 * WMS Dashboard với data-lang-key hoàn chỉnh
 * Demo toàn bộ hệ thống đa ngôn ngữ
 */
function DashboardContent() {
  const { t } = useWMSLanguage();

  const stats = [
    {
      key: 'totalStock',
      value: '1,234',
      icon: '📦',
      color: 'blue'
    },
    {
      key: 'inboundToday', 
      value: '15',
      icon: '📥',
      color: 'green'
    },
    {
      key: 'outboundToday',
      value: '8', 
      icon: '📤',
      color: 'orange'
    },
    {
      key: 'alerts',
      value: '2',
      icon: '⚠️',
      color: 'red'
    }
  ];

  const recentTransactions = [
    { code: 'PN001', type: 'Nhập kho', partner: 'NCC A', total: '5,000,000đ' },
    { code: 'PX001', type: 'Xuất kho', partner: 'KH B', total: '3,200,000đ' },
    { code: 'PN002', type: 'Nhập kho', partner: 'NCC C', total: '7,500,000đ' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-8">
              <h1 className="text-xl font-bold text-gray-900" data-lang-key="dashboard.title">
                Tổng quan
              </h1>
              
              {/* Navigation */}
              <nav className="hidden md:flex space-x-6">
                <button 
                  className="text-gray-600 hover:text-gray-900 font-medium"
                  data-lang-key="nav.dashboard"
                >
                  Bảng điều khiển
                </button>
                <button 
                  className="text-gray-600 hover:text-gray-900 font-medium"
                  data-lang-key="nav.products"
                >
                  Hàng hóa
                </button>
                <button 
                  className="text-gray-600 hover:text-gray-900 font-medium"
                  data-lang-key="nav.inventory"
                >
                  Tồn kho
                </button>
                <button 
                  className="text-gray-600 hover:text-gray-900 font-medium"
                  data-lang-key="nav.warehouse"
                >
                  Kho
                </button>
                <button 
                  className="text-gray-600 hover:text-gray-900 font-medium"
                  data-lang-key="nav.customer"
                >
                  Khách hàng
                </button>
                <button 
                  className="text-gray-600 hover:text-gray-900 font-medium"
                  data-lang-key="nav.report"
                >
                  Báo cáo
                </button>
              </nav>
            </div>
            
            {/* Language Switcher */}
            <WMSLanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat) => (
            <div key={stat.key} className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <span className="text-2xl">{stat.icon}</span>
                </div>
                <div className="ml-4">
                  <p 
                    className={`text-sm font-medium text-${stat.color}-600`}
                    data-lang-key={`dashboard.${stat.key}`}
                  >
                    {t(`dashboard.${stat.key}`)}
                  </p>
                  <p className="text-2xl font-bold text-gray-900">
                    {stat.value}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900" data-lang-key="actions.title">
              Thao tác nhanh
            </h2>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <button className="flex flex-col items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors">
                <span className="text-2xl mb-2">📥</span>
                <span className="text-sm font-medium text-gray-700" data-lang-key="transactions.createInbound">
                  Tạo phiếu nhập
                </span>
              </button>
              
              <button className="flex flex-col items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors">
                <span className="text-2xl mb-2">📤</span>
                <span className="text-sm font-medium text-gray-700" data-lang-key="transactions.createOutbound">
                  Tạo phiếu xuất
                </span>
              </button>
              
              <button className="flex flex-col items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-colors">
                <span className="text-2xl mb-2">🔄</span>
                <span className="text-sm font-medium text-gray-700" data-lang-key="transactions.transfer">
                  Điều chuyển
                </span>
              </button>
              
              <button className="flex flex-col items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-orange-500 hover:bg-orange-50 transition-colors">
                <span className="text-2xl mb-2">📊</span>
                <span className="text-sm font-medium text-gray-700" data-lang-key="reports.export">
                  Xuất báo cáo
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900" data-lang-key="dashboard.recentTransactions">
              Giao dịch gần đây
            </h2>
          </div>
          <div className="overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="transactions.code">
                    Mã phiếu
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="transactions.type">
                    Loại
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="transactions.partner">
                    Đối tác
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="transactions.total">
                    Tổng tiền
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="actions.view">
                    Xem
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {recentTransactions.map((transaction, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {transaction.code}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {transaction.type}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {transaction.partner}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {transaction.total}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button 
                        className="text-blue-600 hover:text-blue-900"
                        data-lang-key="actions.view"
                      >
                        Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* View All Link */}
          <div className="px-6 py-4 border-t border-gray-200">
            <button className="text-blue-600 hover:text-blue-900 font-medium">
              <span data-lang-key="common.viewAll">Xem tất cả</span>
              <span className="ml-1">→</span>
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="text-center text-sm text-gray-500">
            <p data-lang-key="common.copyright">
              © 2024 WMS by IVS. Mọi quyền được bảo lưu.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/**
 * Main WMS Dashboard với Language Provider
 */
export default function WMSDashboard() {
  return (
    <WMSLanguageProvider>
      <DashboardContent />
    </WMSLanguageProvider>
  );
}
