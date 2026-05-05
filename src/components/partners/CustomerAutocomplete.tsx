import React, { useState, useEffect, useRef } from 'react';
import { useCustomers } from '../../lib/useCustomers';
import { useAuth } from '../../contexts/AuthContext';
import { User, Building, Search, X, Plus, Crown, Star, Shield } from 'lucide-react';
import { cn } from '../../lib/cn';

interface CustomerAutocompleteProps {
  value?: string;
  onChange?: (value: string | null) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  filterByType?: 'INDIVIDUAL' | 'BUSINESS';
}

export default function CustomerAutocomplete({
  value,
  onChange,
  placeholder = 'Chọn hoặc nhập mới KH',
  className,
  disabled = false,
  filterByType
}: CustomerAutocompleteProps) {
  const { currentOrgId } = useAuth();
  const { customers, search } = useCustomers(currentOrgId);
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) {
      const customer = customers.find(c => c.code === value);
      setInputValue(customer ? `${customer.code} - ${customer.name}` : value);
    }
  }, [value, customers]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    
    if (value.length > 0) {
      let results = search(value, 10);
      if (filterByType) {
        results = results.filter(c => c.type === filterByType);
      }
      setSuggestions(results);
      setIsOpen(true);
    } else {
      setSuggestions([]);
      setIsOpen(false);
    }
  };

  const handleSelect = (customer: any) => {
    setInputValue(`${customer.code} - ${customer.name}`);
    onChange?.(customer.code);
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
    } else if (e.key === 'Enter' && inputValue && suggestions.length === 0) {
      onChange?.(inputValue);
      setIsOpen(false);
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

  const getTypeIcon = (type: string) => {
    return type === 'BUSINESS' ? <Building className="w-3 h-3" /> : <User className="w-3 h-3" />;
  };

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
            'w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500',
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

      {isOpen && suggestions.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {suggestions.map((customer) => (
            <button
              key={customer.id}
              onClick={() => handleSelect(customer)}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-3"
            >
              <div className={`p-1.5 rounded-lg ${customer.type === 'BUSINESS' ? 'bg-blue-50' : 'bg-green-50'}`}>
                {getTypeIcon(customer.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="font-medium text-gray-900">{customer.code}</span>
                  <span className="text-sm text-gray-600 truncate">{customer.name}</span>
                  {getTierIcon(customer.tier)}
                </div>
                <div className="flex items-center space-x-2 mt-0.5">
                  <span className="text-xs text-gray-500">{customer.phone}</span>
                  {customer.outstandingDebt && customer.outstandingDebt > 0 && (
                    <span className="text-xs text-red-600 font-medium">
                      Nợ ₫{(customer.outstandingDebt / 1000000).toFixed(1)}M
                    </span>
                  )}
                </div>
              </div>
              {customer.status !== 'ACTIVE' && (
                <span className={cn(
                  'px-2 py-0.5 text-xs font-medium rounded-full',
                  customer.status === 'INACTIVE' ? 'bg-gray-100 text-gray-700' : 'bg-red-100 text-red-700'
                )}>
                  {customer.status === 'INACTIVE' ? 'Ngừng' : 'Chặn'}
                </span>
              )}
            </button>
          ))}
          {inputValue && !suggestions.some(c => 
            c.code.toLowerCase() === inputValue.toLowerCase() ||
            c.name.toLowerCase().includes(inputValue.toLowerCase())
          ) && (
            <button
              onClick={() => { onChange?.(inputValue); setIsOpen(false); }}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-3 border-t border-gray-200"
            >
              <Plus className="w-4 h-4 text-green-600 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm text-gray-900">
                  Tạo mới: <span className="font-medium">{inputValue}</span>
                </div>
              </div>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
