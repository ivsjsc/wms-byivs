import { useEffect, useRef, useState } from 'react';
import type { ProductOption } from '../lib/useProducts';
import { Package, Plus } from 'lucide-react';

interface Props {
  value: string;
  onChange: (sku: string) => void;
  onSelect: (product: ProductOption) => void;
  search: (q: string, limit?: number) => ProductOption[];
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
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const allMatches = search(value, 30);
  const matches = warehouseFilter && inventoryQty
    ? allMatches.filter((p) => inventoryQty(p.sku, warehouseFilter) > 0)
    : allMatches;

  const choose = (p: ProductOption) => {
    onSelect(p);
    setOpen(false);
    setHighlight(0);
    inputRef.current?.blur();
  };

  const onBlur = () => {
    // Try exact resolve when leaving the field
    setTimeout(() => {
      const found = lookup(value);
      if (found && found.sku !== value) {
        // SKU normalization (case) or barcode → SKU
        onSelect(found);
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
        onChange={(e) => { onChange(e.target.value); setOpen(true); setHighlight(0); }}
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
      {open && matches.length > 0 && (
        <div className="absolute z-50 left-0 right-0 mt-1 max-h-72 overflow-y-auto bg-card border border-border rounded-md shadow-lg">
          {matches.map((p, i) => {
            const stock = warehouseFilter && inventoryQty ? inventoryQty(p.sku, warehouseFilter) : undefined;
            return (
              <button
                key={p.sku}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); choose(p); }}
                onMouseEnter={() => setHighlight(i)}
                className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 ${i === highlight ? 'bg-primary/10' : 'hover:bg-muted'}`}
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
