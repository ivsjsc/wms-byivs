/**
 * Firebase helper functions for orgId injection and validation
 */

import { doc, serverTimestamp, collection } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Inject orgId into form data from current user context
 */
export function injectOrgId(data: Record<string, any>, currentOrgId: string | null): Record<string, any> {
  if (!currentOrgId) {
    throw new Error('Thiếu thông tin tổ chức. Vui lòng đăng nhập lại.');
  }
  
  return {
    ...data,
    orgId: currentOrgId,
    updatedAt: serverTimestamp(),
  };
}

/**
 * Validate orgId consistency
 */
export function validateOrgId(data: Record<string, any>, currentOrgId: string | null): boolean {
  return data.orgId === currentOrgId;
}

/**
 * Create a document reference with proper orgId path
 */
export function orgDoc(collectionName: string, docId: string, orgId: string) {
  return doc(db, 'organizations', orgId, collectionName, docId);
}

/**
 * Create a collection reference with proper orgId path
 */
export function orgCollection(collectionName: string, orgId: string) {
  return collection(db, 'organizations', orgId, collectionName);
}

/**
 * Helper for creating audit log entries with orgId
 */
export function createAuditLogEntry(orgId: string, userId: string, action: string, detail: string, collectionName?: string, docId?: string, meta?: Record<string, any>) {
  return {
    orgId,
    userId,
    action,
    detail,
    collectionName,
    docId,
    meta,
    createdAt: serverTimestamp(),
  };
}

/**
 * Check if user can perform action based on role
 */
export function canPerformAction(userRole: string | null, requiredRoles: string[]): boolean {
  if (!userRole) return false;
  return requiredRoles.includes(userRole);
}

/**
 * Get current user's role from context
 */
export function getUserRole(memberships: any[], currentOrgId: string | null): string | null {
  if (!currentOrgId || !memberships.length) return null;
  const membership = memberships.find((m: any) => m.orgId === currentOrgId);
  return membership?.role || null;
}

/**
 * Format orgId for display
 */
export function formatOrgId(orgId: string): string {
  return orgId.length > 10 ? orgId.slice(0, 10) + '...' : orgId;
}

/**
 * Validate if orgId is valid format
 */
export function isValidOrgId(orgId: string): boolean {
  return typeof orgId === 'string' && orgId.length > 0 && orgId.length <= 128;
}
