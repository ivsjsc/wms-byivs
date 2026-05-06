import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Centralized audit log writer.
 * Every significant action in the app should call this.
 * Firestore rule: isMember(orgId) && incoming().userId == uid()
 */

export type AuditAction =
  // Transactions
  | 'CREATE_INBOUND'
  | 'CREATE_OUTBOUND'
  | 'UPDATE_TRANSACTION'
  | 'LOCK_TRANSACTION'
  // Products
  | 'CREATE_PRODUCT'
  | 'UPDATE_PRODUCT'
  | 'DELETE_PRODUCT'
  | 'IMPORT_PRODUCTS'
  | 'SELECT_PRODUCT_SKU'
  // Orders
  | 'CREATE_ORDER'
  | 'UPDATE_ORDER_STATUS'
  // Transfers
  | 'CREATE_TRANSFER'
  | 'CONFIRM_TRANSFER'
  // Containers (Logistics)
  | 'CREATE_CONTAINER'
  | 'UPDATE_CONTAINER_STATUS'
  // Stocktake
  | 'FINISH_STOCKTAKE'
  // Warehouses
  | 'CREATE_WAREHOUSE'
  | 'UPDATE_WAREHOUSE'
  | 'DELETE_WAREHOUSE'
  | 'TOGGLE_WAREHOUSE'
  // Suppliers / Customers / Carriers (master data)
  | 'CREATE_SUPPLIER'
  | 'UPDATE_SUPPLIER'
  | 'DELETE_SUPPLIER'
  | 'CREATE_CUSTOMER'
  | 'UPDATE_CUSTOMER'
  | 'DELETE_CUSTOMER'
  | 'CREATE_CARRIER'
  | 'UPDATE_CARRIER'
  | 'DELETE_CARRIER'
  // Invoices / Debt
  | 'CREATE_INVOICE'
  | 'UPDATE_INVOICE'
  | 'PAY_INVOICE'
  | 'UPDATE_DEBT'
  // Org
  | 'UPDATE_ORG_INFO'
  // Auth / Users
  | 'CREATE_SUB_ACCOUNT'
  // Seed
  | 'SEED_DATA';

export interface AuditEntry {
  action: AuditAction;
  /** Human-readable summary of what happened */
  detail: string;
  /** Which Firestore collection was affected */
  collectionName?: string;
  /** ID of the affected document */
  docId?: string;
  /** Any extra metadata (e.g. old status → new status) */
  meta?: Record<string, unknown>;
}

/**
 * Write an audit log entry. Fire-and-forget — never blocks the UI.
 * Silently swallows errors so audit logging can't break business flows.
 */
export function writeAuditLog(
  orgId: string,
  userId: string,
  entry: AuditEntry,
): void {
  // Firestore rule requires:
  //   - userId == uid()
  //   - immutable == true (security marker)
  //   - orgId == orgId (path match)
  // We send both `timestamp` and `createdAt` for compatibility.
  const ts = serverTimestamp();
  addDoc(collection(db, 'organizations', orgId, 'auditLogs'), {
    ...entry,
    orgId,
    userId,
    immutable: true,
    timestamp: ts,
    createdAt: ts,
  }).catch((err) => {
    console.warn('[audit] write failed:', err);
  });
}
