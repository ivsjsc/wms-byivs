import React, { useState, useEffect, useRef } from 'react';
import { useCarriers } from '../../lib/useCarriers';
import { useAuth } from '../../contexts/AuthContext';
import { quickCreateCarrier, type QuickCarrierData } from '../../lib/quickCreate';
import { Truck, Search, X, Plus, Clock, TrendingDown, TrendingUp, Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

interface CarrierAutocompleteProps {
  value?: string;
  onChange?: (value: string | null) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  serviceType?: string;
  /** When true: only allow selecting existing carriers (no free-text creation) */
  strict?: boolean;
  required?: boolean;
}

export default function CarrierAutocomplete({
  value,
  onChange,
  placeholder = 'Chọn đơn vị vận chuyển',
  className,
  disabled = false,
  serviceType,
  strict = false,
  required = false,
}: CarrierAutocompleteProps) {
  const { currentOrgId } = useAuth();
  const { carriers, search } = useCarriers(currentOrgId);
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) {
      const carrier = carriers.find(c => c.code === value);
      setInputValue(carrier ? `${carrier.code} - ${carrier.name}` : value);
    }
  }, [value, carriers]);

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
      if (serviceType) {
        results = results.filter(c => c.serviceTypes.includes(serviceType as any));
      }
      setSuggestions(results);
      setIsOpen(true);
    } else {
      setSuggestions([]);
      setIsOpen(false);
    }
  };

  const handleSelect = (carrier: any) => {
    setInputValue(`${carrier.code} - ${carrier.name}`);
    onChange?.(carrier.code);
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

  const handleQuickCreate = async () => {
    if (!inputValue || !currentOrgId) return;
    
    setIsCreating(true);
    try {
      const carrierData: QuickCarrierData = {
        code: inputValue.toUpperCase().replace(/\s+/g, '_'),
        name: inputValue,
        orgId: currentOrgId,
        userId: 'system',
        userName: 'Quick Create',
        serviceTypes: ['STANDARD'],
        shortName: inputValue.substring(0, 10).toUpperCase()
      };

      const result = await quickCreateCarrier(carrierData);
      if (result.success) {
        // Refresh carriers list and select the new carrier
        const newCarrierCode = carrierData.code;
        onChange?.(newCarrierCode);
        setIsOpen(false);
        setSuggestions([]);
      } else {
        alert(`Tạo đơn vị vận chuyển thất bại: ${result.error}`);
      }
    } catch (error) {
      alert('Tạo đơn vị vận chuyển thất bại');
    } finally {
      setIsCreating(false);
    }
  };

  const isValid = value && carriers.find(c => c.code === value);

  const getOnTimeRateColor = (rate: number) => {
    if (rate >= 0.95) return 'text-green-600';
    if (rate >= 0.85) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getOnTimeRateIcon = (rate: number) => {
    if (rate >= 0.95) return <TrendingUp className="w-3 h-3" />;
    if (rate >= 0.85) return null;
    return <TrendingDown className="w-3 h-3" />;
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
            'w-full pl-10 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500',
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
          {suggestions.map((carrier) => (
            <button
              key={carrier.id}
              onClick={() => handleSelect(carrier)}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-3"
            >
              <Truck className="w-4 h-4 text-orange-600 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="font-medium text-gray-900">{carrier.code}</span>
                  <span className="text-sm text-gray-600 truncate">{carrier.name}</span>
                  {carrier.shortName && (
                    <span className="text-xs text-gray-400">({carrier.shortName})</span>
                  )}
                </div>
                <div className="flex items-center space-x-2 mt-0.5">
                  {carrier.onTimeRate !== undefined && (
                    <div className="flex items-center space-x-1">
                      {getOnTimeRateIcon(carrier.onTimeRate)}
                      <span className={`text-xs font-medium ${getOnTimeRateColor(carrier.onTimeRate)}`}>
                        {(carrier.onTimeRate * 100).toFixed(0)}%
                      </span>
                    </div>
                  )}
                  {carrier.avgCost && (
                    <span className="text-xs text-gray-500">
                      ₫{carrier.avgCost.toLocaleString('vi-VN')}
                    </span>
                  )}
                </div>
              </div>
              {carrier.status !== 'ACTIVE' && (
                <span className={cn(
                  'px-2 py-0.5 text-xs font-medium rounded-full',
                  carrier.status === 'PAUSED' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
                )}>
                  {carrier.status === 'PAUSED' ? 'Tạm dừng' : 'Chấm dứt'}
                </span>
              )}
            </button>
          ))}
          {!strict && inputValue && !suggestions.some(c =>
            c.code.toLowerCase() === inputValue.toLowerCase() ||
            c.name.toLowerCase().includes(inputValue.toLowerCase()) ||
            (c.shortName || '').toLowerCase().includes(inputValue.toLowerCase())
          ) && (
            <button
              onClick={handleQuickCreate}
              disabled={isCreating}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-3 border-t border-gray-200 disabled:opacity-50"
            >
              {isCreating ? (
                <Loader2 className="w-4 h-4 text-green-600 flex-shrink-0 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 text-green-600 flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-sm text-gray-900">
                  {isCreating ? 'Đang tạo...' : `Tạo mới: `}
                  <span className="font-medium">{inputValue}</span>
                </div>
              </div>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
