import React, { useState } from 'react';
import { X, User, Building, Phone, Mail, MapPin, Star, FileText, Calendar, DollarSign, Save, XCircle, Crown, Shield, TrendingUp, BarChart3, Clock, CheckCircle } from 'lucide-react';
import { useCustomers, type Customer } from '../../lib/useCustomers';
import { useAuth } from '../../contexts/AuthContext';
import { useLang } from '../../contexts/LangContext';
import { doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface CustomerDrawerProps {
  customer: Customer | null;
  open: boolean;
  onClose: () => void;
  onSave: () => void;
}

export default function CustomerDrawer({ customer, open, onClose, onSave }: CustomerDrawerProps) {
  const { currentOrgId, user } = useAuth();
  const { createCustomer, updateCustomer } = useCustomers(currentOrgId);
  const { t } = useLang();
  const [activeTab, setActiveTab] = useState<'profile' | 'orders' | 'debt' | 'activity'>('profile');
  const [formData, setFormData] = useState<Partial<Customer>>({
    code: customer?.code || '',
    type: customer?.type || 'INDIVIDUAL',
    name: customer?.name || '',
    legalName: customer?.legalName || '',
    taxId: customer?.taxId || '',
    phone: customer?.phone || '',
    email: customer?.email || '',
    address: customer?.address || '',
    city: customer?.city || '',
    tier: customer?.tier || 'NEW',
    source: customer?.source || 'WEBSITE',
    birthday: customer?.birthday || '',
    creditLimit: customer?.creditLimit || 0,
    paymentTerms: customer?.paymentTerms || 'COD',
    status: customer?.status || 'ACTIVE',
    notes: customer?.notes || ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !user?.uid) return;

    try {
      if (customer?.id) {
        await updateCustomer(customer.id, formData, user.uid);
      } else {
        await createCustomer(formData as Customer, user.uid);
      }
      onSave();
    } catch (error) {
      console.error('Error saving customer:', error);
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
            <div className={`p-2 rounded-lg ${formData.type === 'BUSINESS' ? 'bg-blue-50' : 'bg-green-50'}`}>
              {formData.type === 'BUSINESS' ? (
                <Building className="w-5 h-5 text-blue-600" />
              ) : (
                <User className="w-5 h-5 text-green-600" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {customer ? `${customer.code} · ${customer.name}` : t('customers.addNew')}
              </h3>
              {customer && (
                <div className="flex items-center space-x-2 mt-1">
                  {customer.tier === 'VIP' && <Crown className="w-4 h-4 text-yellow-500" />}
                  {customer.tier === 'WHOLESALE' && <Building className="w-4 h-4 text-blue-500" />}
                  {customer.tier === 'REGULAR' && <Star className="w-4 h-4 text-gray-500" />}
                  {customer.tier === 'NEW' && <Shield className="w-4 h-4 text-green-500" />}
                  <span className="text-sm text-gray-600">{customer.tier}</span>
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                    customer.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                    customer.status === 'INACTIVE' ? 'bg-gray-100 text-gray-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {customer.status === 'ACTIVE' ? t('customers.status.active') :
                     customer.status === 'INACTIVE' ? t('customers.status.inactive') : t('customers.status.blocked')}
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
              { id: 'profile', name: t('customers.profile'), icon: User },
              { id: 'orders', name: t('customers.orders'), icon: FileText },
              { id: 'debt', name: t('customers.debt'), icon: DollarSign },
              { id: 'activity', name: t('customers.activity'), icon: Calendar }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center space-x-2 py-4 border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-green-500 text-green-600 font-semibold'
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.codeRequired')}</label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="KH-001"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.typeRequired')}</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="INDIVIDUAL">Cá nhân</option>
                    <option value="BUSINESS">Doanh nghiệp</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.nameRequired')}</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  placeholder="Nguyễn Văn An"
                />
              </div>

              {formData.type === 'BUSINESS' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tên pháp lý</label>
                  <input
                    type="text"
                    value={formData.legalName}
                    onChange={(e) => setFormData({ ...formData, legalName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="CÔNG TY TNHH ABC"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.taxId')}</label>
                  <input
                    type="text"
                    value={formData.taxId}
                    onChange={(e) => setFormData({ ...formData, taxId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.birthday')}</label>
                  <input
                    type="date"
                    value={formData.birthday}
                    onChange={(e) => setFormData({ ...formData, birthday: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">{t('customers.contactInfo')}</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.phoneRequired')}</label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.email')}</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.city')}</label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Nguồn</label>
                    <select
                      value={formData.source}
                      onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    >
                      <option value="WEBSITE">Website</option>
                      <option value="POS">POS</option>
                      <option value="SHOPEE">Shopee</option>
                      <option value="LAZADA">Lazada</option>
                      <option value="TIKTOK">TikTok</option>
                      <option value="REFERRAL">Giới thiệu</option>
                    </select>
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.address')}</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">{t('customers.classificationFinance')}</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.tier')}</label>
                    <select
                      value={formData.tier}
                      onChange={(e) => setFormData({ ...formData, tier: e.target.value as any })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    >
                      <option value="NEW">Mới</option>
                      <option value="REGULAR">Thường</option>
                      <option value="VIP">VIP</option>
                      <option value="WHOLESALE">Sỉ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.creditLimit')}</label>
                    <input
                      type="number"
                      value={formData.creditLimit}
                      onChange={(e) => setFormData({ ...formData, creditLimit: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.paymentTerms')}</label>
                    <select
                      value={formData.paymentTerms}
                      onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    >
                      <option value="COD">COD</option>
                      <option value="NET30">NET30</option>
                      <option value="NET60">NET60</option>
                      <option value="Thoả thuận">Thoả thuận</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.status')}</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    >
                      <option value="ACTIVE">Đang hoạt động</option>
                      <option value="INACTIVE">Ngừng hoạt động</option>
                      <option value="BLOCKED">Đã chặn</option>
                    </select>
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('customers.notes')}</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
              </div>
            </form>
          )}

          {activeTab === 'orders' && customer && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">{customer.orderCount || 0}</div>
                  <div className="text-sm text-gray-500">Đơn hàng</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {customer.totalSpent ? `₫${(customer.totalSpent / 1000000).toFixed(1)}M` : '—'}
                  </div>
                  <div className="text-sm text-gray-500">Tổng chi tiêu</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {customer.avgOrderValue ? `₫${(customer.avgOrderValue / 1000000).toFixed(1)}M` : '—'}
                  </div>
                  <div className="text-sm text-gray-500">TB đơn hàng</div>
                </div>
              </div>
              <div className="text-center text-gray-500 py-8">
                <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>Chưa có dữ liệu đơn hàng</p>
              </div>
            </div>
          )}

          {activeTab === 'debt' && customer && (
            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-gray-700">Nợ hiện tại</span>
                  <span className="text-xl font-bold text-red-600">
                    ₫{((customer.outstandingDebt || 0) / 1000000).toFixed(1)}M
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Hạn thanh toán</span>
                    <span className="font-medium text-gray-900">30 ngày</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Lịch sử thanh toán</span>
                    <span className="font-medium text-green-600">98% đúng hạn</span>
                  </div>
                </div>
              </div>
              <div className="text-center text-gray-500 py-8">
                <DollarSign className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>Chưa có dữ liệu lịch sử công nợ chi tiết</p>
              </div>
            </div>
          )}

          {activeTab === 'activity' && customer && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <div className="flex items-center space-x-2 mb-2">
                    <TrendingUp className="w-5 h-5 text-blue-600" />
                    <h4 className="text-sm font-medium text-blue-900">Tần suất mua hàng</h4>
                  </div>
                  <div className="text-2xl font-bold text-blue-900">
                    {customer.orderCount ? `${Math.round(customer.orderCount / 6)}/tháng` : '—'}
                  </div>
                  <div className="text-sm text-blue-700">Trung bình 6 tháng</div>
                </div>
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="flex items-center space-x-2 mb-2">
                    <Clock className="w-5 h-5 text-green-600" />
                    <h4 className="text-sm font-medium text-green-900">Lần cuối</h4>
                  </div>
                  <div className="text-2xl font-bold text-green-900">
                    {customer.lastOrderDate || '—'}
                  </div>
                  <div className="text-sm text-green-700">Ngày mua gần nhất</div>
                </div>
              </div>
              <div className="text-center text-gray-500 py-8">
                <BarChart3 className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>Chưa có dữ liệu hoạt động chi tiết</p>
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
            <span className="text-sm font-medium">{t('customers.cancel')}</span>
          </button>
          <button
            onClick={handleSubmit}
            className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            <Save className="w-4 h-4" />
            <span className="text-sm font-medium">{t('customers.save')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
