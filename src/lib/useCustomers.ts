import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, doc, setDoc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from './firebase';

export type CustomerType = 'INDIVIDUAL' | 'BUSINESS';
export type CustomerTier = 'VIP' | 'REGULAR' | 'NEW' | 'WHOLESALE';
export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
export type CustomerSource = 'POS' | 'SHOPEE' | 'LAZADA' | 'TIKTOK' | 'WEBSITE' | 'REFERRAL';

export interface Customer {
  id: string;
  code: string;
  type: CustomerType;
  name: string;
  legalName?: string;
  taxId?: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  tier: CustomerTier;
  source?: CustomerSource;
  birthday?: string;
  creditLimit?: number;
  paymentTerms?: string;
  outstandingDebt?: number;
  status: CustomerStatus;
  notes?: string;
  totalSpent?: number;
  orderCount?: number;
  avgOrderValue?: number;
  lastOrderDate?: string;
  ownerId?: string;
  createdAt?: any;
  updatedAt?: any;
}

export function useCustomers(orgId: string | null) {
  const [customers, setCustomers] = useState<Customer[]>([]);

  useEffect(() => {
    if (!orgId) { setCustomers([]); return; }
    const unsub = onSnapshot(
      collection(db, 'organizations', orgId, 'customers'),
      (snap) => {
        const list: Customer[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
        list.sort((a, b) => (a.code || '').localeCompare(b.code || ''));
        setCustomers(list);
      },
      (err) => console.error('useCustomers error:', err),
    );
    return () => unsub();
  }, [orgId]);

  const search = (q: string, limit = 30): Customer[] => {
    if (!q) return customers.slice(0, limit);
    const lower = q.toLowerCase();
    return customers
      .filter((c) =>
        c.code.toLowerCase().includes(lower) ||
        c.name.toLowerCase().includes(lower) ||
        c.phone.toLowerCase().includes(lower) ||
        (c.email ?? '').toLowerCase().includes(lower),
      )
      .slice(0, limit);
  };

  const createCustomer = async (customerData: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');
    
    // Generate code if not provided
    const customerCode = customerData.code || `KH-${String(Date.now()).slice(-4)}`;
    
    const newCustomer = {
      ...customerData,
      code: customerCode,
      ownerId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      totalSpent: 0,
      orderCount: 0,
      avgOrderValue: 0,
      outstandingDebt: 0
    };
    
    const docRef = doc(db, 'organizations', orgId, 'customers', customerCode);
    await setDoc(docRef, newCustomer);
    return { id: customerCode, ...newCustomer };
  };

  const updateCustomer = async (customerId: string, customerData: Partial<Customer>, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');
    
    const docRef = doc(db, 'organizations', orgId, 'customers', customerId);
    const existingDoc = await getDoc(docRef);
    
    if (!existingDoc.exists()) {
      throw new Error('Customer not found');
    }
    
    const existing = existingDoc.data() as Customer;
    if (existing.ownerId !== userId) {
      throw new Error('Permission denied: You can only update your own customers');
    }
    
    await updateDoc(docRef, {
      ...customerData,
      updatedAt: new Date()
    });
  };

  return { customers, search, createCustomer, updateCustomer };
}

/**
 * Auto-tier rule:
 *   total < 5M     → NEW
 *   5M <= t < 50M  → REGULAR
 *   t >= 50M       → VIP
 *   if BUSINESS && t >= 100M → WHOLESALE
 */
export function computeTier(type: CustomerType, totalSpent: number): CustomerTier {
  if (type === 'BUSINESS' && totalSpent >= 100_000_000) return 'WHOLESALE';
  if (totalSpent >= 50_000_000) return 'VIP';
  if (totalSpent >= 5_000_000) return 'REGULAR';
  return 'NEW';
}
