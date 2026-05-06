import React from 'react';
import { LanguageSwitcher, LanguageButtons } from './LanguageSwitcher';

/**
 * Demonstration component showing data-lang-key usage
 */
export function LanguageDemo() {
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Language Switchers */}
      <div className="flex justify-between items-center border-b pb-4">
        <h1 className="text-2xl font-bold" data-lang-key="nav.dashboard">
          Tổng quan
        </h1>
        <div className="flex space-x-4">
          <LanguageSwitcher />
          <LanguageButtons />
        </div>
      </div>

      {/* Navigation Example */}
      <nav className="bg-gray-100 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-3" data-lang-key="common.navigation">
          Navigation
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button 
            className="px-4 py-2 bg-white rounded shadow hover:shadow-md transition-shadow"
            data-lang-key="nav.products"
          >
            Hàng hoá
          </button>
          <button 
            className="px-4 py-2 bg-white rounded shadow hover:shadow-md transition-shadow"
            data-lang-key="nav.inventory"
          >
            Tồn kho
          </button>
          <button 
            className="px-4 py-2 bg-white rounded shadow hover:shadow-md transition-shadow"
            data-lang-key="nav.inbound"
          >
            Nhập kho
          </button>
          <button 
            className="px-4 py-2 bg-white rounded shadow hover:shadow-md transition-shadow"
            data-lang-key="nav.outbound"
          >
            Xuất kho
          </button>
        </div>
      </nav>

      {/* Form Example */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4" data-lang-key="inbound.title">
          Tạo phiếu nhập
        </h2>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1" data-lang-key="inbound.supplier">
              Nhà cung cấp
            </label>
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Chọn nhà cung cấp"
              data-lang-key="inbound.selectSupplierPlaceholder"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1" data-lang-key="inbound.warehouse">
              Kho nhận
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              data-lang-key="inbound.selectWarehousePlaceholder"
            >
              <option>— Chọn kho —</option>
              <option>Kho chính</option>
              <option>Kho chi nhánh</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1" data-lang-key="common.note">
              Ghi chú
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Ghi chú thêm..."
              data-lang-key="inbound.notesPlaceholder"
            />
          </div>
        </div>
        
        <div className="flex justify-end space-x-3 mt-6">
          <button 
            className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
            data-lang-key="common.cancel"
          >
            Huỷ
          </button>
          <button 
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            data-lang-key="inbound.save"
          >
            Lưu phiếu nhập
          </button>
        </div>
      </div>

      {/* Status Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <div className="text-green-800 font-semibold" data-lang-key="common.active">
            Hoạt động
          </div>
          <div className="text-green-600 text-sm" data-lang-key="dash.totalStock">
            Tổng tồn kho: 1,234 items
          </div>
        </div>
        
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <div className="text-blue-800 font-semibold" data-lang-key="common.inProgress">
            Đang thực hiện
          </div>
          <div className="text-blue-600 text-sm" data-lang-key="dash.inboundToday">
            Phiếu nhập hôm nay: 5
          </div>
        </div>
        
        <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
          <div className="text-yellow-800 font-semibold" data-lang-key="common.pending">
            Chờ xử lý
          </div>
          <div className="text-yellow-600 text-sm" data-lang-key="dash.alerts">
            Cảnh báo: 2 items
          </div>
        </div>
      </div>

      {/* Table Example */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold" data-lang-key="receipts.title">
            Phiếu nhập/xuất
          </h3>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="receipts.code">
                  Mã phiếu
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="receipts.type">
                  Loại
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="receipts.partner">
                  NCC / Khách hàng
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="receipts.total">
                  Tổng tiền
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" data-lang-key="receipts.actions">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              <tr>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  PN001
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500" data-lang-key="receipts.inboundLabel">
                  Nhập
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  Nhà cung cấp A
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  5,000,000 đ
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                  <button className="text-blue-600 hover:text-blue-900" data-lang-key="receipts.view">
                    Xem
                  </button>
                  <button className="text-gray-600 hover:text-gray-900" data-lang-key="receipts.print">
                    In
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
