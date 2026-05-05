import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  doc, 
  getDoc, 
  collection, 
  query, 
  where, 
  limit, 
  getDocs,
  onSnapshot,
  orderBy,
  updateDoc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';

export interface ProductInfo {
  id: string;
  sku: string;
  name: string;
  unit?: string;
  stock?: number;
  status?: 'active' | 'discontinued';
  lowStockThreshold?: number;
  price?: number;
  category?: string;
  barcode?: string;
  description?: string;
  weight?: number;
  dimensions?: {
    length?: number;
    width?: number;
    height?: number;
  };
  location?: string;
  binLocation?: string;
  lastUsedAt?: any;
}

export interface UseProductAutoFillOptions {
  onProductFound?: (product: ProductInfo) => void;
  onProductNotFound?: (sku: string) => void;
  onMultipleFound?: (products: ProductInfo[]) => void;
  onLoadingChange?: (loading: boolean) => void;
  onError?: (error: Error) => void;
  debounceMs?: number;
  minSkuLength?: number;
  orgId?: string;
}

export function useProductAutoFill(options: UseProductAutoFillOptions = {}) {
  const {
    onProductFound,
    onProductNotFound,
    onMultipleFound,
    onLoadingChange,
    onError,
    debounceMs = 200,
    minSkuLength = 1,
    orgId: propOrgId
  } = options;

  const { currentOrgId } = useAuth();
  const organizationId = propOrgId || currentOrgId;
  
  const [isLoading, setIsLoading] = useState(false);
  const [lastSearchedSku, setLastSearchedSku] = useState<string | null>(null);
  const [productCache, setProductCache] = useState<Map<string, ProductInfo>>(new Map());
  const [recentProducts, setRecentProducts] = useState<ProductInfo[]>([]);
  
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Load recent products on mount
  useEffect(() => {
    if (!organizationId) return;

    const q = query(
      collection(db, 'organizations', organizationId, 'products'),
      where('lastUsedAt', '!=', null),
      orderBy('lastUsedAt', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const products = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        lastUsedAt: doc.data().lastUsedAt?.toDate?.() || new Date()
      } as ProductInfo));
      
      setRecentProducts(products);
    });

    return () => unsubscribe();
  }, [organizationId]);

  // Search product by SKU (exact match preferred)
  const searchProductBySku = useCallback(async (sku: string): Promise<ProductInfo | null> => {
    if (!organizationId || !sku || sku.length < minSkuLength) {
      return null;
    }

    // Check cache first
    const cacheKey = `${organizationId}:${sku}`;
    if (productCache.has(cacheKey)) {
      return productCache.get(cacheKey)!;
    }

    setIsLoading(true);
    
    try {
      // Cancel previous request if still pending
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      abortControllerRef.current = new AbortController();

      // Try exact SKU match first
      const exactQuery = query(
        collection(db, 'organizations', organizationId, 'products'),
        where('sku', '==', sku),
        where('active', '==', true),
        limit(1)
      );

      const exactSnapshot = await getDocs(exactQuery);
      
      if (!exactSnapshot.empty) {
        const product = {
          id: exactSnapshot.docs[0].id,
          ...exactSnapshot.docs[0].data()
        } as ProductInfo;

        // Update cache
        setProductCache(prev => new Map(prev).set(cacheKey, product));
        
        // Update last used at
        await updateLastUsedAt(product.id);
        
        return product;
      }

      // Try barcode match
      const barcodeQuery = query(
        collection(db, 'organizations', organizationId, 'products'),
        where('barcode', '==', sku),
        where('active', '==', true),
        limit(1)
      );

      const barcodeSnapshot = await getDocs(barcodeQuery);
      
      if (!barcodeSnapshot.empty) {
        const product = {
          id: barcodeSnapshot.docs[0].id,
          ...barcodeSnapshot.docs[0].data()
        } as ProductInfo;

        setProductCache(prev => new Map(prev).set(cacheKey, product));
        await updateLastUsedAt(product.id);
        
        return product;
      }

      // Try prefix search on name
      const nameQuery = query(
        collection(db, 'organizations', organizationId, 'products'),
        where('name', '>=', sku),
        where('name', '<=', sku + '\uf8ff'),
        where('active', '==', true),
        orderBy('name'),
        limit(5)
      );

      const nameSnapshot = await getDocs(nameQuery);
      
      if (!nameSnapshot.empty) {
        const products = nameSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as ProductInfo));

        // Cache all results
        products.forEach(p => {
          setProductCache(prev => new Map(prev).set(`${organizationId}:${p.sku}`, p));
        });

        if (products.length === 1) {
          await updateLastUsedAt(products[0].id);
          return products[0];
        } else {
          // Multiple products found - let parent handle
          if (onMultipleFound) {
            onMultipleFound(products);
          }
          return null;
        }
      }

      // No product found
      return null;

    } catch (error) {
      console.error('Error searching product by SKU:', error);
      if (onError) {
        onError(error as Error);
      }
      return null;
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  }, [organizationId, minSkuLength, onProductFound, onMultipleFound, onError]);

  // Update last used timestamp
  const updateLastUsedAt = useCallback(async (productId: string) => {
    try {
      const productRef = doc(db, 'organizations', organizationId, 'products', productId);
      await updateDoc(productRef, {
        lastUsedAt: new Date()
      });
    } catch (error) {
      console.error('Error updating last used at:', error);
    }
  }, [organizationId]);

  // Debounced search function
  const searchProduct = useCallback((sku: string) => {
    if (!sku || sku.length < minSkuLength) {
      setLastSearchedSku(null);
      return;
    }

    setLastSearchedSku(sku);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(async () => {
      const product = await searchProductBySku(sku);
      
      if (product) {
        if (onProductFound) {
          onProductFound(product);
        }
      } else {
        if (onProductNotFound) {
          onProductNotFound(sku);
        }
      }
    }, debounceMs);
  }, [searchProductBySku, minSkuLength, debounceMs, onProductFound, onProductNotFound]);

  // Notify loading state changes
  useEffect(() => {
    if (onLoadingChange) {
      onLoadingChange(isLoading);
    }
  }, [isLoading, onLoadingChange]);

  // Clear cache when organization changes
  useEffect(() => {
    setProductCache(new Map());
    setRecentProducts([]);
  }, [organizationId]);

  return {
    searchProduct,
    isLoading,
    lastSearchedSku,
    recentProducts,
    productCache,
    clearCache: () => setProductCache(new Map()),
    clearRecentProducts: () => setRecentProducts([])
  };
}

