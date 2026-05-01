import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

export interface WarehouseOption {
  id: string;
  name: string;
  code: string;
  zones: string[];
  active: boolean;
}

/**
 * Real-time hook to fetch warehouses for an org.
 * Returns active warehouses sorted by code.
 */
export function useWarehouses(orgId: string | null): WarehouseOption[] {
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);

  useEffect(() => {
    if (!orgId) return;
    const unsub = onSnapshot(
      collection(db, 'organizations', orgId, 'warehouses'),
      (snap) => {
        const list: WarehouseOption[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            name: data.name ?? '',
            code: data.code ?? d.id,
            zones: data.zones ?? [],
            active: data.active !== false,
          });
        });
        list.sort((a, b) => a.code.localeCompare(b.code));
        setWarehouses(list);
      },
    );
    return () => unsub();
  }, [orgId]);

  return warehouses;
}
