import React, { useState, useEffect, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { 
  Search, 
  Package, 
  X, 
  ChevronDown,
  Grid3X3,
  Loader2,
  ArrowUpDown,
  Clock,
  TrendingUp,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';
import { useProductSearch, normalizeVietnamese, ProductSuggestion } from '../../lib/useProductSearch';
import { useAuth } from '../../contexts/AuthContext';

interface ProductAutocompleteProps {
  value?: string;
  onChange: (product: ProductSuggestion) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  showStockInfo?: boolean;
  showRecentProducts?: boolean;
  maxSuggestions?: number;
}

// Recent products storage key
const RECENT_PRODUCTS_KEY = 'wms_recent_products';
const MAX_RECENT_PRODUCTS = 5;

// Stock status calculation
function getStockStatus(stock: number | undefined, lowStockThreshold: number = 5): {
  status: 'in-stock' | 'low-stock' | 'out-of-stock' | 'discontinued';
  label: string;
  color: string;
  bgColor: string;
  icon: React.ReactNode;
} {
  if (stock === undefined || stock === null) {
    return {
      status: 'in-stock',
      label: 'Không rõ',
      color: 'text-gray-600',
      bgColor: 'bg-gray-100',
      icon: <AlertTriangle className="h-3 w-3" />
    };
  }

  if (stock === 0) {
    return {
      status: 'out-of-stock',
      label: 'Hết hàng',
      color: 'text-red-700',
      bgColor: 'bg-red-100',
      icon: <X className="h-3 w-3" />
    };
  }

  if (stock <= lowStockThreshold) {
    return {
      status: 'low-stock',
      label: 'Sắp hết',
      color: 'text-orange-700',
      bgColor: 'bg-orange-100',
      icon: <AlertTriangle className="h-3 w-3" />
    };
  }

  return {
    status: 'in-stock',
    label: 'Còn hàng',
    color: 'text-green-700',
    bgColor: 'bg-green-100',
    icon: <CheckCircle className="h-3 w-3" />
  };
}

// Stock Status Badge Component
function StockStatusBadge({ stock, lowStockThreshold }: { stock: number | undefined; lowStockThreshold?: number }) {
  const status = getStockStatus(stock, lowStockThreshold);
  
  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium",
      status.bgColor,
      status.color
    )}>
      {status.icon}
      {status.label}
    </span>
  );
}

