import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useProducts } from '../lib/useProducts';

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  unit?: string;
  cost?: number;
  price?: number;
  barcode?: string;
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
}

export default function SkuAutocomplete({ 
  value, 
  onChange, 
  onSelect, 
  search, 
  lookup, 
  placeholder = "Nhập SKU / Tên hàng...",
  className = "",
  warehouseFilter,
  inventoryQty
}: Props) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
    };
  }, []);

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
        const results = await search(q, 12);
        setOptions(results);
      } finally {
        setLoading(false);
      }
    }, 300);
  }, [search]);

  // Filter by warehouse inventory if provided
  const matches = useMemo(() => {
    if (warehouseFilter && inventoryQty) {
      return options.filter((p) => inventoryQty(p.sku, warehouseFilter) > 0);
    }
    return options;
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
    setOpen(false);
    setHighlight(0);
  }, [onSelect, onChange]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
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

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={handleInputChange}
        onFocus={() => setOpen(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
      />
      
      {loading && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center pr-3">
          <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent"></div>
        </div>
      )}

      {open && matches.length > 0 && (
        <div className="absolute z-50 left-0 right-0 mt-1 max-h-72 overflow-y-auto bg-card border border-border rounded-md shadow-lg">
          <div className="p-2">
            <div className="text-xs text-muted-foreground mb-2 px-1">
              {matches.length} kết quả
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
                    {stock !== undefined && (
                      <span className={`text-[10px] tabular px-1.5 py-0.5 rounded ${stock > 0 ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                        Tồn: {stock}
                      </span>
                    )}
                    {p.unit && <span className="text-[10px] text-muted-foreground">{p.unit}</span>}
                    {p.cost && <span className="text-[10px] text-primary font-medium">{p.cost}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
