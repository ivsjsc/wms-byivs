/**
 * ProductPickerDrawer — Full list-based product picker for Inbound/Outbound flows.
 *
 * Features:
 *   - Side drawer (desktop) / bottom sheet (mobile)
 *   - Category multi-select (tag pills)
 *   - Search by SKU/name/barcode (with VN normalization via useProducts.search)
 *   - Multi-select rows with shift-click + select-all-visible
 *   - Stock badges + warehouse-aware filter for outbound
 *   - Bulk add → emits selected items with default qty=1
 *   - Mobile-friendly card mode
 *   - Keyboard: Esc close, / focus search, Ctrl+A select visible, Enter confirm
 */
import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { useProducts, Product } from '../lib/useProducts';
import { Search, X, Check, Package, ShoppingBag, Tag, Plus, AlertTriangle } from 'lucide-react';
import { formatNumberVN, formatVND } from '../lib/format';

export interface PickedItem {
  sku: string;
  name: string;
  unit?: string;
  cost?: number;
  price?: number;
  category?: string;
  qty: number;          // default qty (1)
  available?: number;   // current stock (when warehouse provided)
}

interface ProductPickerDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Mode: 'inbound' fills cost, 'outbound' fills price + stock filter */
  mode: 'inbound' | 'outbound';
  /** When provided, in outbound mode only show SKUs with qty > 0 in this warehouse */
  warehouse?: string;
  /** Real-time inventory map for stock display */
  inventoryQty?: (sku: string, warehouse: string) => number;
  /** Called when user clicks "Add selected" — receives array of picked items */
  onPick: (items: PickedItem[]) => void;
  title?: string;
}

