import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useProducts } from '../lib/useProducts';
import { Search, Package, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  unit?: string;
  cost?: number;
  price?: number;
  barcode?: string;
  stock?: number;
  category?: string;
}

interface Props {
  value: string;
  onChange: (sku: string) => void;
  onSelect: (product: ProductOption) => void;
  search: (q: string) => Promise<ProductOption[]>;
  lookup: (sku: string) => ProductOption | undefined;
  placeholder?: string;
  className?: string;
  warehouseFilter?: string;
  inventoryQty?: (sku: string, warehouse: string) => number;
  disabled?: boolean;
  showStockInfo?: boolean;
}

export default function SkuAutocomplete({
  value,
  onChange,
  onSelect,
  search,
  lookup,
  placeholder = "Nhập SKU / Tên hàng / Barcode...",
  className = "",
  warehouseFilter,
  inventoryQty,
  disabled = false,
  showStockInfo = true
}: Props) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
        setHighlight(0);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync with external value changes
  useEffect(() => {
    if (value !== inputValue) {
      setInputValue(value);
    }
  }, [value]);

  // Debounced search with 300ms delay
  const debouncedSearch = useCallback((q: string) => {
    if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);

    if (!q || q.length < 2) {
      setOptions([]);
      return;
    }

    timeoutIdRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await search(q);
        setOptions(results);
      } finally {
        setLoading(false);
      }
    }, 300);
  }, [search]);

  useEffect(() => {
    return () => {
      if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
    };
  }, []);

  // Filter by warehouse inventory if provided
  const matches = useMemo(() => {
    let filtered = options;
    if (warehouseFilter && inventoryQty) {
      filtered = filtered.map(p => ({
        ...p,
        stock: inventoryQty(p.sku, warehouseFilter)
      }));
    }
    return filtered;
  }, [options, warehouseFilter, inventoryQty]);

  // Handle keyboard shortcuts (Ctrl+K for focus)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && e.ctrlKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const choose = useCallback((p: ProductOption) => {
    onSelect(p);
    onChange(p.sku);
    setInputValue(p.sku);
    setOpen(false);
    setHighlight(0);
  }, [onSelect, onChange]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);
    onChange(val);
    setOpen(true);
    setHighlight(0);
    debouncedSearch(val);
  }, [onChange, debouncedSearch]);

  const handleBlur = useCallback(() => {
    setTimeout(() => {
      const found = lookup(value);
      if (found && found.sku !== value) {
        onSelect(found);
        onChange(found.sku);
        setInputValue(found.sku);
      } else if (found) {
        onSelect(found);
      }
    }, 150);
  }, [value, lookup, onSelect, onChange]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, matches.length - 1));
      setOpen(true);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && matches[highlight]) {
        e.preventDefault();
        choose(matches[highlight]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }, [open, matches, highlight, choose]);

  const clearSelection = () => {
    setInputValue('');
    onChange('');
    onSelect({} as ProductOption);
    inputRef.current?.focus();
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query) return text;

    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, i) =>
      regex.test(part) ? <mark key={i} className="bg-yellow-200 text-yellow-900 px-0.5 rounded">{part}</mark> : part
    );
  };

  const getStockStatus = (stock: number | undefined) => {
    if (stock === undefined || stock === null) {
      return { label: 'Không rõ', color: 'text-gray-600', bgColor: 'bg-gray-100' };
    }
    if (stock === 0) {
      return { label: 'Hết hàng', color: 'text-red-700', bgColor: 'bg-red-100' };
    }
    if (stock <= 5) {
      return { label: 'Sắp hết', color: 'text-orange-700', bgColor: 'bg-orange-100' };
    }
    return { label: 'Còn hàng', color: 'text-green-700', bgColor: 'bg-green-100' };
  };

  // Get selected product info
  const selectedProduct = lookup(value);

  return (
    <div className={cn("relative", className)}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => setOpen(true)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            "w-full h-10 pl-10 pr-10 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none",
            disabled && "bg-gray-50 cursor-not-allowed"
          )}
        />

        {/* Search Icon */}
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          {loading ? (
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent"></div>
          ) : (
            <Search className="h-4 w-4 text-gray-400" />
          )}
        </div>

        {/* Clear Button */}
        {inputValue && !disabled && (
          <button
            type="button"
            onClick={clearSelection}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Selected Product Info Badge */}
      {selectedProduct && showStockInfo && (
        <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-blue-900 truncate">{selectedProduct.name}</p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-blue-700">
                <span>SKU: <strong>{selectedProduct.sku}</strong></span>
                {selectedProduct.category && <span>Phân loại: {selectedProduct.category}</span>}
                {selectedProduct.unit && <span>ĐVT: {selectedProduct.unit}</span>}
                {warehouseFilter && inventoryQty && (
                  <>
                    <span>Tồn kho: <strong>{inventoryQty(selectedProduct.sku, warehouseFilter)}</strong></span>
                    {(() => {
                      const stock = inventoryQty(selectedProduct.sku, warehouseFilter);
                      const status = getStockStatus(stock);
                      return (
                        <span className={cn("inline-flex items-center px-1.5 py-0.5 rounded-full font-medium", status.bgColor, status.color)}>
                          {status.label}
                        </span>
                      );
                    })()}
                  </>
                )}
              </div>
            </div>
            <Package className="h-4 w-4 text-blue-600 mt-0.5 ml-2 flex-shrink-0" />
          </div>
        </div>
      )}

      {/* Suggestions Dropdown */}
      {open && matches.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-50 left-0 right-0 mt-1 max-h-80 overflow-y-auto bg-card border border-border rounded-md shadow-lg"
        >
          <div className="p-2">
            <div className="text-xs text-muted-foreground mb-2 px-1 flex items-center justify-between">
              <span>{matches.length} kết quả từ Danh sách Hàng hóa</span>
              {warehouseFilter && (
                <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                  Kho: {warehouseFilter}
                </span>
              )}
            </div>
            <div className="space-y-1">
              {matches.map((product, index) => {
                const stock = product.stock !== undefined ? product.stock : (warehouseFilter && inventoryQty ? inventoryQty(product.sku, warehouseFilter) : undefined);
                const status = getStockStatus(stock);

                return (
                  <div
                    key={product.id}
                    className={cn(
                      "p-2 hover:bg-muted cursor-pointer rounded transition-colors",
                      index === highlight && "bg-blue-50 border-l-2 border-blue-500"
                    )}
                    onClick={() => choose(product)}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-xs bg-muted px-1 rounded">{highlightMatch(product.sku, inputValue)}</span>
                          {showStockInfo && stock !== undefined && (
                            <span className={cn("text-[10px] tabular px-1.5 py-0.5 rounded font-medium", status.bgColor, status.color)}>
                              {status.label}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {highlightMatch(product.name, inputValue)}
                        </p>
                        <div className="text-xs text-gray-500 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                          {product.category && <span>Phân loại: {product.category}</span>}
                          {product.unit && <span>ĐVT: {product.unit}</span>}
                          {showStockInfo && stock !== undefined && (
                            <span className="font-medium text-gray-700">Tồn: {stock}</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right ml-2 flex-shrink-0">
                        {product.cost && (
                          <div className="text-xs font-medium text-gray-900">
                            Giá: {product.cost.toLocaleString('vi-VN')}₫
                          </div>
                        )}
                        {product.barcode && (
                          <div className="text-[10px] text-gray-500 font-mono">
                            Barcode: {product.barcode}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* No Results Message */}
      {open && inputValue.length >= 2 && matches.length === 0 && !loading && (
        <div className="absolute z-50 left-0 right-0 mt-1 p-4 text-center bg-card border border-border rounded-md shadow-lg">
          <Package className="h-8 w-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Không tìm thấy sản phẩm nào phù hợp</p>
          <p className="text-xs text-gray-500 mt-1">Vui lòng kiểm tra lại từ khóa hoặc thêm sản phẩm mới vào Danh sách Hàng hóa</p>
        </div>
      )}
    </div>
  );
}

