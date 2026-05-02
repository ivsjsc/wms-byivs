import {
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  serverTimestamp,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';

/** All org-level collections that the WMS app uses */
const COLLECTIONS = [
  'products',
  'warehouses',
  'inventory',
  'transactions',
  'orders',
  'transfers',
  'stocktakes',
  'containers',
  'auditLogs',
  'subAccounts',
  'users',
] as const;

export type CollectionName = (typeof COLLECTIONS)[number];

export interface BackupData {
  version: '1.0';
  exportedAt: string;
  orgId: string;
  orgInfo?: Record<string, unknown>;
  collections: {
    [K in CollectionName]?: { id: string; data: Record<string, unknown> }[];
  };
}

/**
 * Export ALL data from an organization into a JSON object.
 */
export async function exportOrgData(
  orgId: string,
  onProgress?: (msg: string) => void,
): Promise<BackupData> {
  const log = onProgress ?? (() => {});
  const backup: BackupData = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    orgId,
    collections: {},
  };

  // Org info
  log('Đọc thông tin tổ chức...');
  const { getDoc } = await import('firebase/firestore');
  const orgSnap = await getDoc(doc(db, 'organizations', orgId));
  if (orgSnap.exists()) {
    const d = orgSnap.data();
    // Strip Firestore Timestamps → ISO strings
    backup.orgInfo = serializeDoc(d);
  }

  // Each collection
  for (const colName of COLLECTIONS) {
    log(`Xuất ${colName}...`);
    const snap = await getDocs(collection(db, 'organizations', orgId, colName));
    const docs: { id: string; data: Record<string, unknown> }[] = [];
    snap.forEach((d) => {
      docs.push({ id: d.id, data: serializeDoc(d.data()) });
    });
    if (docs.length > 0) {
      backup.collections[colName] = docs;
    }
    log(`${colName}: ${docs.length} bản ghi`);
  }

  return backup;
}

/**
 * Import / Restore data from a BackupData JSON into an organization.
 * Uses `setDoc` with merge for non-destructive restore.
 * option `clearFirst` deletes existing docs before restoring.
 */
