import React, { useState, useEffect, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { 
  Search, 
  Users, 
  Building2, 
  User, 
  Plus,
  X,
  Loader2,
  CheckCircle,
  AlertTriangle,
  Phone,
  Mail,
  MapPin,
  FileText,
  Edit
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

// Types
export interface Customer {
  id: string;
  type: 'company' | 'branch' | 'individual';
  code: string;
  name: string;
  taxId?: string;
  addresses: {
    billing: {
      line1?: string;
      city?: string;
      postal?: string;
      country?: string;
    };
    shipping: {
      line1?: string;
      city?: string;
      postal?: string;
      country?: string;
    };
  };
  contacts: Array<{
    name: string;
    phone?: string;
    email?: string;
    role: 'primary' | 'billing' | 'technical';
  }>;
  paymentTerms?: string;
  status: 'active' | 'low_credit' | 'suspended' | 'terminated';
  orgId: string;
  createdBy?: string;
  createdAt?: any;
  updatedBy?: string;
  updatedAt?: any;
}

export interface CustomerSelectorProps {
  selectedCustomer?: Customer | null;
  onCustomerSelect: (customer: Customer | null) => void;
  className?: string;
  disabled?: boolean;
  allowCreate?: boolean;
  showStatus?: boolean;
}

// Status badge component
function CustomerStatusBadge({ status }: { status: Customer['status'] }) {
  const getStatusConfig = () => {
    switch (status) {
      case 'active':
        return {
          label: 'Hoạt động',
          color: 'text-green-700',
          bgColor: 'bg-green-100',
          icon: <CheckCircle className="h-3 w-3" />
        };
      case 'low_credit':
        return {
          label: 'Hạn mức tín dụng',
          color: 'text-orange-700',
          bgColor: 'bg-orange-100',
          icon: <AlertTriangle className="h-3 w-3" />
        };
      case 'suspended':
        return {
          label: 'Tạm dừng',
          color: 'text-red-700',
          bgColor: 'bg-red-100',
          icon: <X className="h-3 w-3" />
        };
      case 'terminated':
        return {
          label: 'Đã chấm dứt',
          color: 'text-gray-700',
          bgColor: 'bg-gray-100',
          icon: <X className="h-3 w-3" />
        };
      default:
        return {
          label: 'Không rõ',
          color: 'text-gray-600',
          bgColor: 'bg-gray-100',
          icon: <AlertTriangle className="h-3 w-3" />
        };
    }
  };

  const config = getStatusConfig();

  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium",
      config.bgColor,
      config.color
    )}>
      {config.icon}
      {config.label}
    </span>
  );
}

// Type badge component
function CustomerTypeBadge({ type }: { type: Customer['type'] }) {
  const getTypeConfig = () => {
    switch (type) {
      case 'company':
        return {
          label: 'Công ty',
          icon: <Building2 className="h-3 w-3" />,
          color: 'text-blue-700',
          bgColor: 'bg-blue-100'
        };
      case 'branch':
        return {
          label: 'Chi nhánh',
          icon: <Building2 className="h-3 w-3" />,
          color: 'text-purple-700',
          bgColor: 'bg-purple-100'
        };
      case 'individual':
        return {
          label: 'Cá nhân',
          icon: <User className="h-3 w-3" />,
          color: 'text-green-700',
          bgColor: 'bg-green-100'
        };
      default:
        return {
          label: 'Không rõ',
          icon: <User className="h-3 w-3" />,
          color: 'text-gray-600',
          bgColor: 'bg-gray-100'
        };
    }
  };

  const config = getTypeConfig();

  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium",
      config.bgColor,
      config.color
    )}>
      {config.icon}
      {config.label}
    </span>
  );
}

