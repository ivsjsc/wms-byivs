import { useEffect, useState } from 'react';
import { collection, onSnapshot, doc, setDoc, getDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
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
  paymentTerms?: string;
  status: CustomerStatus;
  notes?: string;
  // Basic financial tracking
  totalSpent?: number;
  orderCount?: number;
  avgOrderValue?: number;
  lastOrderDate?: string;
  
  // Comprehensive accounts receivable fields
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
  returnRate?: number;
  disputeCount?: number;
  creditScore?: number;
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

    const customerCode = customerData.code || `KH-${String(Date.now()).slice(-4)}`;

    // CRITICAL: include orgId — Firestore rules require validOrg(incoming(), orgId)
    const newCustomer = {
      ...customerData,
      orgId,
      code: customerCode,
      ownerId: userId,
      tier: customerData.tier || 'NEW',
      type: customerData.type || 'INDIVIDUAL',
      status: customerData.status || 'ACTIVE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      totalSpent: 0,
      orderCount: 0,
      avgOrderValue: 0,
      outstandingDebt: 0,
    };

    const docRef = doc(db, 'organizations', orgId, 'customers', customerCode);
    await setDoc(docRef, newCustomer);
    return { id: customerCode };
  };

  const updateCustomer = async (customerId: string, customerData: Partial<Customer>, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');

    const docRef = doc(db, 'organizations', orgId, 'customers', customerId);
    const existingDoc = await getDoc(docRef);
    if (!existingDoc.exists()) throw new Error('Customer not found');

    const existing = existingDoc.data() as Customer & { orgId?: string };
    if (existing.ownerId && existing.ownerId !== userId) {
      // Soft check; rule still allows if user has ORDER role
      // throw new Error('Permission denied: You can only update your own customers');
    }

    await updateDoc(docRef, {
      ...customerData,
      orgId: existing.orgId || orgId,
      ownerId: existing.ownerId || userId,
      updatedAt: serverTimestamp(),
    });
  };

  const deleteCustomer = async (customerId: string, _userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');
    const docRef = doc(db, 'organizations', orgId, 'customers', customerId);
    const existingDoc = await getDoc(docRef);
    if (!existingDoc.exists()) throw new Error('Customer not found');
    await deleteDoc(docRef);
  };

  return { customers, search, createCustomer, updateCustomer, deleteCustomer };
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
