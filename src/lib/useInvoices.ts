/**
 * Invoice & Debt sync layer.
 *
 * Architecture:
 *   transactions (IN/OUT)  ──→  invoices (PURCHASE/SALES/CARRIER)  ──→  partner.outstandingDebt
 *
 * Each inbound/outbound transaction creates exactly one invoice for the partner involved.
 * A separate CARRIER invoice tracks shipping cost we owe to the carrier.
 * Partner totals (totalPurchase / totalSpent / outstandingDebt) update via merge.
 * Aging buckets (days30/60/90/daysOver90) recomputed from invoice dueDate/date.
 */

import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';

export type InvoiceType = 'PURCHASE' | 'SALES';
export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export type InvoicePartnerType = 'SUPPLIER' | 'CUSTOMER' | 'CARRIER';
export type PaymentMethod = 'CASH' | 'BANK' | 'CARD' | 'OTHER';

export interface Invoice {
  id: string;
  orgId: string;
  type: InvoiceType;
  invoiceNumber: string;
  partnerType: InvoicePartnerType;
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
  dueDate?: string;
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
    partnerType: 'SUPPLIER' as InvoicePartnerType,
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
    dueDate: args.dueDate,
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
  dueDate?: string;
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
    partnerType: 'CUSTOMER' as InvoicePartnerType,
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
    dueDate: args.dueDate,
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

/**
 * Create a CARRIER invoice (shipping cost we owe to carrier)
 * AND update carrier.outstandingDebt + carrier.totalCost + carrier.totalShipments.
 *
 * Type 'PURCHASE' because shipping fee is a cost we owe (accounts payable).
 * Skip when shippingCost <= 0 (no real fee to record).
 */
export async function createCarrierInvoiceAndUpdateCarrierDebt(args: {
  orgId: string;
  userId: string;
  userName: string;
  transactionId: string;
  invoiceNumber: string;
  carrierCode: string;
  carrierName: string;
  warehouse?: string;
  shippingCost: number;
  date: string;
  dueDate?: string;
  paid?: number;
}): Promise<string | null> {
  if (!args.shippingCost || args.shippingCost <= 0) return null;

  const subtotal = args.shippingCost;
  const paid = args.paid ?? 0;
  const outstanding = Math.max(0, subtotal - paid);
  const paymentStatus: PaymentStatus = paid >= subtotal ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID';

  // 1. Create invoice
  const invRef = await addDoc(collection(db, 'organizations', args.orgId, 'invoices'), {
    orgId: args.orgId,
    type: 'PURCHASE' as InvoiceType,
    invoiceNumber: args.invoiceNumber,
    partnerType: 'CARRIER' as InvoicePartnerType,
    partnerId: args.carrierCode,
    partnerCode: args.carrierCode,
    partnerName: args.carrierName,
    transactionId: args.transactionId,
    warehouse: args.warehouse,
    carrierId: args.carrierCode,
    carrierName: args.carrierName,
    items: [{ sku: 'SHIPPING', name: 'Phí vận chuyển', qty: 1, price: subtotal }],
    subtotal,
    total: subtotal,
    paymentStatus,
    paidAmount: paid,
    outstandingAmount: outstanding,
    dueDate: args.dueDate,
    date: args.date,
    createdBy: args.userId,
    createdByName: args.userName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Update carrier aggregate stats
  const carrRef = doc(db, 'organizations', args.orgId, 'carriers', args.carrierCode);
  const carrSnap = await getDoc(carrRef);
  if (carrSnap.exists()) {
    const carr = carrSnap.data();
    const newShipments = (carr.totalShipments ?? 0) + 1;
    const newCost = (carr.totalCost ?? 0) + subtotal;
    await setDoc(carrRef, {
      orgId: args.orgId,
      ownerId: carr.ownerId || args.userId,
      totalShipments: newShipments,
      totalCost: newCost,
      avgCost: Math.round(newCost / newShipments),
      outstandingDebt: (carr.outstandingDebt ?? 0) + outstanding,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  return invRef.id;
}

/**
 * Record a payment against an existing invoice.
 * Updates invoice.paidAmount/outstandingAmount/paymentStatus
 * AND decrements partner.outstandingDebt + appends paymentHistory.
 */
export async function recordPayment(args: {
  orgId: string;
  userId: string;
  invoiceId: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  note?: string;
  paymentDate?: string;
}): Promise<{ paidAmount: number; outstandingAmount: number; paymentStatus: PaymentStatus }> {
  if (!args.amount || args.amount <= 0) throw new Error('Số tiền thanh toán phải lớn hơn 0');

  const invRef = doc(db, 'organizations', args.orgId, 'invoices', args.invoiceId);
  const invSnap = await getDoc(invRef);
  if (!invSnap.exists()) throw new Error('Hoá đơn không tồn tại');

  const inv = invSnap.data() as Invoice;
  const total = inv.total ?? 0;
  const prevPaid = inv.paidAmount ?? 0;
  const prevOutstanding = inv.outstandingAmount ?? Math.max(0, total - prevPaid);

  // Cap payment at remaining outstanding
  const applied = Math.min(args.amount, prevOutstanding);
  if (applied <= 0) throw new Error('Hoá đơn đã thanh toán đủ');

  const newPaid = prevPaid + applied;
  const newOutstanding = Math.max(0, total - newPaid);
  const newStatus: PaymentStatus = newOutstanding === 0 ? 'PAID' : newPaid > 0 ? 'PARTIAL' : 'UNPAID';
  const paymentDate = args.paymentDate ?? new Date().toISOString().slice(0, 10);
  const method: PaymentMethod = args.paymentMethod ?? 'CASH';

  // 1. Update invoice
  await updateDoc(invRef, {
    paidAmount: newPaid,
    outstandingAmount: newOutstanding,
    paymentStatus: newStatus,
    updatedAt: serverTimestamp(),
  });

  // 2. Update partner: decrement outstandingDebt, append paymentHistory, set lastPaymentDate
  const partnerCol =
    inv.partnerType === 'SUPPLIER' ? 'suppliers'
    : inv.partnerType === 'CUSTOMER' ? 'customers'
    : 'carriers';
  const partnerRef = doc(db, 'organizations', args.orgId, partnerCol, inv.partnerCode);
  const partnerSnap = await getDoc(partnerRef);
  if (partnerSnap.exists()) {
    const partner = partnerSnap.data();
    const prevHistory = Array.isArray(partner.paymentHistory) ? partner.paymentHistory : [];
    const historyEntry: any = {
      date: paymentDate,
      amount: applied,
      invoiceId: args.invoiceId,
      paymentMethod: method,
    };
    if (args.note) historyEntry.note = args.note;
    await setDoc(partnerRef, {
      outstandingDebt: Math.max(0, (partner.outstandingDebt ?? 0) - applied),
      lastPaymentDate: paymentDate,
      paymentHistory: [...prevHistory, historyEntry].slice(-100), // keep last 100
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  // 3. Recompute aging asynchronously (don't block)
  recomputeAgingForPartner(args.orgId, inv.partnerType, inv.partnerCode).catch((e) =>
    console.warn('Aging recompute failed after payment:', e),
  );

  return { paidAmount: newPaid, outstandingAmount: newOutstanding, paymentStatus: newStatus };
}

/**
 * Recompute aging buckets (0-30 / 31-60 / 61-90 / >90 days)
 * for a single partner from their unpaid invoices.
 *
 * Uses dueDate when available, falls back to invoice date.
 * Updates: days30, days60, days90, daysOver90, outstandingDebt, debtStatus, agingReport.
 */
export async function recomputeAgingForPartner(
  orgId: string,
  partnerType: InvoicePartnerType,
  partnerCode: string,
): Promise<{
  days30: number;
  days60: number;
  days90: number;
  daysOver90: number;
  total: number;
  debtStatus: 'CURRENT' | 'OVERDUE' | 'CRITICAL';
}> {
  const invQ = query(
    collection(db, 'organizations', orgId, 'invoices'),
    where('partnerType', '==', partnerType),
    where('partnerCode', '==', partnerCode),
  );
  const snap = await getDocs(invQ);
  const today = Date.now();
  let days30 = 0, days60 = 0, days90 = 0, daysOver90 = 0, total = 0;

  snap.forEach((d) => {
    const inv = d.data() as Invoice;
    if (inv.paymentStatus === 'PAID') return;
    const outstanding = inv.outstandingAmount ?? 0;
    if (outstanding <= 0) return;

    const refDate = inv.dueDate || inv.date;
    if (!refDate) return;
    const refTime = new Date(refDate).getTime();
    if (Number.isNaN(refTime)) return;

    const days = Math.floor((today - refTime) / 86400000);
    total += outstanding;
    if (days <= 30) days30 += outstanding;
    else if (days <= 60) days60 += outstanding;
    else if (days <= 90) days90 += outstanding;
    else daysOver90 += outstanding;
  });

  const debtStatus: 'CURRENT' | 'OVERDUE' | 'CRITICAL' =
    daysOver90 > 0 ? 'CRITICAL'
    : (days60 + days90) > 0 ? 'OVERDUE'
    : 'CURRENT';

  const partnerCol =
    partnerType === 'SUPPLIER' ? 'suppliers'
    : partnerType === 'CUSTOMER' ? 'customers'
    : 'carriers';
  const partnerRef = doc(db, 'organizations', orgId, partnerCol, partnerCode);
  // Only write if partner exists, to avoid creating ghost docs
  const partnerSnap = await getDoc(partnerRef);
  if (partnerSnap.exists()) {
    await setDoc(partnerRef, {
      days30,
      days60,
      days90,
      daysOver90,
      outstandingDebt: total,
      debtStatus,
      agingReport: {
        total,
        current: days30,
        overdue: days60 + days90,
        critical: daysOver90,
      },
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  return { days30, days60, days90, daysOver90, total, debtStatus };
}

/**
 * Bulk recompute aging for every partner of a given type.
 * Returns the count of partners updated.
 */
export async function recomputeAgingForAllPartners(
  orgId: string,
  partnerType: InvoicePartnerType,
): Promise<number> {
  const partnerCol =
    partnerType === 'SUPPLIER' ? 'suppliers'
    : partnerType === 'CUSTOMER' ? 'customers'
    : 'carriers';
  const snap = await getDocs(collection(db, 'organizations', orgId, partnerCol));
  const codes: string[] = [];
  snap.forEach((d) => {
    const data = d.data() as any;
    const code = data.code ?? d.id;
    if (code) codes.push(code);
  });
  for (const code of codes) {
    try {
      await recomputeAgingForPartner(orgId, partnerType, code);
    } catch (e) {
      console.warn(`Aging recompute failed for ${partnerType} ${code}:`, e);
    }
  }
  return codes.length;
}