export default function CustomerSelector({
  selectedCustomer,
  onCustomerSelect,
  className,
  disabled = false,
  allowCreate = true,
  showStatus = true
}: CustomerSelectorProps) {
  const { currentOrgId, role } = useAuth();
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Customer[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Check if user can create/edit customers
  const canManageCustomers = ['owner', 'admin', 'sales'].includes(role || '');

  // Search customers with debounce
  const searchCustomers = useCallback(async (query: string) => {
    if (!currentOrgId || !query || query.length < 2) {
      setSuggestions([]);
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      // In a real implementation, this would call Firestore or a Cloud Function
      // For now, we'll simulate with mock data
      const mockCustomers: Customer[] = [
        {
          id: 'cust_001',
          type: 'company',
          code: 'KH001',
          name: 'Công ty ABC',
          taxId: '0102030405',
          addresses: {
            billing: { line1: '123 Nguyễn Huệ, Q.1', city: 'TP.HCM', postal: '700000', country: 'VN' },
            shipping: { line1: '123 Nguyễn Huệ, Q.1', city: 'TP.HCM', postal: '700000', country: 'VN' }
          },
          contacts: [
            { name: 'Nguyễn Văn A', phone: '0901234567', email: 'a@abc.com', role: 'primary' }
          ],
          paymentTerms: 'Net30',
          status: 'active',
          orgId: currentOrgId
        },
        {
          id: 'cust_002',
          type: 'individual',
          code: 'KH002',
          name: 'Trần Thị B',
          addresses: {
            billing: { line1: '456 Lê Lợi, Q.3', city: 'TP.HCM', postal: '700000', country: 'VN' },
            shipping: { line1: '456 Lê Lợi, Q.3', city: 'TP.HCM', postal: '700000', country: 'VN' }
          },
          contacts: [
            { name: 'Trần Thị B', phone: '0912345678', email: 'b@email.com', role: 'primary' }
          ],
          paymentTerms: 'COD',
          status: 'active',
          orgId: currentOrgId
        }
      ];

      // Filter mock data based on query
      const filtered = mockCustomers.filter(customer => 
        customer.name.toLowerCase().includes(query.toLowerCase()) ||
        customer.code.toLowerCase().includes(query.toLowerCase()) ||
        customer.contacts.some(contact => 
          contact.phone?.includes(query) ||
          contact.email?.toLowerCase().includes(query.toLowerCase())
        )
      ).slice(0, 10);

      setSuggestions(filtered);
    } catch (err) {
      console.error('Error searching customers:', err);
      setError('Không thể tải danh sách khách hàng. Vui lòng thử lại.');
    } finally {
      setIsSearching(false);
    }
  }, [currentOrgId]);

  // Debounced search
  const debouncedSearch = useCallback((query: string) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    
    debounceRef.current = setTimeout(() => {
      searchCustomers(query);
    }, 300);
  }, [searchCustomers]);

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    setIsOpen(true);
    setHighlightedIndex(-1);
    
    if (value) {
      debouncedSearch(value);
    } else {
      setSuggestions([]);
    }
  };

  // Handle customer selection
  const handleSelectCustomer = (customer: Customer) => {
    setInputValue(customer.name);
    setIsOpen(false);
    setHighlightedIndex(-1);
    setSuggestions([]);
    onCustomerSelect(customer);
  };

  // Handle clear selection
  const handleClearSelection = () => {
    setInputValue('');
    setSuggestions([]);
    onCustomerSelect(null);
    inputRef.current?.focus();
  };

  // Handle input focus
  const handleInputFocus = () => {
    if (inputValue) {
      setIsOpen(true);
      debouncedSearch(inputValue);
    }
  };

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isOpen || !inputRef.current) return;

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          setHighlightedIndex(prev => {
            const maxIndex = suggestions.length - 1;
            return prev < maxIndex ? prev + 1 : 0;
          });
          break;
        case 'ArrowUp':
          event.preventDefault();
          setHighlightedIndex(prev => {
            const maxIndex = suggestions.length - 1;
            return prev > 0 ? prev - 1 : maxIndex;
          });
          break;
        case 'Enter':
          event.preventDefault();
          if (highlightedIndex >= 0) {
            const customer = suggestions[highlightedIndex];
            if (customer) {
              handleSelectCustomer(customer);
            }
          }
          break;
        case 'Escape':
          event.preventDefault();
          setIsOpen(false);
          setHighlightedIndex(-1);
          inputRef.current.blur();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, highlightedIndex, suggestions]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update input when selected customer changes from parent
  useEffect(() => {
    if (selectedCustomer) {
      setInputValue(selectedCustomer.name);
    } else {
      setInputValue('');
    }
  }, [selectedCustomer]);

  return (
    <>
      <div className={cn("relative", className)} ref={dropdownRef}>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            {isSearching ? (
              <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
            ) : (
              <Search className="h-4 w-4 text-gray-400" />
            )}
          </div>
          
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            placeholder="Chọn khách hàng (tùy chọn) — nhập tên, mã, hoặc mã số thuế…"
            disabled={disabled}
            className={cn(
              "w-full pl-10 pr-20 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500",
              "bg-white text-sm placeholder-gray-500",
              disabled && "bg-gray-50 cursor-not-allowed"
            )}
          />
          
          <div className="absolute inset-y-0 right-0 flex items-center">
            {inputValue && (
              <button
                type="button"
                onClick={handleClearSelection}
                className="p-1 mr-1 text-gray-400 hover:text-gray-600"
                title="Xóa lựa chọn"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            
            {allowCreate && canManageCustomers && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="p-2 text-gray-400 hover:text-gray-600 border-l border-gray-300"
                title="Tạo khách hàng mới"
              >
                <Plus className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Selected Customer Info */}
        {selectedCustomer && (
          <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <p className="text-sm font-medium text-blue-900">{selectedCustomer.name}</p>
                  <CustomerTypeBadge type={selectedCustomer.type} />
                  {showStatus && <CustomerStatusBadge status={selectedCustomer.status} />}
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1 text-xs text-blue-700">
                  <span><strong>Mã khách:</strong> {selectedCustomer.code}</span>
                  {selectedCustomer.taxId && <span><strong>Mã số thuế:</strong> {selectedCustomer.taxId}</span>}
                  <span><strong>Địa chỉ giao:</strong> {selectedCustomer.addresses.shipping.line1}, {selectedCustomer.addresses.shipping.city}</span>
                  <span><strong>Địa chỉ thanh toán:</strong> {selectedCustomer.addresses.billing.line1}, {selectedCustomer.addresses.billing.city}</span>
                  {selectedCustomer.paymentTerms && <span><strong>Điều khoản TT:</strong> {selectedCustomer.paymentTerms}</span>}
                  {selectedCustomer.contacts.length > 0 && (
                    <span><strong>Liên hệ:</strong> {selectedCustomer.contacts[0].name} · {selectedCustomer.contacts[0].phone} · {selectedCustomer.contacts[0].email}</span>
                  )}
                </div>
              </div>
              
              {canManageCustomers && (
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="p-2 text-blue-600 hover:text-blue-700 border border-blue-300 rounded-lg"
                  title="Chỉnh sửa thông tin"
                >
                  <Edit className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center">
              <AlertTriangle className="h-4 w-4 text-red-600 mr-2" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        )}

        {/* Suggestions Dropdown */}
        {isOpen && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-80 overflow-auto">
            {suggestions.length > 0 ? (
              <div className="p-1">
                {suggestions.map((customer, index) => (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => handleSelectCustomer(customer)}
                    className={cn(
                      "w-full px-3 py-2 text-left hover:bg-gray-50 rounded-md transition-colors",
                      highlightedIndex === index && "bg-blue-50 border-l-2 border-blue-500"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {customer.name}
                          </p>
                          <CustomerTypeBadge type={customer.type} />
                          {showStatus && <CustomerStatusBadge status={customer.status} />}
                        </div>
                        <p className="text-xs text-gray-500">
                          <strong>{customer.code}</strong>
                          {customer.contacts.length > 0 && (
                            <span className="ml-2">
                              · {customer.contacts[0].name} · {customer.contacts[0].phone} · {customer.contacts[0].email}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : !isSearching ? (
              <div className="p-4 text-center">
                <Users className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-500 mb-2">Không tìm thấy khách hàng phù hợp</p>
                {allowCreate && canManageCustomers && (
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(true)}
                    className="inline-flex items-center text-sm text-blue-600 hover:text-blue-700 font-medium"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Tạo khách hàng mới
                  </button>
                )}
              </div>
            ) : (
              <div className="p-4 text-center">
                <Loader2 className="h-6 w-6 text-gray-400 animate-spin mx-auto" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Customer Create/Edit Modal will be rendered here */}
      {showCreateModal && (
        <CustomerModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSave={handleSelectCustomer}
          editCustomer={selectedCustomer}
          orgId={currentOrgId || ''}
        />
      )}
    </>
  );
}

// Customer Create/Edit Modal Component
interface CustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (customer: Customer) => void;
  editCustomer?: Customer | null;
  orgId: string;
}

function CustomerModal({ isOpen, onClose, onSave, editCustomer, orgId }: CustomerModalProps) {
  const [formData, setFormData] = useState({
    type: 'individual' as Customer['type'],
    code: '',
    name: '',
    taxId: '',
    billingLine1: '',
    billingCity: '',
    billingPostal: '',
    shippingLine1: '',
    shippingCity: '',
    shippingPostal: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    paymentTerms: '',
    notes: '',
    active: true
  });
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Initialize form with edit customer data
  useEffect(() => {
    if (editCustomer) {
      setFormData({
        type: editCustomer.type,
        code: editCustomer.code,
        name: editCustomer.name,
        taxId: editCustomer.taxId || '',
        billingLine1: editCustomer.addresses.billing.line1 || '',
        billingCity: editCustomer.addresses.billing.city || '',
        billingPostal: editCustomer.addresses.billing.postal || '',
        shippingLine1: editCustomer.addresses.shipping.line1 || '',
        shippingCity: editCustomer.addresses.shipping.city || '',
        shippingPostal: editCustomer.addresses.shipping.postal || '',
        contactName: editCustomer.contacts[0]?.name || '',
        contactPhone: editCustomer.contacts[0]?.phone || '',
        contactEmail: editCustomer.contacts[0]?.email || '',
        paymentTerms: editCustomer.paymentTerms || '',
        notes: '',
        active: editCustomer.status === 'active'
      });
    } else {
      // Reset form for new customer
      setFormData({
        type: 'individual',
        code: '',
        name: '',
        taxId: '',
        billingLine1: '',
        billingCity: '',
        billingPostal: '',
        shippingLine1: '',
        shippingCity: '',
        shippingPostal: '',
        contactName: '',
        contactPhone: '',
        contactEmail: '',
        paymentTerms: '',
        notes: '',
        active: true
      });
    }
    setErrors({});
  }, [editCustomer, isOpen]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Tên khách hàng là bắt buộc';
    }

    if (!formData.code.trim()) {
      newErrors.code = 'Mã khách hàng là bắt buộc';
    }

    if (formData.type === 'company' && !formData.taxId.trim()) {
      newErrors.taxId = 'Mã số thuế là bắt buộc đối với khách hàng công ty';
    }

    if (formData.taxId && !/^\d{10}$/.test(formData.taxId)) {
      newErrors.taxId = 'Mã số thuế phải có 10 chữ số';
    }

    if (!formData.contactPhone.trim()) {
      newErrors.contactPhone = 'Số điện thoại là bắt buộc';
    }

    if (formData.contactPhone && !/^(0[3-9]\d{8,9})$/.test(formData.contactPhone)) {
      newErrors.contactPhone = 'Số điện thoại không hợp lệ';
    }

    if (formData.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.contactEmail)) {
      newErrors.contactEmail = 'Email không hợp lệ';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSaving(true);

    try {
      // In a real implementation, this would call a Cloud Function
      // For now, we'll simulate the save operation
      const customer: Customer = {
        id: editCustomer?.id || `cust_${Date.now()}`,
        type: formData.type,
        code: formData.code,
        name: formData.name,
        taxId: formData.taxId || undefined,
        addresses: {
          billing: {
            line1: formData.billingLine1,
            city: formData.billingCity,
            postal: formData.billingPostal,
            country: 'VN'
          },
          shipping: {
            line1: formData.shippingLine1 || formData.billingLine1,
            city: formData.shippingCity || formData.billingCity,
            postal: formData.shippingPostal || formData.billingPostal,
            country: 'VN'
          }
        },
        contacts: [
          {
            name: formData.contactName,
            phone: formData.contactPhone,
            email: formData.contactEmail,
            role: 'primary'
          }
        ],
        paymentTerms: formData.paymentTerms || undefined,
        status: formData.active ? 'active' : 'suspended',
        orgId,
        createdBy: editCustomer?.createdBy,
        createdAt: editCustomer?.createdAt,
        updatedBy: 'current-user-id', // Would come from auth context
        updatedAt: new Date()
      };

      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000));

      onSave(customer);
      onClose();
    } catch (error) {
      console.error('Error saving customer:', error);
      setErrors({ submit: 'Không thể lưu thông tin khách hàng. Vui lòng thử lại.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        <div className="fixed inset-0 transition-opacity" onClick={onClose}>
          <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
        </div>

        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
          <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">
                {editCustomer ? 'Chỉnh sửa khách hàng' : 'Tạo khách hàng mới'}
              </h3>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Customer Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Loại khách hàng</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'company', label: 'Công ty' },
                    { value: 'branch', label: 'Chi nhánh' },
                    { value: 'individual', label: 'Cá nhân' }
                  ].map(type => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => handleInputChange('type', type.value)}
                      className={cn(
                        "px-3 py-2 text-sm rounded-md border transition-colors",
                        formData.type === type.value
                          ? "bg-blue-100 text-blue-700 border-blue-300"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      )}
                    >
                      {type.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Customer Code */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mã khách hàng *</label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => handleInputChange('code', e.target.value)}
                    className={cn(
                      "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500",
                      errors.code && "border-red-300"
                    )}
                  />
                  {errors.code && <p className="text-xs text-red-600 mt-1">{errors.code}</p>}
                </div>

                {/* Customer Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tên khách hàng *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    className={cn(
                      "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500",
                      errors.name && "border-red-300"
                    )}
                  />
                  {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
                </div>

                {/* Tax ID (for companies) */}
                {formData.type === 'company' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Mã số thuế *</label>
                    <input
                      type="text"
                      value={formData.taxId}
                      onChange={(e) => handleInputChange('taxId', e.target.value)}
                      className={cn(
                        "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500",
                        errors.taxId && "border-red-300"
                      )}
                    />
                    {errors.taxId && <p className="text-xs text-red-600 mt-1">{errors.taxId}</p>}
                  </div>
                )}

                {/* Payment Terms */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Điều khoản thanh toán</label>
                  <select
                    value={formData.paymentTerms}
                    onChange={(e) => handleInputChange('paymentTerms', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Chọn điều khoản</option>
                    <option value="COD">COD</option>
                    <option value="Net15">Net 15</option>
                    <option value="Net30">Net 30</option>
                    <option value="Net60">Net 60</option>
                  </select>
                </div>
              </div>

              {/* Addresses */}
              <div className="space-y-4">
                <h4 className="text-sm font-medium text-gray-900">Địa chỉ</h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Billing Address */}
                  <div>
                    <h5 className="text-sm font-medium text-gray-700 mb-2">Địa chỉ thanh toán</h5>
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="Địa chỉ dòng 1"
                        value={formData.billingLine1}
                        onChange={(e) => handleInputChange('billingLine1', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Thành phố"
                          value={formData.billingCity}
                          onChange={(e) => handleInputChange('billingCity', e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                        />
                        <input
                          type="text"
                          placeholder="Mã bưu chính"
                          value={formData.billingPostal}
                          onChange={(e) => handleInputChange('billingPostal', e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Shipping Address */}
                  <div>
                    <h5 className="text-sm font-medium text-gray-700 mb-2">Địa chỉ giao hàng</h5>
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="Địa chỉ dòng 1"
                        value={formData.shippingLine1}
                        onChange={(e) => handleInputChange('shippingLine1', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Thành phố"
                          value={formData.shippingCity}
                          onChange={(e) => handleInputChange('shippingCity', e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                        />
                        <input
                          type="text"
                          placeholder="Mã bưu chính"
                          value={formData.shippingPostal}
                          onChange={(e) => handleInputChange('shippingPostal', e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div className="space-y-4">
                <h4 className="text-sm font-medium text-gray-900">Thông tin liên hệ</h4>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tên liên hệ *</label>
                    <input
                      type="text"
                      value={formData.contactName}
                      onChange={(e) => handleInputChange('contactName', e.target.value)}
                      className={cn(
                        "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500",
                        errors.contactName && "border-red-300"
                      )}
                    />
                    {errors.contactName && <p className="text-xs text-red-600 mt-1">{errors.contactName}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Số điện thoại *</label>
                    <input
                      type="tel"
                      value={formData.contactPhone}
                      onChange={(e) => handleInputChange('contactPhone', e.target.value)}
                      className={cn(
                        "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500",
                        errors.contactPhone && "border-red-300"
                      )}
                    />
                    {errors.contactPhone && <p className="text-xs text-red-600 mt-1">{errors.contactPhone}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.contactEmail}
                      onChange={(e) => handleInputChange('contactEmail', e.target.value)}
                      className={cn(
                        "w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500",
                        errors.contactEmail && "border-red-300"
                      )}
                    />
                    {errors.contactEmail && <p className="text-xs text-red-600 mt-1">{errors.contactEmail}</p>}
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú</label>
                <textarea
                  rows={3}
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ghi chú về khách hàng..."
                />
              </div>

              {/* Active Status */}
              <div>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.active}
                    onChange={(e) => handleInputChange('active', e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Khách hàng đang hoạt động</span>
                </label>
              </div>

              {/* Error Message */}
              {errors.submit && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                  <div className="flex items-center">
                    <AlertTriangle className="h-4 w-4 text-red-600 mr-2" />
                    <p className="text-sm text-red-800">{errors.submit}</p>
                  </div>
                </div>
              )}

              {/* Form Actions */}
              <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Đang lưu...
                    </>
                  ) : (
                    editCustomer ? 'Cập nhật' : 'Tạo khách hàng'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
