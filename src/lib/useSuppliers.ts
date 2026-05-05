import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, doc, setDoc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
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
    
    const newSupplier = {
      ...supplierData,
      code: supplierCode,
      ownerId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      totalPurchase: 0,
      txnCount: 0
    };
    
    console.log('Creating supplier with data:', { supplierCode, ownerId: userId, orgId });
    
    const docRef = doc(db, 'organizations', orgId, 'suppliers', supplierCode);
    await setDoc(docRef, newSupplier);
    return { id: supplierCode, ...newSupplier };
  };

  const updateSupplier = async (supplierId: string, supplierData: Partial<Supplier>, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');
    
    const docRef = doc(db, 'organizations', orgId, 'suppliers', supplierId);
    const existingDoc = await getDoc(docRef);
    
    if (!existingDoc.exists()) {
      throw new Error('Supplier not found');
    }
    
    const existing = existingDoc.data() as Supplier;
    
    // Allow update if user is owner or if no owner exists (for legacy data)
    if (existing.ownerId && existing.ownerId !== userId) {
      throw new Error('Permission denied: You can only update your own suppliers');
    }
    
    await updateDoc(docRef, {
      ...supplierData,
      ownerId: existing.ownerId || userId, // Set owner if not exists
      updatedAt: new Date()
    });
  };

  const deleteSupplier = async (supplierId: string, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');
    
    const docRef = doc(db, 'organizations', orgId, 'suppliers', supplierId);
    const existingDoc = await getDoc(docRef);
    
    if (!existingDoc.exists()) {
      throw new Error('Supplier not found');
    }
    
    const existing = existingDoc.data() as Supplier;
    if (existing.ownerId !== userId) {
      throw new Error('Permission denied: You can only delete your own suppliers');
    }
    
    await deleteDoc(docRef);
  };

  return { suppliers, search, lookup, createSupplier, updateSupplier, deleteSupplier };
}
