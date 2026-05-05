import React, { useState, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { 
  Search, 
  Package, 
  X, 
  ChevronDown,
  Grid3X3,
  Loader2
} from 'lucide-react';
import { collection, query, where, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  unit: string;
}

interface ProductSelectProps {
  value?: string;
  onChange: (sku: string, productName: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export default function ProductSelect({ 
  value, 
  onChange, 
  placeholder = "Nhập SKU hoặc Tên hàng...", 
  className,
  disabled = false
}: ProductSelectProps) {
  const [inputValue, setInputValue] = useState(value || '');
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Search products by keyword
  const searchProducts = async (keyword: string) => {
    if (!keyword.trim()) {
      setSuggestions([]);
      return;
    }

    setIsLoading(true);
    try {
      const productsRef = collection(db, 'products');
      
      // Search by SKU (exact match and prefix)
      const skuQuery = query(
        productsRef,
        where('sku', '>=', keyword.toUpperCase()),
        where('sku', '<=', keyword.toUpperCase() + '\uf8ff'),
        where('active', '==', true),
        limit(10)
      );
      
      // Search by name (contains)
      const nameQuery = query(
        productsRef,
        where('nameLower', '>=', keyword.toLowerCase()),
        where('nameLower', '<=', keyword.toLowerCase() + '\uf8ff'),
        where('active', '==', true),
        limit(10)
      );

      const [skuSnapshot, nameSnapshot] = await Promise.all([
        getDocs(skuQuery),
        getDocs(nameQuery)
      ]);

      const skuResults = skuSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Product[];

      const nameResults = nameSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Product[];

      // Combine and remove duplicates
      const allResults = [...skuResults, ...nameResults];
      const uniqueResults = allResults.filter((product, index, self) =>
        index === self.findIndex(p => p.id === product.id)
      );

      setSuggestions(uniqueResults.slice(0, 10));
    } catch (error) {
      console.error('Error searching products:', error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (inputValue && isOpen) {
        searchProducts(inputValue);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [inputValue, isOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    setIsOpen(true);
    
    if (!value) {
      setSuggestions([]);
      setSelectedProduct(null);
      onChange('', '');
    }
  };

  const handleSelectProduct = (product: Product) => {
    setInputValue(product.sku);
    setSelectedProduct(product);
    setIsOpen(false);
    onChange(product.sku, product.name);
  };

  const handleInputFocus = () => {
    setIsOpen(true);
    if (inputValue) {
      searchProducts(inputValue);
    }
  };

  const clearSelection = () => {
    setInputValue('');
    setSelectedProduct(null);
    setSuggestions([]);
    onChange('', '');
    inputRef.current?.focus();
  };

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            {isLoading ? (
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
              title="Danh sách hàng hóa"
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Selected Product Info */}
        {selectedProduct && (
          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900">{selectedProduct.name}</p>
                <p className="text-xs text-blue-700">
                  SKU: {selectedProduct.sku} | Tồn kho: {selectedProduct.stock} {selectedProduct.unit}
                </p>
              </div>
              <Package className="h-4 w-4 text-blue-600" />
            </div>
          </div>
        )}

        {/* Suggestions Dropdown */}
        {isOpen && suggestions.length > 0 && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-auto">
            <div className="p-1">
              {suggestions.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => handleSelectProduct(product)}
                  className="w-full px-3 py-2 text-left hover:bg-gray-50 rounded-md transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {product.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        SKU: {product.sku} | {product.category}
                      </p>
                    </div>
                    <div className="text-right ml-2">
                      <p className="text-sm font-medium text-gray-900">
                        {product.price.toLocaleString('vi-VN')}đ
                      </p>
                      <p className="text-xs text-gray-500">
                        Tồn: {product.stock}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            
            <div className="border-t border-gray-200 p-2">
              <button
                type="button"
                onClick={() => setShowCategoryModal(true)}
                className="w-full text-center text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                Xem danh sách theo phân loại →
              </button>
            </div>
          </div>
        )}

        {/* No Results */}
        {isOpen && inputValue && !isLoading && suggestions.length === 0 && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg">
            <div className="p-4 text-center">
              <Package className="h-8 w-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Không tìm thấy hàng hóa phù hợp</p>
              <button
                type="button"
                onClick={() => setShowCategoryModal(true)}
                className="mt-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                Xem danh sách hàng hóa
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Category Modal will be rendered here */}
      {showCategoryModal && (
        <CategoryProductModal
          isOpen={showCategoryModal}
          onClose={() => setShowCategoryModal(false)}
          onSelectProduct={handleSelectProduct}
        />
      )}
    </>
  );
}

// Category Product Modal Component
interface CategoryProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

function CategoryProductModal({ isOpen, onClose, onSelectProduct }: CategoryProductModalProps) {
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadCategories();
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedCategory) {
      loadProductsByCategory(selectedCategory);
    }
  }, [selectedCategory]);

  const loadCategories = async () => {
    try {
      // This would typically fetch from a categories collection
      // For now, using common categories
      const commonCategories = [
        'Thực phẩm & Đồ uống',
        'Đồ điện tử',
        'Quần áo',
        'Sức khỏe & Làm đẹp',
        'Nhà cửa & Đời sống',
        'Sách & Văn phòng phẩm',
        'Đồ chơi & Giải trí',
        'Thể thao & Dã ngoại'
      ];
      setCategories(commonCategories);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const loadProductsByCategory = async (category: string) => {
    setIsLoading(true);
    try {
      const productsRef = collection(db, 'products');
      const q = query(
        productsRef,
        where('category', '==', category),
        where('active', '==', true),
        orderBy('name'),
        limit(50)
      );
      
      const snapshot = await getDocs(q);
      const productList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Product[];
      
      setProducts(productList);
    } catch (error) {
      console.error('Error loading products:', error);
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        <div className="fixed inset-0 transition-opacity" onClick={onClose}>
          <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
        </div>

        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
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

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* Categories Sidebar */}
              <div className="md:col-span-1">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Phân loại</h4>
                <div className="space-y-1">
                  {categories.map((category) => (
                    <button
                      key={category}
                      onClick={() => setSelectedCategory(category)}
                      className={cn(
                        "w-full text-left px-3 py-2 text-sm rounded-md transition-colors",
                        selectedCategory === category
                          ? "bg-blue-100 text-blue-700 font-medium"
                          : "text-gray-700 hover:bg-gray-100"
                      )}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              {/* Products List */}
              <div className="md:col-span-3">
                {selectedCategory ? (
                  <>
                    <h4 className="text-sm font-medium text-gray-900 mb-3">
                      {selectedCategory} ({products.length} sản phẩm)
                    </h4>
                    
                    {isLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 text-gray-400 animate-spin" />
                      </div>
                    ) : (
                      <div className="max-h-96 overflow-y-auto">
                        <div className="grid grid-cols-1 gap-2">
                          {products.map((product) => (
                            <button
                              key={product.id}
                              onClick={() => {
                                onSelectProduct(product);
                                onClose();
                              }}
                              className="w-full text-left p-3 border border-gray-200 rounded-lg hover:border-blue-300 hover:bg-blue-50 transition-colors"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <p className="text-sm font-medium text-gray-900">
                                    {product.name}
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    SKU: {product.sku} | Tồn: {product.stock} {product.unit}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-sm font-medium text-gray-900">
                                    {product.price.toLocaleString('vi-VN')}đ
                                  </p>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                        
                        {products.length === 0 && (
                          <div className="text-center py-8">
                            <Package className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                            <p className="text-sm text-gray-500">
                              Không có sản phẩm trong phân loại này
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-8">
                    <Grid3X3 className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">
                      Chọn phân loại để xem danh sách sản phẩm
                    </p>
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
