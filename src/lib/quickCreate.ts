import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export interface QuickSupplierData {
  code: string;
  name: string;
  orgId: string;
  userId: string;
  userName: string;
  phone?: string;
  email?: string;
  address?: string;
  taxCode?: string;
}

export interface QuickCustomerData {
  code: string;
  name: string;
  orgId: string;
  userId: string;
  userName: string;
  phone?: string;
  email?: string;
  address?: string;
  type?: 'INDIVIDUAL' | 'BUSINESS';
  tier?: 'NEW' | 'REGULAR' | 'WHOLESALE' | 'VIP';
}

export interface QuickCarrierData {
  code: string;
  name: string;
  orgId: string;
  userId: string;
  userName: string;
  phone?: string;
  email?: string;
  address?: string;
  serviceTypes?: string[];
  shortName?: string;
}

export async function quickCreateSupplier(data: QuickSupplierData) {
  try {
    const docRef = await addDoc(collection(db, 'organizations', data.orgId, 'suppliers'), {
      orgId: data.orgId,
      code: data.code,
      name: data.name,
      phone: data.phone || '',
      email: data.email || '',
      address: data.address || '',
      taxCode: data.taxCode || '',
      status: 'ACTIVE',
      totalOrders: 0,
      totalValue: 0,
      lastOrderDate: null,
      onTimeRate: 1.0,
      avgCost: 0,
      createdAt: serverTimestamp(),
      createdBy: data.userId,
      createdByName: data.userName,
      updatedAt: serverTimestamp(),
      updatedBy: data.userId,
    });

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Error creating supplier:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

export async function quickCreateCustomer(data: QuickCustomerData) {
  try {
    const docRef = await addDoc(collection(db, 'organizations', data.orgId, 'customers'), {
      orgId: data.orgId,
      code: data.code,
      name: data.name,
      phone: data.phone || '',
      email: data.email || '',
      address: data.address || '',
      type: data.type || 'INDIVIDUAL',
      tier: data.tier || 'NEW',
      status: 'ACTIVE',
      outstandingDebt: 0,
      totalOrders: 0,
      totalValue: 0,
      lastOrderDate: null,
      createdAt: serverTimestamp(),
      createdBy: data.userId,
      createdByName: data.userName,
      updatedAt: serverTimestamp(),
      updatedBy: data.userId,
    });

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Error creating customer:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

export async function quickCreateCarrier(data: QuickCarrierData) {
  try {
    const docRef = await addDoc(collection(db, 'organizations', data.orgId, 'carriers'), {
      orgId: data.orgId,
      code: data.code,
      name: data.name,
      phone: data.phone || '',
      email: data.email || '',
      address: data.address || '',
      serviceTypes: data.serviceTypes || ['STANDARD'],
      shortName: data.shortName || '',
      status: 'ACTIVE',
      onTimeRate: 1.0,
      totalShipments: 0,
      avgCost: 0,
      createdAt: serverTimestamp(),
      createdBy: data.userId,
      createdByName: data.userName,
      updatedAt: serverTimestamp(),
      updatedBy: data.userId,
    });

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Error creating carrier:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}
