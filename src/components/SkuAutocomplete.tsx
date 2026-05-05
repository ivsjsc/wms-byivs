import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useProducts } from '../lib/useProducts';

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  unit?: string;
  cost?: number;
  price?: number;
}

interface Props {
  value: string;
  onChange: (sku: string) => void;
  onSelect: (product: ProductOption) => void;
  search: (q: string) => Promise<ProductOption[]>;
  lookup: (sku: string) => ProductOption | undefined;
  placeholder?: string;
  className?: string;
}

export default function SkuAutocomplete({ 
  value, 
  onChange, 
  onSelect, 
  search, 
  lookup, 
  placeholder = "Nhập SKU / Tên hàng...",
  className = ""
}: Props) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Debounced search with 300ms delay
  const debouncedSearch = useMemo(
    () => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      return (q: string) => {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(async () => {
          if (!q || q.length < 2) {
            setOptions([]);
            return;
          }
          setLoading(true);
          try {
            const results = await search(q);
            setOptions(results);
          } finally {
            setLoading(false);
          }
        }, 300);
      };
    },
    [search]
  );

  useEffect(() => {
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [debouncedSearch]);

  // Handle keyboard shortcuts (Ctrl+K for focus)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && e.ctrlKey && inputRef.current === document.activeElement) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const selectedProduct = useMemo(() => {
    if (!value) return undefined;
    const cached = lookup(value);
    if (cached) return cached;
    return options.find(p => p.sku === value) || null;
  }, [value, lookup, options]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(val);
    debouncedSearch(val);
  }, [onChange, debouncedSearch]);

  const handleSelect = useCallback((product: ProductOption) => {
    if (product) {
      onSelect(product);
      onChange(product.sku);
      setOpen(false);
    }
  }, [onSelect]);

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={handleInputChange}
        placeholder={placeholder}
        className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
      />
      
      {loading && (
        <div className="absolute right-3 top-3 flex items-center pr-3">
          <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent"></div>
        </div>
      )}

      {open && options.length > 0 && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-card border border-border rounded-md shadow-lg max-h-60 overflow-y-auto">
          <div className="p-2">
            <div className="text-xs text-muted-foreground mb-2">
              {options.length} kết quả
            </div>
            <div className="space-y-1">
              {options.map((product, index) => (
                <div
                  key={product.id}
                  className="p-2 hover:bg-muted cursor-pointer rounded"
                  onClick={() => handleSelect(product)}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-mono text-xs bg-muted px-1 rounded">{product.sku}</div>
                      <div className="text-sm font-medium">{product.name}</div>
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      <div>{product.unit || 'sp'}</div>
                      <div className="text-primary font-medium">{product.cost || 0}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