export default function ProductAutocomplete({ 
  value, 
  onChange, 
  placeholder = "Nhập SKU hoặc Tên hàng...", 
  className,
  disabled = false,
  showStockInfo = true,
  showRecentProducts = true,
  maxSuggestions = 10
}: ProductAutocompleteProps) {
  const { currentOrgId } = useAuth();
  const [inputValue, setInputValue] = useState(value || '');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductSuggestion | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [recentProducts, setRecentProducts] = useState<ProductSuggestion[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { suggestions, isSearching, search, clearSuggestions, allProducts } = useProductSearch(currentOrgId || null);

  // Load recent products from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(RECENT_PRODUCTS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setRecentProducts(parsed.slice(0, MAX_RECENT_PRODUCTS));
      }
    } catch (error) {
      console.error('Error loading recent products:', error);
    }
  }, []);

  // Save recent products to localStorage
  const saveRecentProduct = useCallback((product: ProductSuggestion) => {
    setRecentProducts(prev => {
      const filtered = prev.filter(p => p.id !== product.id);
      const updated = [product, ...filtered].slice(0, MAX_RECENT_PRODUCTS);
      
      try {
        localStorage.setItem(RECENT_PRODUCTS_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error('Error saving recent products:', error);
      }
      
      return updated;
    });
  }, []);

  // Enhanced search with ranking
  const handleSearch = useCallback((query: string) => {
    if (query.length >= 2) {
      search(query);
    } else {
      clearSuggestions();
    }
  }, [search, clearSuggestions]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (inputValue && isOpen) {
        handleSearch(inputValue);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [inputValue, isOpen, handleSearch]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isOpen || !inputRef.current) return;

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          setHighlightedIndex(prev => {
            const maxIndex = getSuggestionsLength() - 1;
            return prev < maxIndex ? prev + 1 : 0;
          });
          break;
        case 'ArrowUp':
          event.preventDefault();
          setHighlightedIndex(prev => {
            const maxIndex = getSuggestionsLength() - 1;
            return prev > 0 ? prev - 1 : maxIndex;
          });
          break;
        case 'Enter':
          event.preventDefault();
          if (highlightedIndex >= 0) {
            const product = getSuggestionAtIndex(highlightedIndex);
            if (product) {
              handleSelectProduct(product);
            }
          }
          break;
        case 'Escape':
          event.preventDefault();
          setIsOpen(false);
          setHighlightedIndex(-1);
          inputRef.current.blur();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, highlightedIndex]);

  const getSuggestionsLength = () => {
    let count = suggestions.length;
    if (showRecentProducts && recentProducts.length > 0 && inputValue.length < 2) {
      count += recentProducts.length;
    }
    return count;
  };

  const getSuggestionAtIndex = (index: number): ProductSuggestion | null => {
    const recentOffset = showRecentProducts && inputValue.length < 2 ? recentProducts.length : 0;
    
    if (showRecentProducts && inputValue.length < 2 && index < recentOffset) {
      return recentProducts[index];
    }
    
    return suggestions[index - recentOffset] || null;
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query) return text;
    
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, i) => 
      regex.test(part) ? <mark key={i} className="bg-yellow-200 text-yellow-900 px-0.5 rounded">{part}</mark> : part
    );
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    setIsOpen(true);
    setHighlightedIndex(-1);
    
    if (!value) {
      clearSuggestions();
      setSelectedProduct(null);
    }
  };

  const handleSelectProduct = (product: ProductSuggestion) => {
    setInputValue(product.sku);
    setSelectedProduct(product);
    setIsOpen(false);
    setHighlightedIndex(-1);
    onChange(product);
    saveRecentProduct(product);
  };

  const handleInputFocus = () => {
    setIsOpen(true);
    if (inputValue) {
      handleSearch(inputValue);
    }
  };

  const clearSelection = () => {
    setInputValue('');
    setSelectedProduct(null);
    clearSuggestions();
    onChange({} as ProductSuggestion);
    inputRef.current?.focus();
  };

  const getDisplaySuggestions = (): ProductSuggestion[] => {
    if (inputValue.length >= 2) {
      return suggestions.slice(0, maxSuggestions);
    }
    
    if (showRecentProducts && recentProducts.length > 0) {
      return recentProducts;
    }
    
    return [];
  };

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            {isSearching ? (
              <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
            ) : (
              <Search className="h-4 w-4 text-gray-400" />
            )}
          </div>
          
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            placeholder={placeholder}
            disabled={disabled}
            className={cn(
              "w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500",
              "bg-white text-sm placeholder-gray-500",
              disabled && "bg-gray-50 cursor-not-allowed",
              className
            )}
          />
          
          <div className="absolute inset-y-0 right-0 flex items-center">
            {inputValue && (
              <button
                type="button"
                onClick={clearSelection}
                className="p-1 mr-1 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            
            <button
              type="button"
              onClick={() => setShowCategoryModal(true)}
              className="p-2 text-gray-400 hover:text-gray-600 border-l border-gray-300"
              title="Duyệt theo phân loại"
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Selected Product Info */}
        {selectedProduct && (
          <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-green-900">{selectedProduct.name}</p>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-green-700">
                  <span>SKU: <strong>{selectedProduct.sku}</strong></span>
                  {selectedProduct.category && <span>Phân loại: {selectedProduct.category}</span>}
                  {showStockInfo && selectedProduct.stock !== undefined && (
                    <span>Tồn kho: <strong>{selectedProduct.stock}</strong> {selectedProduct.unit || 'cái'}</span>
                  )}
                </div>
              </div>
              <Package className="h-5 w-5 text-green-600 mt-0.5" />
            </div>
          </div>
        )}

        {/* Suggestions Dropdown */}
        {isOpen && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-80 overflow-auto">
            {/* Recent Products Section */}
            {showRecentProducts && inputValue.length < 2 && recentProducts.length > 0 && (
              <div className="border-b border-gray-100">
                <div className="px-3 py-2 bg-gray-50 border-b border-gray-200">
                  <div className="flex items-center text-xs font-medium text-gray-600">
                    <Clock className="h-3 w-3 mr-1" />
                    Gần đây
                  </div>
                </div>
                {recentProducts.map((product, index) => (
                  <button
                    key={`recent-${product.id}`}
                    type="button"
                    onClick={() => handleSelectProduct(product)}
                    className={cn(
                      "w-full px-3 py-2 text-left hover:bg-gray-50 transition-colors",
                      highlightedIndex === index && "bg-blue-50 border-l-2 border-blue-500"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {product.name}
                          </p>
                          {showStockInfo && (
                            <StockStatusBadge 
                              stock={product.stock} 
                              lowStockThreshold={product.lowStockThreshold || 5}
                            />
                          )}
                        </div>
                        <p className="text-xs text-gray-500">
                          <strong>SKU: {product.sku}</strong>
                          {product.category && ` | ${product.category}`}
                          {showStockInfo && product.stock !== undefined && (
                            <span className="ml-2 font-medium text-gray-700">
                              | Tồn: {product.stock} {product.unit || 'cái'}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Search Results Section */}
            {inputValue.length >= 2 && (
              <>
                {suggestions.length > 0 && (
                  <div className="p-1">
                    {suggestions.slice(0, maxSuggestions).map((product, index) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleSelectProduct(product)}
                        className={cn(
                          "w-full px-3 py-2 text-left hover:bg-gray-50 rounded-md transition-colors",
                          highlightedIndex === index && "bg-blue-50 border-l-2 border-blue-500"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {highlightMatch(product.name, inputValue)}
                              </p>
                              {showStockInfo && (
                                <StockStatusBadge 
                                  stock={product.stock} 
                                  lowStockThreshold={product.lowStockThreshold || 5}
                                />
                              )}
                            </div>
                            <p className="text-xs text-gray-500">
                              <strong>{highlightMatch(product.sku, inputValue)}</strong>
                              {product.category && ` — ${product.category}`}
                              {showStockInfo && product.stock !== undefined && (
                                <span className="ml-2 font-medium text-gray-700">
                                  — Tồn: {product.stock} {product.unit || 'cái'}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="text-right ml-2">
                            {product.price && (
                              <p className="text-sm font-medium text-gray-900">
                                {product.price.toLocaleString('vi-VN')}đ
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* No Results */}
                {suggestions.length === 0 && !isSearching && (
                  <div className="p-4 text-center">
                    <Package className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500 mb-2">Không tìm thấy hàng hóa phù hợp</p>
                    <button
                      type="button"
                      onClick={() => setShowCategoryModal(true)}
                      className="inline-flex items-center text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      <Grid3X3 className="h-4 w-4 mr-1" />
                      Duyệt theo phân loại
                    </button>
                  </div>
                )}

                {/* Browse by Category Link */}
                {suggestions.length > 0 && (
                  <div className="border-t border-gray-200 p-2">
                    <button
                      type="button"
                      onClick={() => setShowCategoryModal(true)}
                      className="w-full text-center text-sm text-blue-600 hover:text-blue-700 font-medium py-1"
                    >
                      Xem danh sách theo phân loại →
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Category Modal will be rendered here */}
      {showCategoryModal && (
        <CategoryProductModal
          isOpen={showCategoryModal}
          onClose={() => setShowCategoryModal(false)}
          onSelectProduct={handleSelectProduct}
          allProducts={allProducts}
        />
      )}
    </>
  );
}

// Category Product Modal Component
interface CategoryProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct: (product: ProductSuggestion) => void;
  allProducts: ProductSuggestion[];
}

function CategoryProductModal({ isOpen, onClose, onSelectProduct, allProducts }: CategoryProductModalProps) {
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [filteredProducts, setFilteredProducts] = useState<ProductSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const itemsPerPage = 20;

  useEffect(() => {
    if (isOpen && allProducts.length > 0) {
      extractCategories();
    }
  }, [isOpen, allProducts]);

  useEffect(() => {
    if (selectedCategory) {
      filterProducts();
    }
  }, [selectedCategory, searchQuery, allProducts]);

  const extractCategories = () => {
    const uniqueCategories = Array.from(new Set(
      allProducts
        .map(p => p.category)
        .filter(Boolean)
    )).sort();
    
    setCategories(uniqueCategories);
  };

  const filterProducts = () => {
    setIsLoading(true);
    
    let filtered = allProducts;
    
    if (selectedCategory) {
      filtered = filtered.filter(p => p.category === selectedCategory);
    }
    
    if (searchQuery) {
      const query = normalizeVietnamese(searchQuery.toLowerCase());
      filtered = filtered.filter(p => 
        normalizeVietnamese(p.name.toLowerCase()).includes(query) ||
        p.sku.toLowerCase().includes(query) ||
        (p.barcode && p.barcode.includes(searchQuery))
      );
    }
    
    // Sort by name
    filtered.sort((a, b) => a.name.localeCompare(b.name));
    
    setFilteredProducts(filtered);
    setCurrentPage(0);
    setIsLoading(false);
  };

  const paginatedProducts = filteredProducts.slice(
    currentPage * itemsPerPage,
    (currentPage + 1) * itemsPerPage
  );

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        <div className="fixed inset-0 transition-opacity" onClick={onClose}>
          <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
        </div>

        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-6xl sm:w-full">
          <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">
                Danh sách Hàng hóa theo Phân loại
              </h3>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Categories Sidebar */}
              <div className="lg:col-span-1">
                <div className="mb-4">
                  <input
                    type="text"
                    placeholder="Tìm kiếm..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                
                <h4 className="text-sm font-medium text-gray-900 mb-3">Phân loại</h4>
                <div className="space-y-1 max-h-96 overflow-y-auto">
                  <button
                    onClick={() => setSelectedCategory('')}
                    className={cn(
                      "w-full text-left px-3 py-2 text-sm rounded-md transition-colors",
                      !selectedCategory
                        ? "bg-blue-100 text-blue-700 font-medium"
                        : "text-gray-700 hover:bg-gray-100"
                    )}
                  >
                    Tất cả ({allProducts.length})
                  </button>
                  
                  {categories.map((category) => {
                    const count = allProducts.filter(p => p.category === category).length;
                    return (
                      <button
                        key={category}
                        onClick={() => setSelectedCategory(category)}
                        className={cn(
                          "w-full text-left px-3 py-2 text-sm rounded-md transition-colors flex items-center justify-between",
                          selectedCategory === category
                            ? "bg-blue-100 text-blue-700 font-medium"
                            : "text-gray-700 hover:bg-gray-100"
                        )}
                      >
                        <span>{category}</span>
                        <span className="text-xs text-gray-500">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Products List */}
              <div className="lg:col-span-3">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-medium text-gray-900">
                    {selectedCategory ? `${selectedCategory}` : 'Tất cả sản phẩm'} 
                    <span className="text-gray-500 font-normal ml-1">({filteredProducts.length} sản phẩm)</span>
                  </h4>
                  
                  {filteredProducts.length > itemsPerPage && (
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                        disabled={currentPage === 0}
                        className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                      >
                        <ChevronDown className="h-4 w-4 rotate-90" />
                      </button>
                      <span className="text-sm text-gray-600">
                        {currentPage + 1} / {totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage(Math.min(totalPages - 1, currentPage + 1))}
                        disabled={currentPage === totalPages - 1}
                        className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                      >
                        <ChevronDown className="h-4 w-4 -rotate-90" />
                      </button>
                    </div>
                  )}
                </div>
                
                {isLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 text-gray-400 animate-spin" />
                  </div>
                ) : (
                  <div className="max-h-96 overflow-y-auto">
                    <div className="grid grid-cols-1 gap-2">
                      {paginatedProducts.map((product) => (
                        <button
                          key={product.id}
                          onClick={() => {
                            onSelectProduct(product);
                            onClose();
                          }}
                          className="w-full text-left p-3 border border-gray-200 rounded-lg hover:border-blue-300 hover:bg-blue-50 transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  {product.name}
                                </p>
                                <StockStatusBadge 
                                  stock={product.stock} 
                                  lowStockThreshold={product.lowStockThreshold || 5}
                                />
                              </div>
                              <p className="text-xs text-gray-500">
                                <strong>SKU: {product.sku}</strong>
                                | Tồn: {product.stock || 0} {product.unit || 'cái'}
                              </p>
                            </div>
                            <div className="text-right ml-2">
                              {product.price && (
                                <p className="text-sm font-medium text-gray-900">
                                  {product.price.toLocaleString('vi-VN')}đ
                                </p>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                    
                    {paginatedProducts.length === 0 && (
                      <div className="text-center py-8">
                        <Package className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-500">
                          {searchQuery ? 'Không tìm thấy sản phẩm phù hợp' : 'Không có sản phẩm trong phân loại này'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
