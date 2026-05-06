import { useEffect, useState } from 'react';
import { collection, onSnapshot, doc, setDoc, getDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export type CarrierServiceType =
  | 'DOMESTIC' | 'INTERNATIONAL' | 'EXPRESS' | 'STANDARD' | 'COD' | 'COLD_CHAIN';

export type CarrierStatus = 'ACTIVE' | 'PAUSED' | 'TERMINATED';

export interface Carrier {
  id: string;
  code: string;
  name: string;
  shortName?: string;
  serviceTypes: CarrierServiceType[];
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  apiUrl?: string;
  apiKey?: string;
  webhookUrl?: string;
  trackingUrlTemplate?: string;
  basePrice?: number;
  pricePerKm?: number;
  pricePerKg?: number;
  // Performance metrics
  totalShipments?: number;
  onTimeRate?: number;
  avgDeliveryDays?: number;
  damageRate?: number;
  avgCost?: number;
  
  // Comprehensive accounts payable/receivable fields
  outstandingDebt?: number;
  overdueAmount?: number;
  currentDue?: number;
  days30?: number;
  days60?: number;
  days90?: number;
  daysOver90?: number;
  creditLimit?: number;
  creditUsed?: number;
  creditAvailable?: number;
  avgPaymentDays?: number;
  lastPaymentDate?: string;
  paymentHistory?: Array<{
    date: string;
    amount: number;
    invoiceId: string;
    paymentMethod?: string;
    shipmentId?: string;
  }>;
  debtStatus?: 'CURRENT' | 'OVERDUE' | 'CRITICAL' | 'BLOCKED';
  agingReport?: {
    total: number;
    current: number;
    overdue: number;
    critical: number;
  };
  totalRevenue?: number;
  totalCost?: number;
  profitMargin?: number;
  disputeCount?: number;
  claimAmount?: number;
  status: CarrierStatus;
  contractStartDate?: string;
  contractEndDate?: string;
  notes?: string;
  ownerId?: string;
  createdAt?: any;
  updatedAt?: any;
}

export function useCarriers(orgId: string | null) {
  const [carriers, setCarriers] = useState<Carrier[]>([]);

  useEffect(() => {
    if (!orgId) { setCarriers([]); return; }
    const unsub = onSnapshot(
      collection(db, 'organizations', orgId, 'carriers'),
      (snap) => {
        const list: Carrier[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
        list.sort((a, b) => (a.code || '').localeCompare(b.code || ''));
        setCarriers(list);
      },
      (err) => console.error('useCarriers error:', err),
    );
    return () => unsub();
  }, [orgId]);

  const search = (q: string, limit = 30): Carrier[] => {
    if (!q) return carriers.slice(0, limit);
    const lower = q.toLowerCase();
    return carriers
      .filter((c) =>
        c.code.toLowerCase().includes(lower) ||
        c.name.toLowerCase().includes(lower) ||
        (c.shortName ?? '').toLowerCase().includes(lower),
      )
      .slice(0, limit);
  };

  const createCarrier = async (carrierData: Omit<Carrier, 'id' | 'createdAt' | 'updatedAt'>, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');

    const carrierCode = carrierData.code || `CR-${String(Date.now()).slice(-4)}`;

    // CRITICAL: include orgId — Firestore rules require validOrg(incoming(), orgId)
    const newCarrier = {
      ...carrierData,
      orgId,
      code: carrierCode,
      ownerId: userId,
      status: carrierData.status || 'ACTIVE',
      serviceTypes: carrierData.serviceTypes || [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      totalShipments: 0,
      onTimeRate: 0,
      damageRate: 0,
      avgCost: 0,
      avgDeliveryDays: 0,
    };

    const docRef = doc(db, 'organizations', orgId, 'carriers', carrierCode);
    await setDoc(docRef, newCarrier);
    return { id: carrierCode };
  };

  const updateCarrier = async (carrierId: string, carrierData: Partial<Carrier>, userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');

    const docRef = doc(db, 'organizations', orgId, 'carriers', carrierId);
    const existingDoc = await getDoc(docRef);
    if (!existingDoc.exists()) throw new Error('Carrier not found');

    const existing = existingDoc.data() as Carrier & { orgId?: string };

    await updateDoc(docRef, {
      ...carrierData,
      orgId: existing.orgId || orgId,
      ownerId: existing.ownerId || userId,
      updatedAt: serverTimestamp(),
    });
  };

  const deleteCarrier = async (carrierId: string, _userId: string) => {
    if (!orgId) throw new Error('Organization ID is required');
    const docRef = doc(db, 'organizations', orgId, 'carriers', carrierId);
    const existingDoc = await getDoc(docRef);
    if (!existingDoc.exists()) throw new Error('Carrier not found');
    await deleteDoc(docRef);
  };

  return { carriers, search, createCarrier, updateCarrier, deleteCarrier };
}
