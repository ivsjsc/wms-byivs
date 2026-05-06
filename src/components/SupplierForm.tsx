import React, { useState } from 'react';
import { useLang } from '../../contexts/LangContext';

interface SupplierFormData {
  // Basic Information
  code: string;
  name: string;
  legalName: string;
  taxCode: string;
  productGroups: string[];
  
  // Contact Information
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  
  // Financial Information
  bank: string;
  accountNumber: string;
  paymentTerms: string;
  creditLimit: number;
  
  // Evaluation & Status
  rating: number;
  status: string;
  notes: string;
}

interface SupplierFormProps {
  initialData?: Partial<SupplierFormData>;
  onSave: (data: SupplierFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

/**
 * Comprehensive supplier creation/editing form
 */
export function SupplierForm({ 
  initialData, 
  onSave, 
  onCancel, 
  isLoading = false 
}: SupplierFormProps) {
  const { t } = useLang();
  const [activeTab, setActiveTab] = useState<'info' | 'history' | 'products' | 'analysis'>('info');
  
  const [formData, setFormData] = useState<SupplierFormData>({
    code: initialData?.code || '',
    name: initialData?.name || '',
    legalName: initialData?.legalName || '',
    taxCode: initialData?.taxCode || '',
    productGroups: initialData?.productGroups || [],
    contactPerson: initialData?.contactPerson || '',
    phone: initialData?.phone || '',
    email: initialData?.email || '',
    city: initialData?.city || '',
    address: initialData?.address || '',
    bank: initialData?.bank || '',
    accountNumber: initialData?.accountNumber || '',
    paymentTerms: initialData?.paymentTerms || 'NET30',
    creditLimit: initialData?.creditLimit || 0,
    rating: initialData?.rating || 0,
    status: initialData?.status || 'active',
    notes: initialData?.notes || '',
  });

  const handleInputChange = (field: keyof SupplierFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const tabs = [
    { id: 'info', label: 'Thông tin', langKey: 'supplier.info' },
    { id: 'history', label: 'Lịch sử giao dịch', langKey: 'supplier.transactionHistory' },
    { id: 'products', label: 'Sản phẩm', langKey: 'supplier.products' },
    { id: 'analysis', label: 'Phân tích', langKey: 'supplier.analysis' },
  ];

  const productGroups = [
    'Thực phẩm & Đồ uống',
    'Điện tử & Công nghệ',
    'Quần áo & Vải',
    'Nhà cửa & Nội thất',
    'Sức khỏe & Làm đẹp',
    'Thể thao & Dạo chơi',
    'Sách & Văn phòng phẩm',
    'Ô tô & Phụ tùng',
    'Khác'
  ];

  const paymentTerms = [
    { value: 'COD', label: 'COD' },
    { value: 'NET7', label: 'NET 7' },
    { value: 'NET15', label: 'NET 15' },
    { value: 'NET30', label: 'NET 30' },
    { value: 'NET60', label: 'NET 60' },
    { value: 'NET90', label: 'NET 90' },
  ];

  const statuses = [
    { value: 'active', label: 'Đang hợp tác', color: 'green' },
    { value: 'inactive', label: 'Ngừng hợp tác', color: 'red' },
    { value: 'pending', label: 'Chờ xét duyệt', color: 'yellow' },
  ];

  return (
    <div className="max-w-6xl mx-auto bg-white rounded-lg shadow-lg">
      {/* Header */}
      <div className="border-b border-gray-200">
        <div className="px-6 py-4">
          <h1 className="text-2xl font-bold text-gray-900" data-lang-key="supplier.addNew">
            Thêm Nhà Cung Cấp Mới
          </h1>
        </div>
        
        {/* Tabs */}
        <div className="px-6">
          <nav className="flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
                data-lang-key={tab.langKey}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6">
        {/* Information Tab */}
        {activeTab === 'info' && (
          <div className="space-y-8">
            {/* Basic Information */}
            <section>
              <h2 className="text-lg font-semibold text-gray-900 mb-4" data-lang-key="supplier.basicInfo">
                Thông tin
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <span data-lang-key="supplier_code">{t('supplier.code')}</span>
                    <span className="text-red-500 ml-1">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => handleInputChange('code', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={t('supplier.codePlaceholder')}
                    data-lang-key="supplier.codePlaceholder"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <span data-lang-key="supplier_name">{t('supplier.name')}</span>
                    <span className="text-red-500 ml-1">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={t('supplier.namePlaceholder')}
                    data-lang-key="supplier.namePlaceholder"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier_legal_name">{t('supplier.legalName')}</label>
                  <input
                    type="text"
                    value={formData.legalName}
                    onChange={(e) => handleInputChange('legalName', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={t('supplier.legalNamePlaceholder')}
                    data-lang-key="supplier.legalNamePlaceholder"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.taxCode">
                    Mã số thuế
                  </label>
                  <input
                    type="text"
                    value={formData.taxCode}
                    onChange={(e) => handleInputChange('taxCode', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="0101234567"
                    data-lang-key="supplier.taxCodePlaceholder"
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.productGroups">
                    Nhóm hàng
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {productGroups.map((group) => (
                      <label key={group} className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={formData.productGroups.includes(group)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              handleInputChange('productGroups', [...formData.productGroups, group]);
                            } else {
                              handleInputChange('productGroups', formData.productGroups.filter(g => g !== group));
                            }
                          }}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-700">{group}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Contact Information */}
            <section>
              <h2 className="text-lg font-semibold text-gray-900 mb-4" data-lang-key="supplier.contactInfo">
                Thông tin liên hệ
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.contactPerson">
                    Người liên hệ
                  </label>
                  <input
                    type="text"
                    value={formData.contactPerson}
                    onChange={(e) => handleInputChange('contactPerson', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Nguyễn Văn A"
                    data-lang-key="supplier.contactPersonPlaceholder"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.phone">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="09xxxxxxxx"
                    data-lang-key="supplier.phonePlaceholder"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.email">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="contact@company.com"
                    data-lang-key="supplier.emailPlaceholder"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.city">
                    Thành phố
                  </label>
                  <select
                    value={formData.city}
                    onChange={(e) => handleInputChange('city', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    data-lang-key="supplier.selectCity"
                  >
                    <option value="">Chọn thành phố...</option>
                    <option value="hanoi">Hà Nội</option>
                    <option value="hcmc">TP. Hồ Chí Minh</option>
                    <option value="danang">Đà Nẵng</option>
                    <option value="haiphong">Hải Phòng</option>
                    <option value="cantho">Cần Thơ</option>
                  </select>
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.address">
                    Địa chỉ
                  </label>
                  <textarea
                    value={formData.address}
                    onChange={(e) => handleInputChange('address', e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="123 Đường ABC, Quận XYZ, Thành phố"
                    data-lang-key="supplier.addressPlaceholder"
                  />
                </div>
              </div>
            </section>

            {/* Financial Information */}
            <section>
              <h2 className="text-lg font-semibold text-gray-900 mb-4" data-lang-key="supplier.financialInfo">
                Thông tin tài chính
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.bank">
                    Ngân hàng
                  </label>
                  <input
                    type="text"
                    value={formData.bank}
                    onChange={(e) => handleInputChange('bank', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Vietcombank"
                    data-lang-key="supplier.bankPlaceholder"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.accountNumber">
                    Số tài khoản
                  </label>
                  <input
                    type="text"
                    value={formData.accountNumber}
                    onChange={(e) => handleInputChange('accountNumber', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="1234567890"
                    data-lang-key="supplier.accountNumberPlaceholder"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.paymentTerms">
                    Điều khoản thanh toán
                  </label>
                  <select
                    value={formData.paymentTerms}
                    onChange={(e) => handleInputChange('paymentTerms', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {paymentTerms.map((term) => (
                      <option key={term.value} value={term.value}>
                        {term.label}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.creditLimit">
                    Hạn mức công nợ
                  </label>
                  <input
                    type="number"
                    value={formData.creditLimit}
                    onChange={(e) => handleInputChange('creditLimit', Number(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                  />
                </div>
              </div>
            </section>

            {/* Evaluation & Status */}
            <section>
              <h2 className="text-lg font-semibold text-gray-900 mb-4" data-lang-key="supplier.evaluationStatus">
                Đánh giá & Trạng thái
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.rating">
                    Xếp hạng
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="range"
                      min="0"
                      max="5"
                      value={formData.rating}
                      onChange={(e) => handleInputChange('rating', Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-sm font-medium text-gray-900 w-8">
                      {formData.rating}
                    </span>
                  </div>
                  <div className="flex space-x-1 mt-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span
                        key={star}
                        className={`text-lg ${star <= formData.rating ? 'text-yellow-400' : 'text-gray-300'}`}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.status">
                    Trạng thái
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => handleInputChange('status', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {statuses.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1" data-lang-key="supplier.notes">
                    Ghi chú
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => handleInputChange('notes', e.target.value)}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Nhập ghi chú về nhà cung cấp..."
                    data-lang-key="supplier.notesPlaceholder"
                  />
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Transaction History Tab */}
        {activeTab === 'history' && (
          <div className="text-center py-12">
            <div className="text-gray-500 mb-4" data-lang-key="supplier.noTransactionHistory">
              Chưa có lịch sử giao dịch
            </div>
            <p className="text-sm text-gray-400" data-lang-key="supplier.transactionHistoryDesc">
              Lịch sử giao dịch sẽ hiển thị sau khi nhà cung cấp được tạo và có giao dịch đầu tiên
            </p>
          </div>
        )}

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div className="text-center py-12">
            <div className="text-gray-500 mb-4" data-lang-key="supplier.noProducts">
              Chưa có sản phẩm
            </div>
            <p className="text-sm text-gray-400" data-lang-key="supplier.productsDesc">
              Sản phẩm từ nhà cung cấp sẽ hiển thị ở đây
            </p>
          </div>
        )}

        {/* Analysis Tab */}
        {activeTab === 'analysis' && (
          <div className="text-center py-12">
            <div className="text-gray-500 mb-4" data-lang-key="supplier.noAnalysis">
              Chưa có dữ liệu phân tích
            </div>
            <p className="text-sm text-gray-400" data-lang-key="supplier.analysisDesc">
              Phân tích hiệu suất nhà cung cấp sẽ hiển thị sau khi có đủ dữ liệu giao dịch
            </p>
          </div>
        )}

        {/* Form Actions */}
        <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200">
          <button
            type="button"
            onClick={onCancel}
            className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            data-lang-key="common.cancel"
            disabled={isLoading}
          >
            Huỷ
          </button>
          <button
            type="submit"
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            data-lang-key="common.save"
            disabled={isLoading}
          >
            {isLoading ? 'Đang lưu...' : 'Lưu'}
          </button>
        </div>
      </form>
    </div>
  );
}
