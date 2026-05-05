/**
 * useProductSearch — Client‑side fuzzy search (Fuse.js) với fallback Firestore prefix query.
 *
 * Chiến lược:
 *   1. Tải toàn bộ danh sách sản phẩm active của org vào bộ nhớ khi mount (onSnapshot).
 *   2. Khi user gõ, debounce 250ms rồi chạy Fuse.js search (threshold 0.35).
 *   3. Nếu kết quả < 3 phần tử, fallback sang Firestore prefix query (nameLower).
 *   4. Normalize tiếng Việt (bỏ dấu) để tăng khả năng match typo.
 */
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Fuse from 'fuse.js';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ProductSuggestion {
  id: string;
  sku: string;
  name: string;
  unit?: string;
  cost?: number;
  price?: number;
  stock?: number;
  barcode?: string;
  category?: string;
  /** Normalized (lowercase + no diacritics) — internal use */
  _nameNorm?: string;
  /** Aliases / keywords for better matching */
  keywords?: string[];
}

// ─── Normalize tiếng Việt ───────────────────────────────────────────────────

/**
 * Chuyển chuỗi về dạng không dấu, chữ thường.
 * VD: "Nước rửa chén" → "nuoc rua chen"
 */
export function normalizeVietnamese(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Bỏ combining diacritical marks
    .replace(/đ/gi, 'd')             // đ → d
    .toLowerCase()
    .trim();
}

// ─── Hook ───────────────────────────────────────────────────────────────────

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút
const MIN_QUERY_LEN = 1;
const FALLBACK_THRESHOLD = 3; // Nếu Fuse trả về < 3 kết quả → gọi Firestore
const MAX_SUGGESTIONS = 10;
const DEBOUNCE_MS = 250;

export function useProductSearch(orgId: string | null) {
  const [allProducts, setAllProducts] = useState<ProductSuggestion[]>([]);
  const [suggestions, setSuggestions] = useState<ProductSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firestoreCacheRef = useRef<Map<string, { data: ProductSuggestion[]; at: number }>>(new Map());

  // Tải danh sách sản phẩm một lần khi mount
  useEffect(() => {
    if (!orgId) {
      setAllProducts([]);
      return;
    }

    const q = query(
      collection(db, 'organizations', orgId, 'products'),
      where('active', '==', true),
      orderBy('name', 'asc'),
    );

    const unsub = onSnapshot(q, (snap) => {
      const list: ProductSuggestion[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          sku: data.sku || '',
          name: data.name || '',
          unit: data.unit,
          cost: data.cost,
          price: data.price,
          stock: data.stock ?? data.qty,
          barcode: data.barcode,
          category: data.category,
          keywords: data.keywords || [],
          _nameNorm: normalizeVietnamese(data.name || ''),
        };
      });
      setAllProducts(list);
    });

    return () => unsub();
  }, [orgId]);

  // Fuse instance — rebuild khi danh sách thay đổi
  const fuse = useMemo(
    () =>
      new Fuse<ProductSuggestion>(allProducts, {
        keys: [
          { name: '_nameNorm', weight: 0.6 },
          { name: 'sku', weight: 0.25 },
          { name: 'keywords', weight: 0.15 },
        ],
        threshold: 0.35,       // 0 = exact, 1 = anything
        includeScore: true,
        minMatchCharLength: 1,
        ignoreLocation: true,  // Tìm ở bất kỳ vị trí trong chuỗi
      }),
    [allProducts],
  );

  // Fallback Firestore prefix search
  const firestoreSearch = useCallback(
    async (q: string): Promise<ProductSuggestion[]> => {
      if (!orgId) return [];

      const cacheKey = `${orgId}:${q}`;
      const cached = firestoreCacheRef.current.get(cacheKey);
      if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;

      try {
        const qNorm = normalizeVietnamese(q);
        const snap = await getDocs(
          query(
            collection(db, 'organizations', orgId, 'products'),
            where('active', '==', true),
            where('nameLower', '>=', qNorm),
            where('nameLower', '<=', qNorm + '\uf8ff'),
            limit(MAX_SUGGESTIONS),
          ),
        );

        const data: ProductSuggestion[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            sku: v.sku || '',
            name: v.name || '',
            unit: v.unit,
            cost: v.cost,
            stock: v.stock ?? v.qty,
            barcode: v.barcode,
            category: v.category,
            _nameNorm: normalizeVietnamese(v.name || ''),
          };
        });

        firestoreCacheRef.current.set(cacheKey, { data, at: Date.now() });
        return data;
      } catch {
        return [];
      }
    },
    [orgId],
  );

  // Hàm search chính — được gọi sau debounce
  const doSearch = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim();
      if (q.length < MIN_QUERY_LEN) {
        setSuggestions([]);
        setIsSearching(false);
        return;
      }

      const qNorm = normalizeVietnamese(q);

      // 1. Client-side Fuse.js (tức thì)
      const fuseResults = fuse
        .search(qNorm)
        .slice(0, MAX_SUGGESTIONS)
        .map((r) => r.item);

      setSuggestions(fuseResults);

      // 2. Nếu ít kết quả → fallback Firestore
      if (fuseResults.length < FALLBACK_THRESHOLD) {
        setIsSearching(true);
        try {
          const fbResults = await firestoreSearch(q);
          // Merge: ưu tiên Fuse, bổ sung kết quả Firestore chưa có
          const ids = new Set(fuseResults.map((p) => p.id));
          const merged = [
            ...fuseResults,
            ...fbResults.filter((p) => !ids.has(p.id)),
          ].slice(0, MAX_SUGGESTIONS);
          setSuggestions(merged);
        } finally {
          setIsSearching(false);
        }
      }
    },
    [fuse, firestoreSearch],
  );

  // API dành cho component
  const search = useCallback(
    (rawQuery: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);

      if (!rawQuery.trim()) {
        setSuggestions([]);
        return;
      }

      debounceRef.current = setTimeout(() => doSearch(rawQuery), DEBOUNCE_MS);
    },
    [doSearch],
  );

  const clearSuggestions = useCallback(() => setSuggestions([]), []);

  return {
    suggestions,
    isSearching,
    search,
    clearSuggestions,
    /** Danh sách đầy đủ — dùng cho lookup theo SKU/barcode */
    allProducts,
  };
}