export async function importOrgData(
  orgId: string,
  userId: string,
  data: BackupData,
  options: { clearFirst?: boolean } = {},
  onProgress?: (msg: string) => void,
): Promise<{ total: number }> {
  const log = onProgress ?? (() => {});
  let total = 0;

  // Restore org info (non-critical — skip if fails)
  if (data.orgInfo) {
    log('Khôi phục thông tin tổ chức...');
    try {
      const { orgId: _oid, ownerUid: _own, createdAt: _ca, ...rest } = data.orgInfo as any;
      await setDoc(doc(db, 'organizations', orgId), {
        ...rest,
        orgId,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } catch (e) {
      log('Bỏ qua cập nhật thông tin tổ chức (quyền hạn).');
      console.warn('[backup] orgInfo restore skipped:', e);
    }
  }

  for (const colName of COLLECTIONS) {
    const docs = data.collections[colName];
    if (!docs || docs.length === 0) continue;

    log(`Khôi phục ${colName} (${docs.length})...`);

    // Optional: clear existing data first (skip auditLogs — immutable, delete not allowed)
    if (options.clearFirst && colName !== 'auditLogs') {
      log(`Xoá dữ liệu cũ ${colName}...`);
      const existingSnap = await getDocs(collection(db, 'organizations', orgId, colName));
      const batch = writeBatch(db);
      let batchCount = 0;
      existingSnap.forEach((d) => {
        batch.delete(d.ref);
        batchCount++;
      });
      if (batchCount > 0) await batch.commit();
    }

    // Write docs — wrap each in try/catch so one failure doesn't stop everything
    let written = 0;
    for (const item of docs) {
      try {
        const restored = deserializeDoc(item.data);
        if (colName === 'auditLogs') {
          const { userId: origUserId, ...restLog } = restored as any;
          await addDoc(collection(db, 'organizations', orgId, colName), {
            ...restLog,
            orgId,
            userId, // current user — required by Firestore rule
            originalUserId: origUserId ?? null,
            restoredFrom: data.exportedAt,
            createdAt: serverTimestamp(),
          });
        } else if (colName === 'users' || colName === 'subAccounts') {
          continue; // Auth-linked, don't overwrite
        } else {
          await setDoc(
            doc(db, 'organizations', orgId, colName, item.id),
            { ...restored, orgId },
            { merge: true },
          );
        }
        written++;
        total++;
      } catch (e) {
        console.warn(`[backup] ${colName}/${item.id} write failed:`, e);
      }
    }
    log(`${colName}: ${written}/${docs.length} bản ghi đã khôi phục`);
  }

  // Add audit log for the restore
  await addDoc(collection(db, 'organizations', orgId, 'auditLogs'), {
    action: 'RESTORE_BACKUP',
    detail: `Khôi phục dữ liệu từ bản sao lưu (${data.exportedAt}). Tổng: ${total} bản ghi.`,
    orgId,
    userId,
    createdAt: serverTimestamp(),
  });

  return { total };
}

/** Collections that can be safely wiped (skip auth-linked + immutable audit logs) */
const CLEARABLE_COLLECTIONS: CollectionName[] = [
  'products',
  'warehouses',
  'inventory',
  'transactions',
  'orders',
  'transfers',
  'stocktakes',
];

/**
 * Delete ALL business data from an organization.
 * Preserves: users, subAccounts (auth-linked), auditLogs (immutable).
 * Processes in batches of 400 to stay within Firestore limits.
 */
export async function clearAllData(
  orgId: string,
  userId: string,
  onProgress?: (msg: string) => void,
): Promise<{ total: number }> {
  const log = onProgress ?? (() => {});
  let total = 0;

  for (const colName of CLEARABLE_COLLECTIONS) {
    log(`Đang xoá ${colName}...`);
    const snap = await getDocs(collection(db, 'organizations', orgId, colName));
    if (snap.empty) {
      log(`${colName}: trống`);
      continue;
    }

    // Delete in batches of 400
    let batch = writeBatch(db);
    let batchCount = 0;
    for (const d of snap.docs) {
      batch.delete(d.ref);
      batchCount++;
      total++;
      if (batchCount >= 400) {
        await batch.commit();
        batch = writeBatch(db);
        batchCount = 0;
      }
    }
    if (batchCount > 0) await batch.commit();
    log(`${colName}: đã xoá ${snap.size} bản ghi`);
  }

  // Write audit log for the wipe
  await addDoc(collection(db, 'organizations', orgId, 'auditLogs'), {
    action: 'CLEAR_ALL_DATA',
    detail: `Xoá toàn bộ dữ liệu (${total} bản ghi). Collections: ${CLEARABLE_COLLECTIONS.join(', ')}`,
    orgId,
    userId,
    createdAt: serverTimestamp(),
  });

  return { total };
}

/**
 * Download backup as JSON file
 */
export function downloadBackupJSON(backup: BackupData) {
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wms-backup_${backup.orgId}_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Read a JSON file from a File input
 */
export async function readBackupJSON(file: File): Promise<BackupData> {
  const text = await file.text();
  const data = JSON.parse(text);
  if (data.version !== '1.0' || !data.orgId || !data.collections) {
    throw new Error('File không đúng định dạng backup WMS.');
  }
  return data as BackupData;
}

// ─── Helpers ─────────────────────────────────────────────

/** Convert Firestore Timestamp objects → ISO strings for JSON export */
function serializeDoc(data: Record<string, any>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(data)) {
    if (val && typeof val === 'object' && typeof val.toDate === 'function') {
      result[key] = val.toDate().toISOString();
    } else if (Array.isArray(val)) {
      result[key] = val.map((v) =>
        v && typeof v === 'object' && typeof v.toDate === 'function'
          ? v.toDate().toISOString()
          : v && typeof v === 'object' && !Array.isArray(v)
          ? serializeDoc(v)
          : v,
      );
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      result[key] = serializeDoc(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

/** Deserialize — keep ISO strings as-is (Firestore stores strings fine) */
function deserializeDoc(data: Record<string, unknown>): Record<string, unknown> {
  // No transformation needed — ISO strings are portable
  return { ...data };
}
