import React, { useState } from 'react';
import ProductAutocomplete from './ProductAutocomplete';
import { ProductSuggestion } from '../../lib/useProductSearch';

export default function ProductAutocompleteTest() {
  const [selectedProduct, setSelectedProduct] = useState<ProductSuggestion | null>(null);

  const handleProductSelect = (product: ProductSuggestion) => {
    setSelectedProduct(product);
    console.log('Selected product:', product);
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">Product Autocomplete Test</h2>
      
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Basic Autocomplete
          </label>
          <ProductAutocomplete
            onChange={handleProductSelect}
            placeholder="Nhập SKU hoặc Tên hàng..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            With Stock Info Disabled
          </label>
          <ProductAutocomplete
            onChange={handleProductSelect}
            placeholder="Nhập SKU hoặc Tên hàng..."
            showStockInfo={false}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Without Recent Products
          </label>
          <ProductAutocomplete
            onChange={handleProductSelect}
            placeholder="Nhập SKU hoặc Tên hàng..."
            showRecentProducts={false}
          />
        </div>

        {selectedProduct && (
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
            <h3 className="font-medium text-green-900 mb-2">Selected Product:</h3>
            <pre className="text-sm text-green-800 whitespace-pre-wrap">
              {JSON.stringify(selectedProduct, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
