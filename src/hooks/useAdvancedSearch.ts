import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Fuse from 'fuse.js';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  getDocs,
  startAfter,
  DocumentData 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';

// Types for advanced search
export interface SearchFilters {
  category?: string;
  status?: string;
  minStock?: number;
  maxStock?: number;
  minPrice?: number;
  maxPrice?: number;
  dateRange?: {
    start: Date;
    end: Date;
  };
  tags?: string[];
  location?: string;
}

export interface SearchResult<T> {
  item: T;
  score: number;
  matches?: Array<{
    key: string;
    value: string;
    indices?: number[];
  }>;
}

export interface UseAdvancedSearchOptions<T> {
  collectionPath: string;
  searchFields: string[];
  filterFields?: string[];
  initialFilters?: SearchFilters;
  pageSize?: number;
  enableFuzzy?: boolean;
  fuzzyThreshold?: number;
  minQueryLength?: number;
  debounceMs?: number;
}

export function useAdvancedSearch<T extends Record<string, any>>({
  collectionPath,
  searchFields,
  filterFields = [],
  initialFilters = {},
  pageSize = 20,
  enableFuzzy = true,
  fuzzyThreshold = 0.3,
  minQueryLength = 2,
  debounceMs = 300
}: UseAdvancedSearchOptions<T>) {
  const { currentOrgId } = useAuth();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>(initialFilters);
  const [results, setResults] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [lastVisible, setLastVisible] = useState<any>(null);
  const [totalCount, setTotalCount] = useState(0);
  
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fuseRef = useRef<Fuse<T> | null>(null);

  // Build Firestore query with filters
  const buildFirestoreQuery = useCallback((searchQuery: string, searchFilters: SearchFilters, paginationLimit?: number, startAfterDoc?: any) => {
    if (!currentOrgId) return null;

    let q = query(
      collection(db, 'organizations', currentOrgId, collectionPath),
      orderBy('createdAt', 'desc')
    );

    // Apply text search filters
    if (searchQuery && searchQuery.length >= minQueryLength) {
      if (!enableFuzzy) {
        // Exact match queries
        q = query(
          q,
          where('nameLower', '>=', searchQuery.toLowerCase()),
          where('nameLower', '<=', searchQuery.toLowerCase() + '\uf8ff')
        );
      }
    }

    // Apply structured filters
    if (searchFilters.category) {
      q = query(q, where('category', '==', searchFilters.category));
    }

    if (searchFilters.status) {
      q = query(q, where('status', '==', searchFilters.status));
    }

    if (searchFilters.minStock !== undefined) {
      q = query(q, where('stock', '>=', searchFilters.minStock));
    }

    if (searchFilters.maxStock !== undefined) {
      q = query(q, where('stock', '<=', searchFilters.maxStock));
    }

    if (searchFilters.minPrice !== undefined) {
      q = query(q, where('price', '>=', searchFilters.minPrice));
    }

    if (searchFilters.maxPrice !== undefined) {
      q = query(q, where('price', '<=', searchFilters.maxPrice));
    }

    if (searchFilters.dateRange) {
      q = query(
        q,
        where('createdAt', '>=', searchFilters.dateRange.start),
        where('createdAt', '<=', searchFilters.dateRange.end)
      );
    }

    if (searchFilters.tags && searchFilters.tags.length > 0) {
      q = query(q, where('tags', 'array-contains-any', searchFilters.tags));
    }

    if (searchFilters.location) {
      q = query(q, where('location', '==', searchFilters.location));
    }

    // Apply pagination
    if (startAfterDoc) {
      q = query(q, startAfter(startAfterDoc));
    }

    q = query(q, limit(paginationLimit || pageSize));

    return q;
  }, [currentOrgId, collectionPath, enableFuzzy, minQueryLength, pageSize]);

  // Initialize Fuse.js for fuzzy search
  useEffect(() => {
    if (!enableFuzzy || !currentOrgId) return;

    const loadInitialData = async () => {
      try {
        const q = query(
          collection(db, 'organizations', currentOrgId, collectionPath),
          orderBy('createdAt', 'desc'),
          limit(1000) // Load initial dataset for fuzzy search
        );

        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          ...(doc.data() as Record<string, any>)
        })) as unknown as T[];

        fuseRef.current = new Fuse(data, {
          keys: searchFields,
          threshold: fuzzyThreshold,
          includeScore: true,
          includeMatches: true,
          minMatchCharLength: minQueryLength,
          ignoreLocation: true,
          shouldSort: true,
          findAllMatches: false
        });
      } catch (error) {
        console.error('Error loading initial data for fuzzy search:', error);
      }
    };

    loadInitialData();
  }, [currentOrgId, collectionPath, searchFields, enableFuzzy, fuzzyThreshold, minQueryLength]);

  // Perform search
  const performSearch = useCallback(async (searchQuery: string, searchFilters: SearchFilters, resetPagination = false) => {
    if (!currentOrgId) return;

    setLoading(true);
    
    try {
      if (enableFuzzy && fuseRef.current && searchQuery.length >= minQueryLength) {
        // Fuzzy search with client-side data
        const fuzzyResults = fuseRef.current.search(searchQuery) as SearchResult<T>[];
        
        // Apply additional filters to fuzzy results
        let filteredResults = fuzzyResults.map(result => result.item);
        
        if (searchFilters.category) {
          filteredResults = filteredResults.filter(item => item.category === searchFilters.category);
        }
        
        if (searchFilters.status) {
          filteredResults = filteredResults.filter(item => item.status === searchFilters.status);
        }
        
        if (searchFilters.minStock !== undefined) {
          filteredResults = filteredResults.filter(item => (item.stock || 0) >= searchFilters.minStock!);
        }
        
        if (searchFilters.maxStock !== undefined) {
          filteredResults = filteredResults.filter(item => (item.stock || 0) <= searchFilters.maxStock!);
        }
        
        if (searchFilters.minPrice !== undefined) {
          filteredResults = filteredResults.filter(item => (item.price || 0) >= searchFilters.minPrice!);
        }
        
        if (searchFilters.maxPrice !== undefined) {
          filteredResults = filteredResults.filter(item => (item.price || 0) <= searchFilters.maxPrice!);
        }

        setResults(filteredResults.slice(0, pageSize));
        setTotalCount(filteredResults.length);
        setHasMore(false);
      } else {
        // Firestore query with filters
        const q = buildFirestoreQuery(searchQuery, searchFilters);
        if (!q) return;

        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          ...(doc.data() as Record<string, any>)
        })) as unknown as T[];

        if (resetPagination) {
          setResults(data);
          setLastVisible(null);
          setHasMore(snapshot.docs.length === pageSize);
        } else {
          setResults(prev => [...prev, ...data]);
          setLastVisible(snapshot.docs[snapshot.docs.length - 1]);
          setHasMore(snapshot.docs.length === pageSize);
        }
      }
    } catch (error) {
      console.error('Search error:', error);
      setResults([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [currentOrgId, enableFuzzy, fuseRef, minQueryLength, pageSize, buildFirestoreQuery]);

  // Debounced search function
  const debouncedSearch = useCallback((searchQuery: string, searchFilters: SearchFilters) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      performSearch(searchQuery, searchFilters, true);
    }, debounceMs);
  }, [performSearch, debounceMs]);

  // Handle query change
  const handleQueryChange = useCallback((newQuery: string) => {
    setQuery(newQuery);
    debouncedSearch(newQuery, filters);
  }, [debouncedSearch, filters]);

  // Handle filter change
  const handleFilterChange = useCallback((newFilters: SearchFilters) => {
    setFilters(newFilters);
    debouncedSearch(query, newFilters);
  }, [debouncedSearch, query]);

  // Load more results
  const loadMore = useCallback(async () => {
    if (!hasMore || loading) return;
    
    setLoading(true);
    try {
      const q = buildFirestoreQuery(query, filters, pageSize + 1, lastVisible);
      if (!q) return;

      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...(doc.data() as Record<string, any>)
      })) as unknown as T[];

      setResults(prev => [...prev, ...data]);
      setLastVisible(snapshot.docs[snapshot.docs.length - 1]);
      setHasMore(snapshot.docs.length === pageSize + 1);
    } catch (error) {
      console.error('Load more error:', error);
    } finally {
      setLoading(false);
    }
  }, [hasMore, loading, query, filters, lastVisible, pageSize, buildFirestoreQuery]);

  // Clear search
  const clearSearch = useCallback(() => {
    setQuery('');
    setFilters(initialFilters);
    setResults([]);
    setTotalCount(0);
    setHasMore(true);
    setLastVisible(null);
  }, [initialFilters]);

  // Get active filters count
  const activeFiltersCount = useMemo(() => {
    return Object.values(filters).filter(value => 
      value !== undefined && value !== null && value !== ''
    ).length;
  }, [filters]);

  // Get search statistics
  const searchStats = useMemo(() => ({
    totalResults: totalCount,
    displayedResults: results.length,
    hasQuery: query.length >= minQueryLength,
    activeFilters: activeFiltersCount,
    isLoading: loading
  } as const), [totalCount, results.length, query, activeFiltersCount, minQueryLength, loading]);

  return {
    // State
    query,
    filters,
    results,
    loading,
    hasMore,
    totalCount,
    
    // Actions
    setQuery: handleQueryChange,
    setFilters: handleFilterChange,
    loadMore,
    clearSearch,
    
    // Computed
    searchStats,
    activeFiltersCount
  };
}

// Helper functions for filter presets
export const filterPresets = {
  lowStock: { minStock: 0, maxStock: 10 },
  outOfStock: { maxStock: 0 },
  highValue: { minPrice: 1000000 },
  recent: { dateRange: { start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), end: new Date() } },
  thisMonth: { dateRange: { start: new Date(new Date().getFullYear(), new Date().getMonth(), 1), end: new Date() } }
};

// Helper function to export search results
export function exportToCSV<T>(data: T[], filename: string, fields: (keyof T)[]) {
  if (data.length === 0) return;

  const headers = fields.join(',');
  const csvContent = [
    headers,
    ...data.map(item => 
      fields.map(field => {
        const value = item[field];
        if (value === null || value === undefined) return '';
        if (typeof value === 'string') return `"${value.replace(/"/g, '""')}"`;
        if (typeof value === 'object') return `"${JSON.stringify(value).replace(/"/g, '""')}"`;
        return value.toString();
      }).join(',')
    )
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
