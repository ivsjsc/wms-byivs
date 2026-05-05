import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

export type SupplierStatus = 'ACTIVE' | 'PAUSED' | 'BLACKLIST';

export interface Supplier {
  id: string;
  code: string;
  name: string;
  legalName?: string;
  taxId?: string;
  category?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  country?: string;
  bankName?: string;
  bankAccount?: string;
  paymentTerms?: string;
  creditLimit?: number;
  rating?: number;
  status: SupplierStatus;
  notes?: string;
  totalPurchase?: number;
  lastPurchaseDate?: string;
  txnCount?: number;
  createdAt?: any;
  updatedAt?: any;
}

export function useSuppliers(orgId: string | null) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  useEffect(() => {
    if (!orgId) { setSuppliers([]); return; }
    const unsub = onSnapshot(
      collection(db, 'organizations', orgId, 'suppliers'),
      (snap) => {
        const list: Supplier[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
        list.sort((a, b) => (a.code || '').localeCompare(b.code || ''));
        setSuppliers(list);
      },
      (err) => console.error('useSuppliers error:', err),
    );
    return () => unsub();
  }, [orgId]);

  const lookup = useMemo(() => {
    const byCode: Record<string, Supplier> = {};
    const byName: Record<string, Supplier> = {};
    for (const s of suppliers) {
      byCode[s.code] = s;
      byName[s.name.toLowerCase()] = s;
    }
    return { byCode, byName };
  }, [suppliers]);

  const search = (q: string, limit = 30): Supplier[] => {
    if (!q) return suppliers.slice(0, limit);
    const lower = q.toLowerCase();
    return suppliers
      .filter((s) =>
        s.code.toLowerCase().includes(lower) ||
        s.name.toLowerCase().includes(lower) ||
        (s.taxId ?? '').toLowerCase().includes(lower) ||
        (s.phone ?? '').toLowerCase().includes(lower),
      )
      .slice(0, limit);
  };

  return { suppliers, search, lookup };
}
