import { useState, useEffect, useCallback } from 'react';
import { collection, query, onSnapshot } from 'firebase/firestore';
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

  /**
   * Client-side search using already-loaded products.
   * Strategy:
   *   1. Normalize query + each product's name to non-diacritic lowercase
   *   2. Exact SKU/barcode match \u2192 relevance 3
   *   3. Prefix on SKU/name \u2192 relevance 2
   *   4. Substring on name/sku/barcode \u2192 relevance 1
   *   5. Sort desc by relevance, return top N
   * No Firestore round-trip = instant (<10ms).
   */
  const search = useCallback(async (q: string, options?: { limit?: number; warehouse?: string; category?: string }) => {
    if (!orgId || !q || q.length < 1) return [];

    const max = options?.limit ?? 15;
    const queryRaw = q.trim();
    const queryNorm = normalizeVietnamese(queryRaw);
    const queryLower = queryRaw.toLowerCase();

    const scored: (Product & { _relevance: number })[] = [];

    for (const p of products) {
      // Apply category filter
      if (options?.category && p.category !== options.category) continue;

      const skuLower = (p.sku || '').toLowerCase();
      const nameLower = (p.nameLower || normalizeVietnamese(p.name || ''));
      const barcodeLower = (p.barcode || '').toLowerCase();

      let relevance = 0;
      // Exact SKU or barcode
      if (skuLower === queryLower || barcodeLower === queryLower) {
        relevance = 3;
      } else if (skuLower.startsWith(queryLower) || nameLower.startsWith(queryNorm)) {
        // Prefix
        relevance = 2;
      } else if (
        skuLower.includes(queryLower) ||
        nameLower.includes(queryNorm) ||
        barcodeLower.includes(queryLower) ||
        (p.keywords ?? []).some((k) => normalizeVietnamese(String(k)).includes(queryNorm))
      ) {
        relevance = 1;
      }

      if (relevance > 0) {
        scored.push({ ...p, _relevance: relevance });
      }
    }

    scored.sort((a, b) => b._relevance - a._relevance);
    return scored.slice(0, max);
  }, [orgId, products]);

  useEffect(() => {
    if (!orgId) {
      setProducts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    // FIX: don't filter by `active==true` (legacy data uses status:'active' string).
    // Load all, filter client-side. Sort client-side to avoid composite index.
    const q = query(collection(db, 'organizations', orgId, 'products'));

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Product[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        // Skip explicitly inactive products (status === 'inactive' or 'DISCONTINUED' or active === false)
        const status = data.status;
        const isInactive = status === 'inactive' || status === 'DISCONTINUED' || data.active === false;
        if (isInactive) return;
        const sku = data.sku ?? d.id;
        list.push({
          id: d.id,
          sku,
          name: data.name ?? '',
          nameLower: normalizeVietnamese(data.name || ''),
          unit: data.unit,
          cost: data.cost,
          price: data.price,
          category: data.category,
          stock: data.stock ?? data.qty,
          minStock: data.minStock,
          barcode: data.barcode,
          description: data.description,
          image: data.image,
          active: data.active !== false,
          keywords: data.keywords,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          _cachedAt: Date.now(),
        } as Product);
      });
      // Sort by SKU client-side
      list.sort((a, b) => (a.sku || '').localeCompare(b.sku || ''));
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
    }, (err) => {
      console.error('useProducts snapshot error:', err);
      setLoading(false);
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
