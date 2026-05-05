import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Search, X, Check, Package } from 'lucide-react';
import { useOutboundAutocomplete, ProductSuggestion } from '../hooks/useOutboundAutocomplete';
import { formatVND, formatNumberVN } from '../lib/format';

interface OutboundRowProps {
  item: {
    sku: string;
    name: string;
    qty: number;
    price: number;
    unit?: string;
    note?: string;
  };
  index: number;
  onUpdate: (index: number, updates: Partial<OutboundRowProps['item']>) => void;
  onRemove: (index: number) => void;
  warehouse?: string;
  stock: number;
  search: (query: string, options?: { limit?: number }) => Promise<any[]>;
  lookup: (sku: string) => Promise<any>;
  inventoryQty: (sku: string, wh: string) => number;
  disabled?: boolean;
}

const OutboundRow: React.FC<OutboundRowProps> = ({
  item,
  index,
  onUpdate,
  onRemove,
  warehouse,
  stock,
  search,
  lookup,
  inventoryQty,
  disabled = false
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Autocomplete hook
  const autocomplete = useOutboundAutocomplete({
    search,
    lookup,
    warehouseFilter: warehouse,
    inventoryQty,
    onSelect: (product: ProductSuggestion) => {
      // Auto-fill all fields when product is selected
      onUpdate(index, {
        sku: product.sku,
        name: product.name,
        price: product.price,
        unit: product.unit
      });
      setValidationError(null);
    },
    maxSuggestions: 8,
    debounceMs: 300
  });

  // Check if quantity exceeds stock
  const insufficient = warehouse && item.sku && item.qty > stock;
  const zeroPrice = item.price === 0;
  const invalidSku = item.sku && validationError;

  // Handle SKU change with validation
  const handleSkuChange = async (value: string) => {
    onUpdate(index, { sku: value });
    setValidationError(null);

    // If it's a complete SKU, try to lookup
    if (value.trim() && !value.includes(' ')) {
      setIsValidating(true);
      try {
        const product = await autocomplete.lookupProduct(value.trim());
        if (product) {
          onUpdate(index, {
            sku: product.sku,
            name: product.name,
            price: product.price,
            unit: product.unit
          });
        } else {
          setValidationError('SKU không tồn tại');
        }
      } catch (error) {
        setValidationError('Lỗi tìm kiếm SKU');
      } finally {
        setIsValidating(false);
      }
    }
  };

  // Handle quantity change with validation
  const handleQtyChange = (value: number) => {
    if (value < 0) return;
    onUpdate(index, { qty: value });
  };

  // Handle price change with validation
  const handlePriceChange = (value: number) => {
    if (value < 0) return;
    onUpdate(index, { price: value });
  };

  // Calculate total
  const total = item.qty * item.price;

  // Get stock status
  const getStockStatus = () => {
    if (!warehouse || !item.sku) return null;
    if (stock === 0) return { text: 'Hết hàng', color: 'text-danger' };
    if (insufficient) return { text: `Thiếu ${item.qty - stock}`, color: 'text-warning' };
    return { text: stock.toString(), color: 'text-muted-foreground' };
  };

  const stockStatus = getStockStatus();

  return (
    <tr className="border-b border-border hover:bg-muted/30 transition-colors">
      {/* SKU Column with Autocomplete */}
      <td className="py-2 pr-2 align-top relative">
        <div className="relative">
          <input
            ref={autocomplete.inputRef}
            type="text"
            value={autocomplete.query}
            onChange={(e) => {
              autocomplete.setQuery(e.target.value);
              handleSkuChange(e.target.value);
            }}
            onKeyDown={autocomplete.handleKeyDown}
            onFocus={() => {
              autocomplete.handleFocus();
              setIsFocused(true);
            }}
            onBlur={() => {
              autocomplete.handleBlur();
              setIsFocused(false);
            }}
            placeholder="SKU / Tên / Barcode…"
            disabled={disabled}
            className={`w-full h-8 px-2 text-xs rounded border ${
              invalidSku ? 'border-danger bg-danger/5' : 
              insufficient ? 'border-warning bg-warning/5' : 
              'border-input bg-background'
            } focus:ring-1 focus:ring-ring/40 focus:border-primary outline-none`}
          />
          
          {/* Loading indicator */}
          {autocomplete.loading && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2">
              <div className="animate-spin h-3 w-3 border border-primary border-t-transparent rounded-full" />
            </div>
          )}

          {/* Clear button */}
          {autocomplete.query && !autocomplete.loading && (
            <button
              onClick={() => {
                autocomplete.setQuery('');
                onUpdate(index, { sku: '', name: '', price: 0, unit: '' });
                setValidationError(null);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          )}

          {/* Autocomplete dropdown */}
          {autocomplete.isOpen && autocomplete.suggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border border-border rounded-md shadow-lg max-h-48 overflow-y-auto">
              {autocomplete.suggestions.map((suggestion, idx) => (
                <div
                  key={`${suggestion.sku}-${idx}`}
                  onClick={() => autocomplete.handleSelect(suggestion, idx)}
                  className={`px-2 py-1.5 text-xs cursor-pointer transition-colors ${
                    idx === autocomplete.selectedIndex 
                      ? 'bg-primary text-primary-foreground' 
                      : 'hover:bg-muted'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">
                        {suggestion.sku}
                      </div>
                      <div className="text-muted-foreground truncate">
                        {suggestion.name}
                      </div>
                    </div>
                    <div className="text-right ml-2">
                      <div className="font-medium">
                        {formatVND(suggestion.price)}
                      </div>
                      <div className={`text-xs ${suggestion.stock === 0 ? 'text-danger' : suggestion.stock < 5 ? 'text-warning' : 'text-muted-foreground'}`}>
                        Tồn: {suggestion.stock}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Validation error */}
          {validationError && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 text-xs text-danger bg-danger/10 border border-danger/20 rounded px-2 py-1">
              {validationError}
            </div>
          )}
        </div>
      </td>

      {/* Product Name */}
      <td className="py-2 pr-2 align-top">
        <input
          type="text"
          value={item.name}
          onChange={(e) => onUpdate(index, { name: e.target.value })}
          disabled={disabled}
          placeholder="Tên hàng hóa"
          className="w-full h-8 px-2 text-xs rounded border border-input bg-background focus:ring-1 focus:ring-ring/40 focus:border-primary outline-none"
        />
      </td>

      {/* Quantity */}
      <td className="py-2 pr-2 align-top">
        <div className="relative">
          <input
            type="number"
            min={0}
            value={item.qty}
            onChange={(e) => handleQtyChange(Number(e.target.value))}
            disabled={disabled}
            className={`w-full h-8 px-2 text-xs rounded border text-right tabular ${
              insufficient ? 'border-warning bg-warning/5' : 'border-input bg-background'
            } focus:ring-1 focus:ring-ring/40 focus:border-primary outline-none`}
          />
          {item.unit && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">
              {item.unit}
            </div>
          )}
        </div>
      </td>

      {/* Stock Status */}
      <td className="py-2 pr-2 text-right align-top">
        {stockStatus ? (
          <div className={`text-xs font-medium ${stockStatus.color}`}>
            {stockStatus.text}
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">—</div>
        )}
      </td>

      {/* Unit Price */}
      <td className="py-2 pr-2 align-top">
        <div className="relative">
          <input
            type="number"
            min={0}
            step={1000}
            value={item.price}
            onChange={(e) => handlePriceChange(Number(e.target.value))}
            disabled={disabled}
            className={`w-full h-8 px-2 text-xs rounded border text-right tabular ${
              zeroPrice ? 'border-warning bg-warning/5' : 'border-input bg-background'
            } focus:ring-1 focus:ring-ring/40 focus:border-primary outline-none`}
          />
          {zeroPrice && (
            <div className="absolute -top-4 right-0 text-xs text-warning">
              ĐG = 0?
            </div>
          )}
        </div>
      </td>

      {/* Total */}
      <td className="py-2 pr-2 text-right align-top">
        <div className={`text-xs font-medium tabular ${
          insufficient ? 'text-warning' : 'text-foreground'
        }`}>
          {formatVND(total)}
        </div>
      </td>

      {/* Actions */}
      <td className="py-2 align-top">
        <div className="flex items-center gap-1">
          {/* Warning indicators */}
          {insufficient && (
            <div className="text-warning" title={`Vượt tồn ${stock} → ${item.qty}`}>
              <AlertTriangle className="h-3 w-3" />
            </div>
          )}
          {zeroPrice && (
            <div className="text-warning" title="Đơn giá bằng 0">
              <AlertTriangle className="h-3 w-3" />
            </div>
          )}
          
          {/* Remove button */}
          <button
            onClick={() => onRemove(index)}
            disabled={disabled}
            className="text-danger hover:text-danger/80 transition-colors"
            title="Xóa dòng"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export default OutboundRow;
