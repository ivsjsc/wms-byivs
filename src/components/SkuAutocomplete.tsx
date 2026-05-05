import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { ProductOption } from '../lib/useProducts';
import { Package, Plus } from 'lucide-react';

interface Props {
  value: string;
  onChange: (sku: string) => void;
  onSelect: (product: ProductOption) => void;
  search: (q: string, limit?: number) => Promise<ProductOption[]>;
  lookup: (sku: string) => ProductOption | undefined;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  /**
   * Optional: limit results to those that have stock in this warehouse
   * (used by Outbound / Transfer where stock matters).
   */
  warehouseFilter?: string;
  inventoryQty?: (sku: string, warehouse: string) => number;
}

/**
 * Smart SKU input with autocomplete dropdown.
 * - Type SKU / name / barcode → see matches
 * - Click suggestion → auto-fill via onSelect
 * - Manual typing still works (onChange called for raw text)
 * - Resolves on blur: if exact SKU/barcode match, auto-fill via onSelect
 */
export default function SkuAutocomplete({
  value, onChange, onSelect, search, lookup,
  placeholder = 'SKU / Tên / Barcode…',
  className = '',
  autoFocus = false,
  warehouseFilter,
  inventoryQty,
}: Props) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  // Cleanup timeout on unmount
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

  const allMatches = useMemo(() => {
    const base = options.length > 0 ? options : [];
    if (warehouseFilter && inventoryQty) {
      return base.filter((p) => inventoryQty(p.sku, warehouseFilter) > 0);
    }
    return base;
  }, [options, warehouseFilter, inventoryQty]);

  const matches = allMatches;

  const choose = (p: ProductOption) => {
    onSelect(p);
    onChange(p.sku);
    setOpen(false);
    setHighlight(0);
  };

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(val);
    setOpen(true);
    setHighlight(0);
    debouncedSearch(val);
  }, [onChange, debouncedSearch]);

  const onBlur = () => {
    // Try exact resolve when leaving the field
    setTimeout(() => {
      const found = lookup(value);
      if (found && found.sku !== value) {
        // SKU normalization (case) or barcode → SKU
        onSelect(found);
        onChange(found.sku);
      } else if (found) {
        // Same SKU, but trigger onSelect to populate dependent fields
        onSelect(found);
      }
      setOpen(false);
    }, 150);
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        value={value}
        onChange={handleInputChange}
        onFocus={() => setOpen(true)}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight((h) => Math.min(h + 1, matches.length - 1)); setOpen(true); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlight((h) => Math.max(h - 1, 0)); }
          else if (e.key === 'Enter') {
            if (open && matches[highlight]) { e.preventDefault(); choose(matches[highlight]); }
          }
          else if (e.key === 'Escape') { setOpen(false); }
        }}
        placeholder={placeholder}
        className="w-full h-9 px-2 rounded-md border border-input bg-background text-xs mono focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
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
              {matches.map((p, i) => {
                const stock = warehouseFilter && inventoryQty ? inventoryQty(p.sku, warehouseFilter) : undefined;
                return (
                  <button
                    key={p.sku}
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); choose(p); }}
                    onMouseEnter={() => setHighlight(i)}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 rounded ${i === highlight ? 'bg-primary/10' : 'hover:bg-muted'}`}
                  >
                    <Package className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="mono font-medium">{p.sku}</span>
                        {p.barcode && <span className="text-[10px] text-muted-foreground mono">{p.barcode}</span>}
                      </div>
                      <div className="text-muted-foreground truncate">{p.name}</div>
                    </div>
                    {stock !== undefined && (
                      <span className={`text-[10px] tabular px-1.5 py-0.5 rounded ${stock > 0 ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                        Tồn: {stock}
                      </span>
                    )}
                    {p.unit && <span className="text-[10px] text-muted-foreground">{p.unit}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {open && matches.length === 0 && value.trim() && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-card border border-border rounded-md shadow-lg">
          <div className="px-3 py-2 text-xs text-muted-foreground">
            Không tìm thấy SKU "{value}". Có thể:
          </div>
          <button
            type="button"
            onClick={() => {
              // Create a new product with the entered SKU
              const newProduct: ProductOption = {
                sku: value.trim(),
                name: '',
                unit: '',
                category: '',
              };
              onSelect(newProduct);
              setOpen(false);
            }}
            className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 hover:bg-primary/10 text-primary border-t border-border"
          >
            <Plus className="h-3 w-3" />
            Tạo sản phẩm mới với SKU: {value.trim()}
          </button>
        </div>
      )}
    </div>
  );
}
