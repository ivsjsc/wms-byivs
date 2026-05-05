import { Timestamp } from 'firebase/firestore';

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
  status: 'ACTIVE' | 'PAUSED' | 'BLACKLIST';
  notes?: string;
  totalPurchase?: number;
  lastPurchaseDate?: string;
  txnCount?: number;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Customer {
  id: string;
  code: string;
  type: 'INDIVIDUAL' | 'BUSINESS';
  name: string;
  legalName?: string;
  taxId?: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  tier: 'VIP' | 'REGULAR' | 'NEW' | 'WHOLESALE';
  source?: string;
  birthday?: string;
  creditLimit?: number;
  paymentTerms?: string;
  outstandingDebt?: number;
  status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
  notes?: string;
  totalSpent?: number;
  orderCount?: number;
  avgOrderValue?: number;
  lastOrderDate?: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Carrier {
  id: string;
  code: string;
  name: string;
  shortName?: string;
  serviceTypes: ('DOMESTIC' | 'INTERNATIONAL' | 'EXPRESS' | 'STANDARD' | 'COD' | 'COLD_CHAIN')[];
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
  status: 'ACTIVE' | 'PAUSED' | 'TERMINATED';
  contractStartDate?: string;
  contractEndDate?: string;
  notes?: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type SupplierStatus = Supplier['status'];
export type CustomerStatus = Customer['status'];
export type CarrierStatus = Carrier['status'];
export type CustomerTier = Customer['tier'];
export type CustomerType = Customer['type'];
export type ServiceType = Carrier['serviceTypes'][number];
