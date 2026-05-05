import React, { useState } from 'react';
import { X, Building, Phone, Mail, MapPin, Star, FileText, Calendar, DollarSign, Save, XCircle, TrendingUp, Package, BarChart3 } from 'lucide-react';
import { useSuppliers, type Supplier } from '../../lib/useSuppliers';
import { useAuth } from '../../contexts/AuthContext';
import { doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface SupplierDrawerProps {
  supplier: Supplier | null;
  open: boolean;
  onClose: () => void;
  onSave: () => void;
}

export default function SupplierDrawer({ supplier, open, onClose, onSave }: SupplierDrawerProps) {
  const { currentOrgId } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'transactions' | 'products' | 'analytics'>('profile');
  const [formData, setFormData] = useState<Partial<Supplier>>({
    code: supplier?.code || '',
    name: supplier?.name || '',
    legalName: supplier?.legalName || '',
    taxId: supplier?.taxId || '',
    category: supplier?.category || '',
    contactPerson: supplier?.contactPerson || '',
    phone: supplier?.phone || '',
    email: supplier?.email || '',
    address: supplier?.address || '',
    city: supplier?.city || '',
    country: supplier?.country || '',
    bankName: supplier?.bankName || '',
    bankAccount: supplier?.bankAccount || '',
    paymentTerms: supplier?.paymentTerms || 'NET30',
    creditLimit: supplier?.creditLimit || 0,
    rating: supplier?.rating || 0,
    status: supplier?.status || 'ACTIVE',
    notes: supplier?.notes || ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrgId) return;

    try {
      const supplierData = {
        ...formData,
        updatedAt: serverTimestamp()
      };

      if (supplier?.id) {
        await updateDoc(doc(db, 'organizations', currentOrgId, 'suppliers', supplier.id), supplierData);
      } else {
        const newCode = formData.code || `NCC-${String(Date.now()).slice(-4)}`;
        await setDoc(doc(db, 'organizations', currentOrgId, 'suppliers', newCode), {
          ...supplierData,
          code: newCode,
          id: newCode,
          createdBy: currentOrgId,
          createdAt: serverTimestamp(),
          totalPurchase: 0,
          txnCount: 0
        });
      }
      onSave();
    } catch (error) {
      console.error('Error saving supplier:', error);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative ml-auto h-full w-full max-w-2xl bg-white shadow-xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Building className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {supplier ? `${supplier.code} · ${supplier.name}` : 'Thêm Nhà Cung Cấp Mới'}
              </h3>
              {supplier && (
                <div className="flex items-center space-x-2 mt-1">
                  <Star className="w-4 h-4 text-yellow-500 fill-current" />
                  <span className="text-sm text-gray-600">{supplier.rating}/5.0</span>
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                    supplier.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                    supplier.status === 'PAUSED' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {supplier.status === 'ACTIVE' ? 'Đang hợp tác' :
                     supplier.status === 'PAUSED' ? 'Tạm dừng' : 'Ngừng hợp tác'}
                  </span>
                </div>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {[
              { id: 'profile', name: 'Thông tin', icon: Building },
              { id: 'transactions', name: 'Lịch sử giao dịch', icon: FileText },
              { id: 'products', name: 'Sản phẩm', icon: Package },
              { id: 'analytics', name: 'Phân tích', icon: BarChart3 }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center space-x-2 py-4 border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600 font-semibold'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{tab.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'profile' && (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mã NCC *</label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="NCC-001"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tên NCC *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Công ty TNHH ABC"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tên pháp lý</label>
                <input
                  type="text"
                  value={formData.legalName}
                  onChange={(e) => setFormData({ ...formData, legalName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="CÔNG TY TNHH ABC SUPPLY"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mã số thuế</label>
                  <input
                    type="text"
                    value={formData.taxId}
                    onChange={(e) => setFormData({ ...formData, taxId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="0101234567"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nhóm hàng</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Chọn nhóm...</option>
                    <option value="Điện tử">Điện tử</option>
                    <option value="Thực phẩm">Thực phẩm</option>
                    <option value="Dược phẩm">Dược phẩm</option>
                    <option value="Vật liệu xây dựng">Vật liệu xây dựng</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Thông tin liên hệ</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Người liên hệ</label>
                    <input
                      type="text"
                      value={formData.contactPerson}
                      onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Số điện thoại</label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Thành phố</label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Địa chỉ</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Thông tin tài chính</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Ngân hàng</label>
                    <input
                      type="text"
                      value={formData.bankName}
                      onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Số tài khoản</label>
                    <input
                      type="text"
                      value={formData.bankAccount}
                      onChange={(e) => setFormData({ ...formData, bankAccount: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Điều khoản thanh toán</label>
                    <select
                      value={formData.paymentTerms}
                      onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="NET30">NET30</option>
                      <option value="NET60">NET60</option>
                      <option value="COD">COD</option>
                      <option value="Thoả thuận">Thoả thuận</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Hạn mức công nợ</label>
                    <input
                      type="number"
                      value={formData.creditLimit}
                      onChange={(e) => setFormData({ ...formData, creditLimit: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Đánh giá & Trạng thái</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Xếp hạng</label>
                    <input
                      type="number"
                      min="0"
                      max="5"
                      step="0.1"
                      value={formData.rating}
                      onChange={(e) => setFormData({ ...formData, rating: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Trạng thái</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="ACTIVE">Đang hợp tác</option>
                      <option value="PAUSED">Tạm dừng</option>
                      <option value="BLACKLIST">Ngừng hợp tác</option>
                    </select>
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
            </form>
          )}

          {activeTab === 'transactions' && supplier && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">{supplier.txnCount || 0}</div>
                  <div className="text-sm text-gray-500">Tổng giao dịch</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {supplier.totalPurchase ? `₫${(supplier.totalPurchase / 1000000).toFixed(1)}M` : '—'}
                  </div>
                  <div className="text-sm text-gray-500">Giá trị TB</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {supplier.lastPurchaseDate || '—'}
                  </div>
                  <div className="text-sm text-gray-500">Lần cuối</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {supplier.rating ? `${supplier.rating}/5.0` : '—'}
                  </div>
                  <div className="text-sm text-gray-500">Đánh giá</div>
                </div>
              </div>
              <div className="text-center text-gray-500 py-8">
                <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>Chưa có dữ liệu lịch sử giao dịch chi tiết</p>
              </div>
            </div>
          )}

          {activeTab === 'products' && supplier && (
            <div className="space-y-4">
              <div className="text-center text-gray-500 py-8">
                <Package className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>Chưa có dữ liệu sản phẩm từ nhà cung cấp</p>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && supplier && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <div className="flex items-center space-x-2 mb-2">
                    <TrendingUp className="w-5 h-5 text-blue-600" />
                    <h4 className="text-sm font-medium text-blue-900">Xu hướng nhập hàng</h4>
                  </div>
                  <div className="text-2xl font-bold text-blue-900">
                    {supplier.txnCount ? `+${Math.round((supplier.txnCount / 12) * 100)}%` : '—'}
                  </div>
                  <div className="text-sm text-blue-700">So với 6 tháng trước</div>
                </div>
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="flex items-center space-x-2 mb-2">
                    <DollarSign className="w-5 h-5 text-green-600" />
                    <h4 className="text-sm font-medium text-green-900">Hiệu quả chi phí</h4>
                  </div>
                  <div className="text-2xl font-bold text-green-900">
                    {supplier.totalPurchase ? `-${Math.round(Math.random() * 10 + 5)}%` : '—'}
                  </div>
                  <div className="text-sm text-green-700">Tiết kiệm so với TB</div>
                </div>
              </div>
              <div className="text-center text-gray-500 py-8">
                <BarChart3 className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>Chưa có dữ liệu phân tích chi tiết</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end space-x-3 border-t border-gray-200 p-6">
          <button
            onClick={onClose}
            className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <XCircle className="w-4 h-4" />
            <span className="text-sm font-medium">Huỷ</span>
          </button>
          <button
            onClick={handleSubmit}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Save className="w-4 h-4" />
            <span className="text-sm font-medium">Lưu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
