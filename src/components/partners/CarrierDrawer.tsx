import React, { useState } from 'react';
import { X, Truck, Phone, Mail, MapPin, Save, XCircle, Settings, BarChart3, FileText, Globe, Clock, TrendingDown, AlertTriangle } from 'lucide-react';
import { useCarriers, type Carrier } from '../../lib/useCarriers';
import { useAuth } from '../../contexts/AuthContext';
import { doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface CarrierDrawerProps {
  carrier: Carrier | null;
  open: boolean;
  onClose: () => void;
  onSave: () => void;
}

export default function CarrierDrawer({ carrier, open, onClose, onSave }: CarrierDrawerProps) {
  const { currentOrgId } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'performance' | 'integration' | 'history'>('profile');
  const [formData, setFormData] = useState<Partial<Carrier>>({
    code: carrier?.code || '',
    name: carrier?.name || '',
    shortName: carrier?.shortName || '',
    serviceTypes: carrier?.serviceTypes || ['DOMESTIC'],
    contactPerson: carrier?.contactPerson || '',
    phone: carrier?.phone || '',
    email: carrier?.email || '',
    address: carrier?.address || '',
    apiUrl: carrier?.apiUrl || '',
    apiKey: carrier?.apiKey || '',
    webhookUrl: carrier?.webhookUrl || '',
    trackingUrlTemplate: carrier?.trackingUrlTemplate || '',
    basePrice: carrier?.basePrice || 0,
    pricePerKm: carrier?.pricePerKm || 0,
    pricePerKg: carrier?.pricePerKg || 0,
    status: carrier?.status || 'ACTIVE',
    contractStartDate: carrier?.contractStartDate || '',
    contractEndDate: carrier?.contractEndDate || '',
    notes: carrier?.notes || ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrgId) return;

    try {
      const carrierData = {
        ...formData,
        updatedAt: serverTimestamp()
      };

      if (carrier?.id) {
        await updateDoc(doc(db, 'organizations', currentOrgId, 'carriers', carrier.id), carrierData);
      } else {
        const newCode = formData.code || `CR-${String(Date.now()).slice(-4)}`;
        await setDoc(doc(db, 'organizations', currentOrgId, 'carriers', newCode), {
          ...carrierData,
          code: newCode,
          id: newCode,
          createdBy: currentOrgId,
          createdAt: serverTimestamp(),
          totalShipments: 0,
          onTimeRate: 0,
          avgDeliveryDays: 0,
          damageRate: 0,
          avgCost: 0
        });
      }
      onSave();
    } catch (error) {
      console.error('Error saving carrier:', error);
    }
  };

  const toggleServiceType = (type: string) => {
    const current = formData.serviceTypes || [];
    if (current.includes(type as any)) {
      setFormData({ ...formData, serviceTypes: current.filter(t => t !== type) });
    } else {
      setFormData({ ...formData, serviceTypes: [...current, type as any] });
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
            <div className="p-2 bg-purple-50 rounded-lg">
              <Truck className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {carrier ? `${carrier.code} · ${carrier.name}` : 'Thêm Đơn Vị Vận Chuyển Mới'}
              </h3>
              {carrier && (
                <div className="flex items-center space-x-2 mt-1">
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                    carrier.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                    carrier.status === 'PAUSED' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {carrier.status === 'ACTIVE' ? 'Đang hoạt động' :
                     carrier.status === 'PAUSED' ? 'Tạm dừng' : 'Đã chấm dứt'}
                  </span>
                  {carrier.contractStartDate && carrier.contractEndDate && (
                    <span className="text-xs text-gray-500">
                      {carrier.contractStartDate} ➜ {carrier.contractEndDate}
                    </span>
                  )}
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
              { id: 'profile', name: 'Hồ sơ', icon: Settings },
              { id: 'performance', name: 'Hiệu suất', icon: BarChart3 },
              { id: 'integration', name: 'Tích hợp', icon: Globe },
              { id: 'history', name: 'Lịch sử', icon: FileText }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center space-x-2 py-4 border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-purple-500 text-purple-600 font-semibold'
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mã Carrier *</label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    placeholder="CR-GHN"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tên viết tắt</label>
                  <input
                    type="text"
                    value={formData.shortName}
                    onChange={(e) => setFormData({ ...formData, shortName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    placeholder="GHN"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tên đầy đủ *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="Giao Hàng Nhanh"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Loại dịch vụ</label>
                <div className="flex flex-wrap gap-2">
                  {['DOMESTIC', 'INTERNATIONAL', 'EXPRESS', 'STANDARD', 'COD', 'COLD_CHAIN'].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => toggleServiceType(type)}
                      className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                        (formData.serviceTypes || []).includes(type as any)
                          ? 'bg-orange-50 text-orange-700 border-orange-200'
                          : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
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
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Số điện thoại</label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Địa chỉ</label>
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Giá cước</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Giá cơ bản</label>
                    <input
                      type="number"
                      value={formData.basePrice}
                      onChange={(e) => setFormData({ ...formData, basePrice: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Giá/km</label>
                    <input
                      type="number"
                      value={formData.pricePerKm}
                      onChange={(e) => setFormData({ ...formData, pricePerKm: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Giá/kg</label>
                    <input
                      type="number"
                      value={formData.pricePerKg}
                      onChange={(e) => setFormData({ ...formData, pricePerKg: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Hợp đồng & Trạng thái</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Ngày bắt đầu</label>
                    <input
                      type="date"
                      value={formData.contractStartDate}
                      onChange={(e) => setFormData({ ...formData, contractStartDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Ngày kết thúc</label>
                    <input
                      type="date"
                      value={formData.contractEndDate}
                      onChange={(e) => setFormData({ ...formData, contractEndDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Trạng thái</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    >
                      <option value="ACTIVE">Đang hoạt động</option>
                      <option value="PAUSED">Tạm dừng</option>
                      <option value="TERMINATED">Đã chấm dứt</option>
                    </select>
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  />
                </div>
              </div>
            </form>
          )}

          {activeTab === 'integration' && (
            <form className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">API URL</label>
                <input
                  type="url"
                  value={formData.apiUrl}
                  onChange={(e) => setFormData({ ...formData, apiUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="https://api.ghn.vn/v2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">API Key</label>
                <input
                  type="password"
                  value={formData.apiKey}
                  onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="•••••••••••••••"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Webhook URL</label>
                <input
                  type="url"
                  value={formData.webhookUrl}
                  onChange={(e) => setFormData({ ...formData, webhookUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="https://your-domain.com/webhooks/ghn"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tracking URL Template</label>
                <input
                  type="text"
                  value={formData.trackingUrlTemplate}
                  onChange={(e) => setFormData({ ...formData, trackingUrlTemplate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="https://ghn.vn/tracking?code={code}"
                />
                <p className="text-xs text-gray-500 mt-1">Sử dụng {'{code}'} để thay thế mã vận đơn</p>
              </div>
            </form>
          )}

          {activeTab === 'performance' && carrier && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">{carrier.totalShipments || 0}</div>
                  <div className="text-sm text-gray-500">Đơn hàng</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {carrier.onTimeRate ? `${(carrier.onTimeRate * 100).toFixed(0)}%` : '—'}
                  </div>
                  <div className="text-sm text-gray-500">Đúng hạn</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {carrier.avgDeliveryDays ? `${carrier.avgDeliveryDays.toFixed(1)} ngày` : '—'}
                  </div>
                  <div className="text-sm text-gray-500">TB giao</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {carrier.avgCost ? `₫${carrier.avgCost.toLocaleString('vi-VN')}` : '—'}
                  </div>
                  <div className="text-sm text-gray-500">Chi phí TB</div>
                </div>
              </div>
              {carrier.onTimeRate && carrier.onTimeRate < 0.85 && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center space-x-2 text-red-800">
                    <AlertTriangle className="w-4 h-4" />
                    <span className="text-sm font-medium">
                      Tỷ lệ đúng hạn thấp ({(carrier.onTimeRate * 100).toFixed(0)}%)
                    </span>
                  </div>
                </div>
              )}
              <div className="text-center text-gray-500 py-8">
                <BarChart3 className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>Chưa có dữ liệu hiệu suất chi tiết</p>
              </div>
            </div>
          )}

          {activeTab === 'history' && carrier && (
            <div className="text-center text-gray-500 py-8">
              <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
              <p>Chưa có dữ liệu lịch sử vận chuyển</p>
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
            className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
          >
            <Save className="w-4 h-4" />
            <span className="text-sm font-medium">Lưu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
