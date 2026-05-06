import React, { useState, useEffect, useRef } from 'react';
import { useSuppliers } from '../../lib/useSuppliers';
import { useCustomers } from '../../lib/useCustomers';
import { useAuth } from '../../contexts/AuthContext';
import { quickCreateSupplier, type QuickSupplierData } from '../../lib/quickCreate';
import { quickCreateCustomer, type QuickCustomerData } from '../../lib/quickCreate';
import { 
  Building, 
  User, 
  Search, 
  X, 
  Plus, 
  Loader2,
  Truck,
  Users,
  Crown,
  Star,
  Shield
} from 'lucide-react';
import { cn } from '../../lib/cn';

interface PartnerAutocompleteProps {
  value?: string;
  onChange?: (value: string | null) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  /** Filter to show only suppliers, only customers, or both */
  filterType?: 'supplier' | 'customer' | 'both';
  /** When true: only allow selecting existing partners (no free-text creation) */
  strict?: boolean;
}

interface Partner {
  id: string;
  code: string;
  name: string;
  type: 'supplier' | 'customer';
  phone?: string;
  email?: string;
  status?: string;
  tier?: string;
  customerType?: 'INDIVIDUAL' | 'BUSINESS';
  outstandingDebt?: number;
}

export default function PartnerAutocomplete({
  value,
  onChange,
  placeholder = 'Chọn Nhà cung cấp/Khách hàng',
  className,
  disabled = false,
  required = false,
  filterType = 'both',
  strict = false,
}: PartnerAutocompleteProps) {
  const { currentOrgId } = useAuth();
  const { suppliers, search: searchSuppliers } = useSuppliers(currentOrgId);
  const { customers, search: searchCustomers } = useCustomers(currentOrgId);
  
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Partner[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [createMode, setCreateMode] = useState<'supplier' | 'customer'>('supplier');
  
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) {
      const allPartners = getAllPartners();
      const partner = allPartners.find(p => p.code === value);
      if (partner) {
        setInputValue(`${partner.code} - ${partner.name}`);
      } else {
        setInputValue(value);
      }
    }
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getAllPartners = (): Partner[] => {
    const partners: Partner[] = [];
    
    if (filterType !== 'customer') {
      suppliers.forEach(supplier => {
        partners.push({
          id: supplier.id,
          code: supplier.code,
          name: supplier.name,
          type: 'supplier',
          phone: supplier.phone,
          email: supplier.email,
          status: supplier.status
        });
      });
    }
    
    if (filterType !== 'supplier') {
      customers.forEach(customer => {
        partners.push({
          id: customer.id,
          code: customer.code,
          name: customer.name,
          type: 'customer',
          phone: customer.phone,
          email: customer.email,
          status: customer.status,
          tier: customer.tier,
          customerType: customer.type,
          outstandingDebt: customer.outstandingDebt
        });
      });
    }
    
    return partners;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    
    if (value.length > 0) {
      const allPartners = getAllPartners();
      
      // Search in suppliers
      let supplierResults: any[] = [];
      if (filterType !== 'customer') {
        supplierResults = searchSuppliers(value, 5);
      }
      
      // Search in customers
      let customerResults: any[] = [];
      if (filterType !== 'supplier') {
        customerResults = searchCustomers(value, 5);
      }
      
      // Convert to Partner format
      const results: Partner[] = [];
      
      supplierResults.forEach(supplier => {
        results.push({
          id: supplier.id,
          code: supplier.code,
          name: supplier.name,
          type: 'supplier',
          phone: supplier.phone,
          email: supplier.email,
          status: supplier.status
        });
      });
      
      customerResults.forEach(customer => {
        results.push({
          id: customer.id,
          code: customer.code,
          name: customer.name,
          type: 'customer',
          phone: customer.phone,
          email: customer.email,
          status: customer.status,
          tier: customer.tier,
          customerType: customer.type,
          outstandingDebt: customer.outstandingDebt
        });
      });
      
      setSuggestions(results);
      setIsOpen(true);
    } else {
      setSuggestions([]);
      setIsOpen(false);
    }
  };

  const handleSelect = (partner: Partner) => {
    setInputValue(`${partner.code} - ${partner.name}`);
    onChange?.(partner.code);
    setIsOpen(false);
    setSuggestions([]);
  };

  const handleClear = () => {
    setInputValue('');
    onChange?.(null);
    setIsOpen(false);
    setSuggestions([]);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'Enter' && inputValue && suggestions.length === 0 && !strict) {
      onChange?.(inputValue);
      setIsOpen(false);
    }
  };

  const handleCreateSupplier = async () => {
    if (!inputValue || !currentOrgId) return;
    
    setIsCreating(true);
    try {
      const supplierData: QuickSupplierData = {
        code: inputValue.toUpperCase().replace(/\s+/g, '_'),
        name: inputValue,
        orgId: currentOrgId,
        userId: 'system',
        userName: 'Quick Create',
        phone: '',
        email: '',
        address: '',
        taxCode: ''
      };

      const result = await quickCreateSupplier(supplierData);
      if (result.success) {
        // Refresh and select new supplier
        const newSupplierCode = supplierData.code;
        onChange?.(newSupplierCode);
        setIsOpen(false);
        setSuggestions([]);
        setInputValue(`${newSupplierCode} - ${inputValue}`);
      } else {
        alert(`Tạo nhà cung cấp thất bại: ${result.error}`);
      }
    } catch (error) {
      alert('Tạo nhà cung cấp thất bại');
    } finally {
      setIsCreating(false);
    }
  };

  const handleCreateCustomer = async () => {
    if (!inputValue || !currentOrgId) return;
    
    setIsCreating(true);
    try {
      const customerData: QuickCustomerData = {
        code: inputValue.toUpperCase().replace(/\s+/g, '_'),
        name: inputValue,
        orgId: currentOrgId,
        userId: 'system',
        userName: 'Quick Create',
        type: 'INDIVIDUAL',
        tier: 'NEW'
      };

      const result = await quickCreateCustomer(customerData);
      if (result.success) {
        // Refresh and select new customer
        const newCustomerCode = customerData.code;
        onChange?.(newCustomerCode);
        setIsOpen(false);
        setSuggestions([]);
        setInputValue(`${newCustomerCode} - ${inputValue}`);
      } else {
        alert(`Tạo khách hàng thất bại: ${result.error}`);
      }
    } catch (error) {
      alert('Tạo khách hàng thất bại');
    } finally {
      setIsCreating(false);
    }
  };

  const getTierIcon = (tier: string) => {
    switch (tier) {
      case 'VIP': return <Crown className="w-3 h-3 text-yellow-500" />;
      case 'WHOLESALE': return <Building className="w-3 h-3 text-blue-500" />;
      case 'REGULAR': return <Star className="w-3 h-3 text-gray-500" />;
      case 'NEW': return <Shield className="w-3 h-3 text-green-500" />;
      default: return null;
    }
  };

  const getTypeIcon = (type: string, customerType?: string) => {
    if (type === 'supplier') {
      return <Truck className="w-4 h-4 text-blue-600" />;
    }
    return customerType === 'BUSINESS' ? <Building className="w-4 h-4" /> : <User className="w-4 h-4" />;
  };

  const isValid = value && getAllPartners().find(p => p.code === value);

  const hasNoResults = inputValue && suggestions.length === 0;

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className="relative">
        <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => inputValue && setIsOpen(true)}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            'w-full pl-10 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500',
            strict && required && !isValid ? 'border-red-300' : 'border-gray-300',
            disabled && 'bg-gray-50 cursor-not-allowed'
          )}
        />
        {inputValue && (
          <button
            onClick={handleClear}
            className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {/* Suggestions */}
          {suggestions.map((partner) => (
            <button
              key={partner.id}
              onClick={() => handleSelect(partner)}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-3"
            >
              <div className={`p-1.5 rounded-lg ${
                partner.type === 'supplier' ? 'bg-blue-50' : 
                partner.customerType === 'BUSINESS' ? 'bg-blue-50' : 'bg-green-50'
              }`}>
                {getTypeIcon(partner.type, partner.customerType)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="font-medium text-gray-900">{partner.code}</span>
                  <span className="text-sm text-gray-600 truncate">{partner.name}</span>
                  {partner.type === 'customer' && getTierIcon(partner.tier || '')}
                </div>
                <div className="flex items-center space-x-2 mt-0.5">
                  <span className="text-xs text-gray-500">{partner.phone}</span>
                  {partner.type === 'customer' && partner.outstandingDebt && partner.outstandingDebt > 0 && (
                    <span className="text-xs text-red-600 font-medium">
                      Nợ ₫{(partner.outstandingDebt / 1000000).toFixed(1)}M
                    </span>
                  )}
                </div>
              </div>
              {partner.status !== 'ACTIVE' && (
                <span className={cn(
                  'px-2 py-0.5 text-xs font-medium rounded-full',
                  partner.status === 'PAUSED' || partner.status === 'INACTIVE' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
                )}>
                  {partner.status === 'PAUSED' || partner.status === 'INACTIVE' ? 'Tạm dừng' : 'Ngừng'}
                </span>
              )}
            </button>
          ))}

          {/* No results - show create options */}
          {hasNoResults && !strict && (
            <div className="border-t border-gray-200">
              {filterType !== 'customer' && (
                <button
                  onClick={handleCreateSupplier}
                  disabled={isCreating}
                  className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-3 disabled:opacity-50"
                >
                  {isCreating && createMode === 'supplier' ? (
                    <Loader2 className="w-4 h-4 text-blue-600 flex-shrink-0 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-gray-900">
                      {isCreating && createMode === 'supplier' ? 'Đang tạo...' : 'Tạo mới Nhà cung cấp'}
                    </div>
                    <div className="text-xs text-gray-500">
                      {isCreating && createMode === 'supplier' ? '' : inputValue}
                    </div>
                  </div>
                </button>
              )}
              
              {filterType !== 'supplier' && (
                <button
                  onClick={handleCreateCustomer}
                  disabled={isCreating}
                  className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-3 disabled:opacity-50"
                >
                  {isCreating && createMode === 'customer' ? (
                    <Loader2 className="w-4 h-4 text-green-600 flex-shrink-0 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4 text-green-600 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-gray-900">
                      {isCreating && createMode === 'customer' ? 'Đang tạo...' : 'Tạo mới Khách hàng'}
                    </div>
                    <div className="text-xs text-gray-500">
                      {isCreating && createMode === 'customer' ? '' : inputValue}
                    </div>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
