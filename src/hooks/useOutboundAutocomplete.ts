import { useState, useEffect, useCallback, useRef } from 'react';

// Types for autocomplete
export interface ProductSuggestion {
  sku: string;
  name: string;
  price: number;
  stock: number;
  unit: string;
  barcode?: string;
  description?: string;
}

export interface AutocompleteState {
  suggestions: ProductSuggestion[];
  loading: boolean;
  error: string | null;
  selectedIndex: number;
  isOpen: boolean;
}

export interface UseOutboundAutocompleteProps {
  search: (query: string, options?: { limit?: number }) => Promise<any[]>;
  lookup: (sku: string) => Promise<any>;
  warehouseFilter?: string;
  inventoryQty: (sku: string, wh: string) => number;
  onSelect?: (product: ProductSuggestion) => void;
  maxSuggestions?: number;
  debounceMs?: number;
}

// Cache for performance
const queryCache = new Map<string, ProductSuggestion[]>();
const skuCache = new Map<string, ProductSuggestion>();

export function useOutboundAutocomplete({
  search,
  lookup,
  warehouseFilter,
  inventoryQty,
  onSelect,
  maxSuggestions = 8,
  debounceMs = 300
}: UseOutboundAutocompleteProps) {
  const [state, setState] = useState<AutocompleteState>({
    suggestions: [],
    loading: false,
    error: null,
    selectedIndex: -1,
    isOpen: false
  });

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastQueryRef = useRef<string>('');

  // Transform product data to standard format
  const transformProduct = useCallback((product: any): ProductSuggestion => {
    const stock = warehouseFilter && product.sku ? inventoryQty(product.sku, warehouseFilter) : 0;
    return {
      sku: product.sku || '',
      name: product.name || product.tenHang || '',
      price: product.price || product.donGia || 0,
      stock,
      unit: product.unit || product.donVi || '',
      barcode: product.barcode || product.maVach,
      description: product.description || product.moTa
    };
  }, [warehouseFilter, inventoryQty]);

  // Debounced search function
  const debouncedSearch = useCallback(
    (searchQuery: string) => {
      // Clear previous timeout
      const timeoutId = setTimeout(async () => {
        if (!searchQuery.trim()) {
          setState(prev => ({ ...prev, suggestions: [], loading: false, isOpen: false }));
          return;
        }

        // Check cache first
        const cacheKey = `${searchQuery.toLowerCase()}_${warehouseFilter || ''}`;
        if (queryCache.has(cacheKey)) {
          const cached = queryCache.get(cacheKey)!;
          setState(prev => ({
            ...prev,
            suggestions: cached.slice(0, maxSuggestions),
            loading: false,
            isOpen: true,
            selectedIndex: -1
          }));
          return;
        }

        // Cancel previous request
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }

        abortControllerRef.current = new AbortController();

        try {
          setState(prev => ({ ...prev, loading: true, error: null }));

          const results = await search(searchQuery, { limit: maxSuggestions });
          const transformed = results.map(transformProduct) as ProductSuggestion[];

          // Cache the results
          queryCache.set(cacheKey, transformed);

          setState(prev => ({
            ...prev,
            suggestions: transformed,
            loading: false,
            isOpen: true,
            selectedIndex: -1
          }));
        } catch (error) {
          if (error instanceof Error && error.name !== 'AbortError') {
            setState(prev => ({
              ...prev,
              error: 'Không thể tìm kiếm sản phẩm',
              loading: false,
              isOpen: false
            }));
          }
        } finally {
          abortControllerRef.current = null;
        }
      }, debounceMs);

      return () => clearTimeout(timeoutId);
    },
    [search, transformProduct, maxSuggestions, warehouseFilter, debounceMs]
  );

  // Handle query change
  useEffect(() => {
    if (query !== lastQueryRef.current) {
      lastQueryRef.current = query;
      const cleanup = debouncedSearch(query);
      return cleanup;
    }
  }, [query, debouncedSearch]);

  // Lookup product by SKU
  const lookupProduct = useCallback(async (sku: string): Promise<ProductSuggestion | null> => {
    if (!sku.trim()) return null;

    // Check cache first
    if (skuCache.has(sku)) {
      return skuCache.get(sku)!;
    }

    try {
      const product = await lookup(sku);
      if (!product) return null;

      const transformed = transformProduct(product);
      skuCache.set(sku, transformed);
      return transformed;
    } catch (error) {
      console.error('Error looking up product:', error);
      return null;
    }
  }, [lookup, transformProduct]);

  // Handle selection
  const handleSelect = useCallback((suggestion: ProductSuggestion, index?: number) => {
    setState(prev => ({
      ...prev,
      isOpen: false,
      selectedIndex: -1,
      suggestions: []
    }));

    setQuery(suggestion.sku);
    onSelect?.(suggestion);
  }, [onSelect]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: any) => {
    if (!state.isOpen || state.suggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setState(prev => ({
          ...prev,
          selectedIndex: Math.min(prev.selectedIndex + 1, prev.suggestions.length - 1)
        }));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setState(prev => ({
          ...prev,
          selectedIndex: Math.max(prev.selectedIndex - 1, -1)
        }));
        break;
      case 'Enter':
        e.preventDefault();
        if (state.selectedIndex >= 0 && state.selectedIndex < state.suggestions.length) {
          handleSelect(state.suggestions[state.selectedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setState(prev => ({
          ...prev,
          isOpen: false,
          selectedIndex: -1
        }));
        inputRef.current?.blur();
        break;
    }
  }, [state.isOpen, state.suggestions, state.selectedIndex, handleSelect]);

  // Handle input blur
  const handleBlur = useCallback(() => {
    // Delay closing to allow click on suggestions
    setTimeout(() => {
      setState(prev => ({
        ...prev,
        isOpen: false,
        selectedIndex: -1
      }));
    }, 200);
  }, []);

  // Handle input focus
  const handleFocus = useCallback(() => {
    if (state.suggestions.length > 0) {
      setState(prev => ({ ...prev, isOpen: true }));
    }
  }, [state.suggestions]);

  // Clear caches
  const clearCache = useCallback(() => {
    queryCache.clear();
    skuCache.clear();
  }, []);

  // Get suggestion display text
  const getSuggestionText = useCallback((suggestion: ProductSuggestion) => {
    return `${suggestion.sku}; ${suggestion.name}; Tồn: ${suggestion.stock}; ĐG: ${suggestion.price.toLocaleString('vi-VN')}`;
  }, []);

  // Highlight matching text
  const highlightMatch = useCallback((text: string, query: string): string => {
    if (!query.trim()) return text;
    
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  }, []);

  return {
    // State
    suggestions: state.suggestions,
    loading: state.loading,
    error: state.error,
    isOpen: state.isOpen,
    selectedIndex: state.selectedIndex,
    query,

    // Refs
    inputRef,

    // Actions
    setQuery,
    handleSelect,
    handleKeyDown,
    handleBlur,
    handleFocus,
    lookupProduct,
    clearCache,

    // Utilities
    getSuggestionText,
    highlightMatch
  };
}