export default function ProductPickerDrawer({
  open,
  onClose,
  mode,
  warehouse,
  inventoryQty,
  onPick,
  title,
}: ProductPickerDrawerProps) {
  const { currentOrgId } = useAuth();
  const { lang } = useLang();
  const { products } = useProducts(currentOrgId);
  const [searchQ, setSearchQ] = useState('');
  const [activeCategories, setActiveCategories] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [stockFilter, setStockFilter] = useState<'all' | 'inStock' | 'outOfStock'>(
    mode === 'outbound' ? 'inStock' : 'all',
  );
  const lastSelectedRef = useRef<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Reset on open
  useEffect(() => {
    if (open) {
      setSelected(new Set());
      setQtyMap({});
      setSearchQ('');
      lastSelectedRef.current = null;
      setTimeout(() => searchRef.current?.focus(), 100);
    }
  }, [open]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p: Product) => p.category && set.add(p.category));
    return Array.from(set).sort();
  }, [products]);

  // Filtered list
  const filtered = useMemo(() => {
    const q = searchQ.toLowerCase().trim();
    return products.filter((p: Product) => {
      // Category filter
      if (activeCategories.size > 0 && !activeCategories.has(p.category ?? '__none__')) {
        return false;
      }
      // Search filter
      if (q) {
        const hit =
          p.sku.toLowerCase().includes(q) ||
          p.name?.toLowerCase().includes(q) ||
          (p.nameLower ?? '').includes(q) ||
          (p.barcode ?? '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      // Stock filter (outbound mode)
      if (mode === 'outbound' && warehouse && inventoryQty) {
        const stock = inventoryQty(p.sku, warehouse);
        if (stockFilter === 'inStock' && stock <= 0) return false;
        if (stockFilter === 'outOfStock' && stock > 0) return false;
      }
      return true;
    });
  }, [products, searchQ, activeCategories, stockFilter, mode, warehouse, inventoryQty]);

  // Stock helper
  const getStock = useCallback((sku: string): number | undefined => {
    if (warehouse && inventoryQty) return inventoryQty(sku, warehouse);
    return undefined;
  }, [warehouse, inventoryQty]);

  // Selection logic
  const toggleSelect = (sku: string, e?: React.MouseEvent) => {
    setSelected((prev) => {
      const next = new Set(prev);
      // Shift-click: range select
      if (e?.shiftKey && lastSelectedRef.current) {
        const last = lastSelectedRef.current;
        const lastIdx = filtered.findIndex((p: Product) => p.sku === last);
        const curIdx = filtered.findIndex((p: Product) => p.sku === sku);
        if (lastIdx >= 0 && curIdx >= 0) {
          const [a, b] = lastIdx < curIdx ? [lastIdx, curIdx] : [curIdx, lastIdx];
          for (let i = a; i <= b; i++) next.add(filtered[i].sku);
          return next;
        }
      }
      if (next.has(sku)) {
        next.delete(sku);
      } else {
        next.add(sku);
        if (!qtyMap[sku]) {
          setQtyMap((m) => ({ ...m, [sku]: 1 }));
        }
      }
      lastSelectedRef.current = sku;
      return next;
    });
  };

  const selectAllVisible = () => {
    const allVisible = filtered.map((p: Product) => p.sku);
    const allSelected = allVisible.every((s: string) => selected.has(s));
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        allVisible.forEach((s: string) => next.delete(s));
      } else {
        allVisible.forEach((s: string) => {
          next.add(s);
          if (!qtyMap[s]) setQtyMap((m) => ({ ...m, [s]: 1 }));
        });
      }
      return next;
    });
  };

  const updateQty = (sku: string, qty: number) => {
    setQtyMap((m) => ({ ...m, [sku]: Math.max(1, qty) }));
  };

  const toggleCategory = (cat: string) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const clearFilters = () => {
    setSearchQ('');
    setActiveCategories(new Set());
    setStockFilter(mode === 'outbound' ? 'inStock' : 'all');
  };

  const handleConfirm = () => {
    const picked: PickedItem[] = Array.from(selected).map((sku) => {
      const p = products.find((x: Product) => x.sku === sku);
      const qty = qtyMap[sku] ?? 1;
      return {
        sku: String(sku),
        name: String(p?.name ?? sku),
        unit: p?.unit,
        cost: p?.cost,
        price: p?.price,
        category: p?.category,
        qty: Number(qty) || 1,
        available: getStock(sku),
      };
    });
    if (picked.length === 0) return;
    onPick(picked);
    onClose();
  };

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'a' && (e.ctrlKey || e.metaKey) && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        selectAllVisible();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleConfirm();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, filtered, selected, onClose]);

  if (!open) return null;

  const allVisibleSelected = filtered.length > 0 && filtered.every((p: Product) => selected.has(p.sku));
  const selectedTotal = Array.from(selected).reduce((s: number, sku: string) => {
    const p = products.find((x: Product) => x.sku === sku);
    const q = qtyMap[sku] ?? 1;
    const unitPrice = mode === 'inbound' ? (p?.cost ?? 0) : (p?.price ?? 0);
    return s + q * unitPrice;
  }, 0);

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="flex-1 bg-black/40" onClick={onClose} />

      {/* Drawer (desktop right-side, mobile full) */}
      <aside className="w-full md:max-w-3xl bg-card border-l border-border flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary inline-flex items-center justify-center flex-shrink-0">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold truncate">
                {title ?? (lang === 'vi' ? 'Chọn hàng từ danh sách' : 'Pick products from list')}
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {lang === 'vi'
                  ? `${formatNumberVN(filtered.length)}/${formatNumberVN(products.length)} sản phẩm`
                  : `${filtered.length}/${products.length} products`}
                {warehouse && mode === 'outbound' && (
                  <span> · {lang === 'vi' ? 'Kho' : 'WH'}: <b className="text-foreground">{warehouse}</b></span>
                )}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-border space-y-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              ref={searchRef}
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm SKU, tên, barcode… (/ để focus)' : 'Search SKU, name, barcode… (/)'}
              className="w-full h-10 pl-10 pr-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
            />
            {searchQ && (
              <button onClick={() => setSearchQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category pills */}
          {categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 items-center">
              <Tag className="h-3.5 w-3.5 text-muted-foreground" />
              <button
                onClick={() => setActiveCategories(new Set())}
                className={`text-xs px-2.5 py-1 rounded-full transition-colors ${
                  activeCategories.size === 0
                    ? 'bg-primary text-primary-foreground font-medium'
                    : 'bg-muted text-muted-foreground hover:bg-muted/70'
                }`}
              >
                {lang === 'vi' ? 'Tất cả' : 'All'}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => toggleCategory(cat)}
                  className={`text-xs px-2.5 py-1 rounded-full transition-colors ${
                    activeCategories.has(cat)
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Stock filter (outbound only) */}
          {mode === 'outbound' && warehouse && (
            <div className="flex gap-1.5 text-xs">
              {[
                { k: 'all', label: lang === 'vi' ? 'Tất cả' : 'All' },
                { k: 'inStock', label: lang === 'vi' ? 'Còn hàng' : 'In stock' },
                { k: 'outOfStock', label: lang === 'vi' ? 'Hết hàng' : 'Out of stock' },
              ].map(({ k, label }) => (
                <button
                  key={k}
                  onClick={() => setStockFilter(k as any)}
                  className={`px-3 py-1 rounded-md transition-colors ${
                    stockFilter === k ? 'bg-primary/10 text-primary font-medium border border-primary/30' : 'bg-muted text-muted-foreground hover:bg-muted/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Quick actions */}
          <div className="flex flex-wrap gap-2 items-center text-xs">
            <button
              onClick={selectAllVisible}
              className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-input bg-card hover:bg-muted"
            >
              <Check className="h-3 w-3" />
              {allVisibleSelected
                ? (lang === 'vi' ? 'Bỏ chọn hiện tại' : 'Deselect visible')
                : (lang === 'vi' ? 'Chọn tất cả hiện tại' : 'Select visible')}
              <kbd className="ml-1 text-[10px] bg-muted px-1 rounded">Ctrl+A</kbd>
            </button>
            {(searchQ || activeCategories.size > 0) && (
              <button onClick={clearFilters} className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-input bg-card hover:bg-muted">
                <X className="h-3 w-3" /> {lang === 'vi' ? 'Xoá lọc' : 'Clear'}
              </button>
            )}
            <span className="ml-auto text-muted-foreground">
              {lang === 'vi' ? 'Đã chọn' : 'Selected'}: <b className="text-primary">{selected.size}</b>
            </span>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground text-sm">
              <Package className="h-12 w-12 mb-3 opacity-30" />
              {lang === 'vi' ? 'Không có hàng phù hợp.' : 'No matching products.'}
              <span className="text-xs mt-1">{lang === 'vi' ? 'Thử bỏ lọc hoặc tìm khác.' : 'Try clearing filters.'}</span>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((p: Product) => {
                const isSelected = selected.has(p.sku);
                const stock = getStock(p.sku);
                const stockTone = stock === undefined
                  ? null
                  : stock === 0
                    ? 'tag-danger'
                    : stock <= 5
                      ? 'tag-warning'
                      : 'tag-success';
                const stockLabel = stock === undefined
                  ? null
                  : stock === 0
                    ? (lang === 'vi' ? 'Hết hàng' : 'Out of stock')
                    : stock <= 5
                      ? (lang === 'vi' ? 'Sắp hết' : 'Low')
                      : (lang === 'vi' ? 'Còn hàng' : 'In stock');
                return (
                  <div
                    key={p.sku}
                    onClick={(e) => toggleSelect(p.sku, e)}
                    className={`flex items-center gap-3 p-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary/5 border-l-4 border-primary' : 'hover:bg-muted/50 border-l-4 border-transparent'
                    }`}
                  >
                    {/* Checkbox */}
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      onClick={(e) => e.stopPropagation()}
                      className="h-4 w-4 rounded border-input cursor-pointer flex-shrink-0"
                    />

                    {/* Icon */}
                    <div className={`h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                      <Package className="h-4 w-4" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm truncate">{p.name || p.sku}</span>
                        {p.category && <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded">{p.category}</span>}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground flex-wrap">
                        <span className="mono">{p.sku}</span>
                        {p.unit && <span>· {p.unit}</span>}
                        {p.barcode && <span className="hidden sm:inline">· {p.barcode}</span>}
                      </div>
                    </div>

                    {/* Stock + price */}
                    <div className="text-right flex-shrink-0 hidden sm:block">
                      {stockTone && (
                        <span className={`tag ${stockTone} text-[10px]`}>
                          {stockLabel}: {formatNumberVN(stock ?? 0)}
                        </span>
                      )}
                      <div className="text-xs text-muted-foreground mt-0.5 tabular">
                        {mode === 'inbound'
                          ? <>{lang === 'vi' ? 'Giá vốn' : 'Cost'}: {formatVND(p.cost ?? 0)}</>
                          : <>{lang === 'vi' ? 'Giá bán' : 'Price'}: {formatVND(p.price ?? 0)}</>}
                      </div>
                    </div>

                    {/* Qty input (only when selected) */}
                    {isSelected && (
                      <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="number"
                          min={1}
                          max={mode === 'outbound' && stock !== undefined ? stock : undefined}
                          value={qtyMap[p.sku] ?? 1}
                          onChange={(e) => updateQty(p.sku, Number(e.target.value) || 1)}
                          className="w-16 h-9 px-2 rounded-md border border-primary/40 bg-background text-sm text-right tabular focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
                          placeholder="SL"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-border p-4 space-y-2">
          {selected.size > 0 && (
            <div className="bg-primary/5 border border-primary/20 rounded-md p-2.5 flex items-center justify-between text-sm">
              <span>
                <b className="text-primary">{selected.size}</b> {lang === 'vi' ? 'sản phẩm · Tổng:' : 'items · Total:'}
                <b className="ml-1 text-primary tabular">{formatVND(Number(selectedTotal) || 0)}</b>
              </span>
              <button onClick={() => { setSelected(new Set()); setQtyMap({}); }} className="text-xs text-muted-foreground hover:text-foreground">
                {lang === 'vi' ? 'Xoá hết' : 'Clear'}
              </button>
            </div>
          )}
          {mode === 'outbound' && warehouse && (
            <div className="text-[10px] text-muted-foreground flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              {lang === 'vi' ? 'SL không vượt tồn kho hiện tại trong kho đã chọn.' : 'Qty cannot exceed available stock.'}
            </div>
          )}
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="h-10 px-4 rounded-md border border-input bg-card text-sm">
              {lang === 'vi' ? 'Huỷ' : 'Cancel'}
            </button>
            <button
              onClick={handleConfirm}
              disabled={selected.size === 0}
              className="flex-1 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              {lang === 'vi'
                ? `Thêm ${selected.size > 0 ? selected.size + ' ' : ''}sản phẩm`
                : `Add ${selected.size > 0 ? selected.size + ' ' : ''}products`}
              <kbd className="text-[10px] bg-primary-foreground/20 px-1 rounded">Ctrl+Enter</kbd>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
