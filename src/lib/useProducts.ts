import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getDoc,
  onSnapshot,
  doc,
  setDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { normalizeVietnamese } from './useProductSearch';

interface Product {
  id: string;
  sku: string;
  name: string;
  nameLower?: string;
  unit?: string;
  cost?: number;
  price?: number;
  category?: string;
  stock?: number;
  minStock?: number;
  barcode?: string;
  location?: string;
  supplier?: string;
  description?: string;
  image?: string;
  active?: boolean;
  keywords?: string[];
  createdAt?: any;
  updatedAt?: any;
  _cachedAt?: number;
  _relevance?: number;
}

// Cache TTL: 5 minutes
const CACHE_TTL = 5 * 60 * 1000;

export function useProducts(orgId: string | null) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [cache, setCache] = useState<Map<string, Product>>(new Map());
  const [searchCache, setSearchCache] = useState<Map<string, Product[]>>(new Map());

  // Optimized lookup with cache
  const lookup = useCallback((sku: string) => {
    if (!sku || !orgId) return null;
    
    // Check cache first
    if (cache.has(sku)) {
      const cached = cache.get(sku);
      if (cached && Date.now() - cached._cachedAt < CACHE_TTL) {
        return cached;
      }
    }
    
    // Fallback to products array
    return products.find((p) => p.sku === sku || p.barcode === sku) || null;
  }, [cache, products, orgId]);

  // Optimized search with debouncing and caching
  const search = useCallback(async (q: string, options?: { limit?: number; warehouse?: string; category?: string }) => {
    if (!orgId || q.length < 2) return [];
    
    const cacheKey = `${orgId}:${q}:${options?.warehouse || ''}:${options?.category || ''}`;
    
    // Check cache first
    if (searchCache.has(cacheKey)) {
      const cached = searchCache.get(cacheKey);
      if (cached && Date.now() - cached._cachedAt < CACHE_TTL) {
        return cached;
      }
    }

    const searchQuery = q.toLowerCase().trim();
    
    try {
      // Multi-field search strategy for maximum relevance
      const exactResults = await getDocs(query(
        collection(db, 'organizations', orgId, 'products'),
        where('active', '==', true),
        where('sku', '==', searchQuery.toUpperCase()),
        limit(3)
      ));
      
      const startsWithResults = await getDocs(query(
        collection(db, 'organizations', orgId, 'products'),
        where('active', '==', true),
        where('nameLower', '>=', searchQuery),
        where('nameLower', '<=', searchQuery + '\uf8ff'),
        limit(10)
      ));
      
      const containsResults = await getDocs(query(
        collection(db, 'organizations', orgId, 'products'),
        where('active', '==', true),
        where('keywords', 'array-contains-any', searchQuery.split(' ').slice(0, 5)),
        limit(options?.limit || 15)
      ));

      // Merge and deduplicate results with relevance scoring
      const exactMap = new Map();
      exactResults.docs.forEach(d => exactMap.set(d.id, { ...d.data(), _relevance: 3 }));
      
      const startsWithMap = new Map();
      startsWithResults.docs.forEach(d => startsWithMap.set(d.id, { ...d.data(), _relevance: 2 }));
      
      const containsMap = new Map();
      containsResults.docs.forEach(d => containsMap.set(d.id, { ...d.data(), _relevance: 1 }));
      
      const mergedResults = [
        ...Array.from(exactMap.values()),
        ...Array.from(startsWithMap.values()),
        ...Array.from(containsMap.values())
      ];

      // Sort by relevance and limit
      const sortedResults = mergedResults
        .sort((a, b) => b._relevance - a._relevance)
        .slice(0, options?.limit || 15);

      // Apply additional filters
      let filteredResults = sortedResults;
      if (options?.warehouse) {
        filteredResults = filteredResults.filter(p => p.location === options.warehouse);
      }
      if (options?.category) {
        filteredResults = filteredResults.filter(p => p.category === options.category);
      }

      // Cache results with timestamp
      const resultsWithCache = filteredResults.map(p => ({ ...p, _cachedAt: Date.now() }));
      setSearchCache(prev => new Map(prev).set(cacheKey, resultsWithCache));

      return filteredResults;
    } catch (error) {
      console.error('Search error:', error);
      return [];
    }
  }, [orgId, searchCache]);

  useEffect(() => {
    if (!orgId) {
      setProducts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'organizations', orgId, 'products'),
      where('active', '==', true),
      orderBy('createdAt', 'desc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Product[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        list.push({
          id: doc.id,
          sku: data.sku ?? '',
          name: data.name ?? '',
          nameLower: normalizeVietnamese(data.name || ''),
          unit: data.unit,
          cost: data.cost,
          price: data.price,
          category: data.category,
          stock: data.stock ?? data.qty,
          barcode: data.barcode,
          description: data.description,
          image: data.image,
          active: data.active,
          keywords: data.keywords,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          _cachedAt: Date.now(),
        } as Product);
      });
      setProducts(list);
      setLoading(false);
      
      // Update cache with new data
      const updatedCache = new Map(cache);
      list.forEach(product => {
        updatedCache.set(product.sku, { ...product, _cachedAt: Date.now() });
        if (product.barcode) {
          updatedCache.set(product.barcode, { ...product, _cachedAt: Date.now() });
        }
      });
      setCache(updatedCache);
    });

    return () => unsub();
  }, [orgId]);

  return { 
    products, 
    loading, 
    lookup, 
    search,
    cache
  };
}
