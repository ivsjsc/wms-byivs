/**
 * useStockLedger.ts — React hook for reading stockLedger and inventoryBalances
 * WMS by IVS — P1 Core Inventory
 *
 * These hooks are READ-ONLY. All writes must go through stockService.ts.
 */

import {
  collection,
  collectionGroup,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentSnapshot,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { InventoryBalance, StockLedgerEntry } from '../types/inventory';

// ─── Inventory Balances Hook ──────────────────────────────────────────────

interface UseInventoryBalancesOptions {
  orgId: string | null;
  locationId?: string;      // Filter by location
  sku?: string;             // Filter by SKU
  pageSize?: number;
}

interface UseInventoryBalancesResult {
  balances: InventoryBalance[];
  loading: boolean;
  error: string | null;
}

export function useInventoryBalances(
  db: Firestore,
  opts: UseInventoryBalancesOptions,
): UseInventoryBalancesResult {
  const { orgId, locationId, sku, pageSize = 50 } = opts;
  const [balances, setBalances] = useState<InventoryBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) {
      setBalances([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(db, `organizations/${orgId}/inventoryBalances`);

    let q = query(colRef, limit(pageSize));

    if (locationId) {
      q = query(q, where('locationId', '==', locationId));
    }
    if (sku) {
      q = query(q, where('sku', '==', sku));
    }

    const unsub = onSnapshot(
      q,
      (snap) => {
        setBalances(
          snap.docs.map((d) => ({
            ...(d.data() as InventoryBalance),
            locationEnteredAt: (d.data().locationEnteredAt as any)?.toDate?.() ?? d.data().locationEnteredAt,
            lastMovementAt: (d.data().lastMovementAt as any)?.toDate?.() ?? d.data().lastMovementAt,
            updatedAt: (d.data().updatedAt as any)?.toDate?.() ?? d.data().updatedAt,
          })),
        );
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('useInventoryBalances error:', err);
        setError(err.message);
        setLoading(false);
      },
    );

    return unsub;
  }, [db, orgId, locationId, sku, pageSize]);

  return { balances, loading, error };
}

// ─── Stock Ledger Hook (paginated) ────────────────────────────────────────

interface UseStockLedgerOptions {
  orgId: string | null;
  sku?: string;
  locationId?: string;
  txnType?: string;
  pageSize?: number;
}

interface UseStockLedgerResult {
  entries: StockLedgerEntry[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
}

export function useStockLedger(
  db: Firestore,
  opts: UseStockLedgerOptions,
): UseStockLedgerResult {
  const { orgId, sku, txnType, pageSize = 50 } = opts;
  const [entries, setEntries] = useState<StockLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const lastDocRef = useRef<QueryDocumentSnapshot | null>(null);

  useEffect(() => {
    if (!orgId) {
      setEntries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    lastDocRef.current = null;
    const colRef = collection(db, `organizations/${orgId}/stockLedger`);

    let q = query(colRef, orderBy('createdAt', 'desc'), limit(pageSize + 1));

    if (sku) q = query(q, where('sku', '==', sku));
    if (txnType) q = query(q, where('txnType', '==', txnType));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.slice(0, pageSize);
        setHasMore(snap.docs.length > pageSize);
        if (docs.length > 0) lastDocRef.current = docs[docs.length - 1];

        setEntries(
          docs.map((d) => ({
            ...(d.data() as StockLedgerEntry),
            createdAt: (d.data().createdAt as any)?.toDate?.() ?? d.data().createdAt,
          })),
        );
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('useStockLedger error:', err);
        setError(err.message);
        setLoading(false);
      },
    );

    return unsub;
  }, [db, orgId, sku, txnType, pageSize]);

  const loadMore = useCallback(() => {
    if (!orgId || !lastDocRef.current) return;

    setLoading(true);
    const colRef = collection(db, `organizations/${orgId}/stockLedger`);
    let q = query(
      colRef,
      orderBy('createdAt', 'desc'),
      startAfter(lastDocRef.current),
      limit(pageSize + 1),
    );
    if (sku) q = query(q, where('sku', '==', sku));
    if (txnType) q = query(q, where('txnType', '==', txnType));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.slice(0, pageSize);
        setHasMore(snap.docs.length > pageSize);
        if (docs.length > 0) lastDocRef.current = docs[docs.length - 1];

        setEntries((prev) => [
          ...prev,
          ...docs.map((d) => ({
            ...(d.data() as StockLedgerEntry),
            createdAt: (d.data().createdAt as any)?.toDate?.() ?? d.data().createdAt,
          })),
        ]);
        setLoading(false);
        unsub(); // Single fetch for pagination
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
  }, [db, orgId, sku, txnType, pageSize]);

  return { entries, loading, error, hasMore, loadMore };
}

// ─── Inventory Summary Hook (from aggregate) ──────────────────────────────

interface InventorySummary {
  totalOwnedPairs: number;
  mainAvailable: number;
  reserved: number;
  inTransit: number;
  consignedAtStores: number;
  damagedQty: number;
  byCategory: Record<string, number>;
  updatedAt: Date | null;
}

interface UseInventorySummaryResult {
  summary: InventorySummary | null;
  loading: boolean;
  error: string | null;
}

export function useInventorySummary(
  db: Firestore,
  orgId: string | null,
): UseInventorySummaryResult {
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) {
      setSummary(null);
      setLoading(false);
      return;
    }

    const ref = doc(db, `organizations/${orgId}/aggregates/inventory_summary`);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setSummary({
            totalOwnedPairs: d.totalOwnedPairs ?? 0,
            mainAvailable: d.mainAvailable ?? 0,
            reserved: d.reserved ?? 0,
            inTransit: d.inTransit ?? 0,
            consignedAtStores: d.consignedAtStores ?? 0,
            damagedQty: d.damagedQty ?? 0,
            byCategory: d.byCategory ?? {},
            updatedAt: d.updatedAt?.toDate?.() ?? null,
          });
        } else {
          setSummary(null);
        }
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return unsub;
  }, [db, orgId]);

  return { summary, loading, error };
}
