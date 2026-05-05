import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

export interface ProductOption {
  sku: string;
  name: string;
  barcode?: string;
  unit?: string;
  category?: string;
  cost?: number;
  price?: number;
  qty?: number;
  status?: string;
  lot?: boolean;
  serial?: boolean;
  isExpiryRequired?: boolean;
  minStock?: number;
}

/**
 * Real-time hook to fetch products catalog for an org.
 * Returns products sorted by SKU, plus a lookup function.
 */
export function useProducts(orgId: string | null) {
  const [products, setProducts] = useState<ProductOption[]>([]);

  useEffect(() => {
    if (!orgId) {
      setProducts([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'organizations', orgId, 'products'),
      (snap) => {
        const list: ProductOption[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            sku: d.id,
            name: data.name ?? '',
            barcode: data.barcode,
            unit: data.unit,
            category: data.category,
            cost: data.cost,
            price: data.price,
            qty: data.qty,
            status: data.status,
            lot: data.lot,
            serial: data.serial,
            isExpiryRequired: data.isExpiryRequired,
            minStock: data.minStock,
          });
        });
        list.sort((a, b) => a.sku.localeCompare(b.sku));
        setProducts(list);
      },
      (err) => console.error('useProducts snapshot error:', err),
    );
    return () => unsub();
  }, [orgId]);

  // Index by sku and barcode for O(1) lookup
  const indexes = useMemo(() => {
    const bySku: Record<string, ProductOption> = {};
    const byBarcode: Record<string, ProductOption> = {};
    for (const p of products) {
      bySku[p.sku] = p;
      bySku[p.sku.toLowerCase()] = p;
      if (p.barcode) byBarcode[p.barcode] = p;
    }
    return { bySku, byBarcode };
  }, [products]);

  /**
   * Look up a product by SKU (case-insensitive) or barcode.
   * Returns undefined if not found.
   */
  const lookup = (skuOrBarcode: string): ProductOption | undefined => {
    if (!skuOrBarcode) return undefined;
    const trimmed = skuOrBarcode.trim();
    return indexes.bySku[trimmed] ?? indexes.bySku[trimmed.toLowerCase()] ?? indexes.byBarcode[trimmed];
  };

  /**
   * Fuzzy search by SKU / name / barcode.
   * Returns top N matches.
   */
  const search = (q: string, limit = 20): ProductOption[] => {
    if (!q) return products.slice(0, limit);
    const lower = q.toLowerCase();
    return products
      .filter((p) =>
        p.sku.toLowerCase().includes(lower) ||
        p.name.toLowerCase().includes(lower) ||
        (p.barcode ?? '').toLowerCase().includes(lower),
      )
      .slice(0, limit);
  };

  return { products, lookup, search };
}
