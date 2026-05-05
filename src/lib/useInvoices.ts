/**
 * Invoice & Debt sync layer.
 *
 * Architecture:
 *   transactions (IN/OUT)  ──→  invoices (PURCHASE/SALES)  ──→  partner.outstandingDebt
 *
 * Each inbound/outbound transaction creates exactly one invoice.
 * Partner totals (totalPurchase / totalSpent / outstandingDebt) update via merge.
 */

import { useEffect, useState } from 'react';
import { addDoc, collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from './firebase';

export type InvoiceType = 'PURCHASE' | 'SALES';
export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface Invoice {
  id: string;
  orgId: string;
  type: InvoiceType;
  invoiceNumber: string;
  partnerType: 'SUPPLIER' | 'CUSTOMER';
  partnerId: string;
  partnerCode: string;
  partnerName: string;
  transactionId: string;
  warehouse?: string;
  carrierId?: string;
  carrierName?: string;
  items: Array<{ sku: string; name: string; qty: number; price: number }>;
  subtotal: number;
  tax?: number;
  total: number;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  outstandingAmount: number;
  dueDate?: string;
  date: string;
  createdBy: string;
  createdByName?: string;
  createdAt?: any;
  updatedAt?: any;
}

export function useInvoices(orgId: string | null, partnerCode?: string) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  useEffect(() => {
    if (!orgId) { setInvoices([]); return; }
    const q = partnerCode
      ? query(collection(db, 'organizations', orgId, 'invoices'), where('partnerCode', '==', partnerCode))
      : query(collection(db, 'organizations', orgId, 'invoices'));
    const unsub = onSnapshot(q, (snap) => {
      const list: Invoice[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      setInvoices(list);
    });
    return () => unsub();
  }, [orgId, partnerCode]);

  return { invoices };
}

/**
 * Create a PURCHASE invoice for an inbound transaction
 * AND update supplier.totalPurchase + supplier.outstandingDebt + supplier.txnCount.
 */
export async function createPurchaseInvoiceAndUpdateSupplierDebt(args: {
  orgId: string;
  userId: string;
  userName: string;
  transactionId: string;
  invoiceNumber: string;
  supplierCode: string;
  supplierName: string;
  warehouse?: string;
  items: Array<{ sku: string; name: string; qty: number; cost: number; lot?: string }>;
  total: number;
  date: string;
  paid?: number; // optional partial payment now
}): Promise<string> {
  const subtotal = args.total;
  const paid = args.paid ?? 0;
  const outstanding = Math.max(0, subtotal - paid);
  const paymentStatus: PaymentStatus = paid >= subtotal ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID';

  // 1. Create invoice doc
  const invRef = await addDoc(collection(db, 'organizations', args.orgId, 'invoices'), {
    orgId: args.orgId,
    type: 'PURCHASE' as InvoiceType,
    invoiceNumber: args.invoiceNumber,
    partnerType: 'SUPPLIER',
    partnerId: args.supplierCode,
    partnerCode: args.supplierCode,
    partnerName: args.supplierName,
    transactionId: args.transactionId,
    warehouse: args.warehouse,
    items: args.items.map((i) => ({ sku: i.sku, name: i.name, qty: i.qty, price: i.cost })),
    subtotal,
    total: subtotal,
    paymentStatus,
    paidAmount: paid,
    outstandingAmount: outstanding,
    date: args.date,
    createdBy: args.userId,
    createdByName: args.userName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Update supplier aggregate stats
  const supRef = doc(db, 'organizations', args.orgId, 'suppliers', args.supplierCode);
  const supSnap = await getDoc(supRef);
  if (supSnap.exists()) {
    const sup = supSnap.data();
    await setDoc(supRef, {
      orgId: args.orgId,
      ownerId: sup.ownerId || args.userId,
      totalPurchase: (sup.totalPurchase ?? 0) + subtotal,
      txnCount: (sup.txnCount ?? 0) + 1,
      outstandingDebt: (sup.outstandingDebt ?? 0) + outstanding,
      lastPurchaseDate: args.date,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  return invRef.id;
}

/**
 * Create a SALES invoice for an outbound transaction
 * AND update customer.totalSpent + customer.outstandingDebt + customer.orderCount.
 */
export async function createSalesInvoiceAndUpdateCustomerDebt(args: {
  orgId: string;
  userId: string;
  userName: string;
  transactionId: string;
  invoiceNumber: string;
  customerCode: string;
  customerName: string;
  carrierCode?: string;
  carrierName?: string;
  warehouse?: string;
  items: Array<{ sku: string; name: string; qty: number; price: number }>;
  total: number;
  date: string;
  paid?: number;
}): Promise<string> {
  const subtotal = args.total;
  const paid = args.paid ?? 0;
  const outstanding = Math.max(0, subtotal - paid);
  const paymentStatus: PaymentStatus = paid >= subtotal ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID';

  // 1. Create invoice
  const invRef = await addDoc(collection(db, 'organizations', args.orgId, 'invoices'), {
    orgId: args.orgId,
    type: 'SALES' as InvoiceType,
    invoiceNumber: args.invoiceNumber,
    partnerType: 'CUSTOMER',
    partnerId: args.customerCode,
    partnerCode: args.customerCode,
    partnerName: args.customerName,
    transactionId: args.transactionId,
    warehouse: args.warehouse,
    carrierId: args.carrierCode,
    carrierName: args.carrierName,
    items: args.items,
    subtotal,
    total: subtotal,
    paymentStatus,
    paidAmount: paid,
    outstandingAmount: outstanding,
    date: args.date,
    createdBy: args.userId,
    createdByName: args.userName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Update customer aggregate stats
  const custRef = doc(db, 'organizations', args.orgId, 'customers', args.customerCode);
  const custSnap = await getDoc(custRef);
  if (custSnap.exists()) {
    const cust = custSnap.data();
    const newOrderCount = (cust.orderCount ?? 0) + 1;
    const newTotal = (cust.totalSpent ?? 0) + subtotal;
    await setDoc(custRef, {
      orgId: args.orgId,
      ownerId: cust.ownerId || args.userId,
      totalSpent: newTotal,
      orderCount: newOrderCount,
      avgOrderValue: Math.round(newTotal / newOrderCount),
      outstandingDebt: (cust.outstandingDebt ?? 0) + outstanding,
      lastOrderDate: args.date,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  return invRef.id;
}