// Helper function to format product info for display
export function formatProductForDisplay(product: ProductInfo): {
  name: string;
  unit: string;
  stock: number;
  status: string;
  location: string;
  binLocation: string;
  price: number;
  category: string;
  barcode: string;
  lowStockThreshold: number;
} {
  return {
    name: product.name,
    unit: product.unit || 'cái',
    stock: product.stock || 0,
    status: product.status || 'active',
    location: product.location || '',
    binLocation: product.binLocation || '',
    price: product.price || 0,
    category: product.category || '',
    barcode: product.barcode || '',
    lowStockThreshold: product.lowStockThreshold || 5
  };
}

// Helper function to check if product is available
export function isProductAvailable(product: ProductInfo): boolean {
  return product.status === 'active' && (product.stock || 0) > 0;
}

// Helper function to get stock status
export function getStockStatus(product: ProductInfo): {
  stock: number;
  status: 'in-stock' | 'low-stock' | 'out-of-stock' | 'discontinued';
  label: string;
  color: string;
  bgColor: string;
} {
  const stock = product.stock || 0;
  const lowStockThreshold = product.lowStockThreshold || 5;
  
  if (product.status === 'discontinued') {
    return {
      stock,
      status: 'discontinued',
      label: 'Ngừng kinh doanh',
      color: 'text-gray-600',
      bgColor: 'bg-gray-100'
    };
  }

  if (stock === 0) {
    return {
      stock,
      status: 'out-of-stock',
      label: 'Hết hàng',
      color: 'text-red-700',
      bgColor: 'bg-red-100'
    };
  }

  if (stock <= lowStockThreshold) {
    return {
      stock,
      status: 'low-stock',
      label: 'Tồn thấp',
      color: 'text-orange-700',
      bgColor: 'bg-orange-100'
    };
  }

  return {
    stock,
    status: 'in-stock',
    label: 'Còn hàng',
    color: 'text-green-700',
    bgColor: 'bg-green-100'
  };
}


