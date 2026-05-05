import React, { useState, useEffect, useRef } from 'react';
import { useSuppliers } from '../../lib/useSuppliers';
import { useAuth } from '../../contexts/AuthContext';
import { Building, Search, X, Plus } from 'lucide-react';
import { cn } from '../../lib/cn';

interface SupplierAutocompleteProps {
  value?: string;
  onChange?: (value: string | null) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /** When true: only allow selecting existing suppliers (no free-text creation) */
  strict?: boolean;
  required?: boolean;
}

export default function SupplierAutocomplete({
  value,
  onChange,
  placeholder = 'Chọn hoặc nhập mới NCC',
  className,
  disabled = false,
  strict = false,
  required = false,
}: SupplierAutocompleteProps) {
  const { currentOrgId } = useAuth();
  const { suppliers, search } = useSuppliers(currentOrgId);
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) {
      const supplier = suppliers.find(s => s.code === value);
      setInputValue(supplier ? `${supplier.code} - ${supplier.name}` : value);
    }
  }, [value, suppliers]);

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
      const results = search(value, 10);
      setSuggestions(results);
      setIsOpen(true);
    } else {
      setSuggestions([]);
      setIsOpen(false);
    }
  };

  const handleSelect = (supplier: any) => {
    setInputValue(`${supplier.code} - ${supplier.name}`);
    onChange?.(supplier.code);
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

  const isValid = value && suppliers.find(s => s.code === value);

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

      {isOpen && suggestions.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {suggestions.map((supplier) => (
            <button
              key={supplier.id}
              onClick={() => handleSelect(supplier)}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-3"
            >
              <Building className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="font-medium text-gray-900">{supplier.code}</span>
                  <span className="text-sm text-gray-600 truncate">{supplier.name}</span>
                </div>
                {supplier.phone && (
                  <div className="text-xs text-gray-500">{supplier.phone}</div>
                )}
              </div>
              {supplier.status !== 'ACTIVE' && (
                <span className={cn(
                  'px-2 py-0.5 text-xs font-medium rounded-full',
                  supplier.status === 'PAUSED' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
                )}>
                  {supplier.status === 'PAUSED' ? 'Tạm dừng' : 'Ngừng'}
                </span>
              )}
            </button>
          ))}
          {!strict && inputValue && !suggestions.some(s =>
            s.code.toLowerCase() === inputValue.toLowerCase() ||
            s.name.toLowerCase().includes(inputValue.toLowerCase())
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
