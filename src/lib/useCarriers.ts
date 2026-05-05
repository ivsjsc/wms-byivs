import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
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
  totalShipments?: number;
  onTimeRate?: number;
  avgDeliveryDays?: number;
  damageRate?: number;
  avgCost?: number;
  status: CarrierStatus;
  contractStartDate?: string;
  contractEndDate?: string;
  notes?: string;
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

  return { carriers, search };
}
