import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, doc, setDoc, getDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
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
  rating?: number;
  status: SupplierStatus;
  notes?: string;
  // Basic financial tracking
  totalPurchase?: number;
  lastPurchaseDate?: string;
  txnCount?: number;
  creditLimit?: number;
  
  // Comprehensive accounts payable fields
  outstandingDebt?: number;
  overdueAmount?: number;
  currentDue?: number;
  days30?: number;
  days60?: number;
  days90?: number;
  daysOver90?: number;
  creditUsed?: number;
  creditAvailable?: number;
  avgPaymentDays?: number;
  lastPaymentDate?: string;
  paymentHistory?: Array<{
    date: string;
    amount: number;
    invoiceId: string;
    paymentMethod?: string;
  }>;
  debtStatus?: 'CURRENT' | 'OVERDUE' | 'CRITICAL' | 'BLOCKED';
  agingReport?: {
    total: number;
    current: number;
    overdue: number;
    critical: number;
  };
  ownerId?: string;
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

  const createSupplier = async (supplierData: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');

    // Generate code if not provided
    const supplierCode = supplierData.code || `NCC-${String(Date.now()).slice(-4)}`;

    // CRITICAL: include orgId — Firestore rules require validOrg(incoming(), orgId)
    const newSupplier = {
      ...supplierData,
      orgId,
      code: supplierCode,
      ownerId: userId,
      status: supplierData.status || 'ACTIVE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      totalPurchase: 0,
      txnCount: 0,
    };

    const docRef = doc(db, 'organizations', orgId, 'suppliers', supplierCode);
    await setDoc(docRef, newSupplier);
    return { id: supplierCode };
  };

  const updateSupplier = async (supplierId: string, supplierData: Partial<Supplier>, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');

    const docRef = doc(db, 'organizations', orgId, 'suppliers', supplierId);
    const existingDoc = await getDoc(docRef);

    if (!existingDoc.exists()) {
      throw new Error('Supplier not found');
    }

    const existing = existingDoc.data() as Supplier & { orgId?: string };

    // Allow update if user is owner or if no owner exists (legacy data)
    if (existing.ownerId && existing.ownerId !== userId) {
      throw new Error('Permission denied: You can only update your own suppliers');
    }

    // CRITICAL: keep orgId in payload — rules require validOrg(incoming(), orgId)
    // updateDoc merges, but Firestore rules evaluate request.resource.data
    // which is the merged result, so orgId from existing doc is fine.
    // However if existing doc was created without orgId (legacy), we must add it.
    await updateDoc(docRef, {
      ...supplierData,
      orgId: existing.orgId || orgId, // ensure orgId field present
      ownerId: existing.ownerId || userId,
      updatedAt: serverTimestamp(),
    });
  };

  const deleteSupplier = async (supplierId: string, _userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');
    // Note: Firestore rule already enforces isAdmin(orgId) for delete.
    // No need for client-side ownerId check (rule wins anyway).
    const docRef = doc(db, 'organizations', orgId, 'suppliers', supplierId);
    const existingDoc = await getDoc(docRef);
    if (!existingDoc.exists()) throw new Error('Supplier not found');
    await deleteDoc(docRef);
  };

  return { suppliers, search, lookup, createSupplier, updateSupplier, deleteSupplier };
}
