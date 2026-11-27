#!/usr/bin/env node
/**
 * P4 Backup & Restore Drill — Emulator / Sandbox only.
 * Exports all org subcollections to JSON, restores into a fresh target org,
 * and verifies 100% document count and balance field parity.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const requireFromFunctions = createRequire(path.join(ROOT, 'functions', 'package.json'));
const { initializeApp } = requireFromFunctions('firebase-admin/app');
const { getFirestore, Timestamp } = requireFromFunctions('firebase-admin/firestore');

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error('BLOCKED: Backup/restore drill must run against Firestore Emulator (FIRESTORE_EMULATOR_HOST not set).');
  process.exit(2);
}

const COLLECTIONS = ['products', 'locations', 'inventoryBalances', 'stockLedger', 'idempotencyKeys', 'arLedger'];

async function exportOrg(db, orgId) {
  const orgRef = db.collection('organizations').doc(orgId);
  const orgSnap = await orgRef.get();
  const payload = { orgId, orgData: orgSnap.data() || {}, collections: {} };
  for (const col of COLLECTIONS) {
    const snap = await orgRef.collection(col).get();
    payload.collections[col] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  }
  return payload;
}

async function restoreOrg(db, backup, targetOrgId) {
  const orgRef = db.collection('organizations').doc(targetOrgId);
  await orgRef.set({ ...backup.orgData, orgId: targetOrgId, restoredFrom: backup.orgId });
  for (const col of COLLECTIONS) {
    const entries = backup.collections[col] || [];
    const batch = db.batch();
    for (const entry of entries) {
      batch.set(orgRef.collection(col).doc(entry.id), { ...entry.data, orgId: targetOrgId });
    }
    if (entries.length > 0) await batch.commit();
  }
}

async function main() {
  const app = initializeApp({ projectId: 'demo-wms-backup-drill' });
  const db = getFirestore(app);
  const srcOrg = 'UAT-BACKUP-SRC';
  const dstOrg = 'UAT-BACKUP-RESTORED';

  // Seed source org
  const srcRef = db.collection('organizations').doc(srcOrg);
  await srcRef.set({ orgId: srcOrg, ownerUid: 'uid-owner', name: 'Backup Drill Org' });
  await srcRef.collection('products').doc('NU-RB012-WHT-38-A').set({ orgId: srcOrg, sku: 'NU-RB012-WHT-38-A', name: 'Reebok 38' });
  await srcRef.collection('locations').doc('wh-main').set({ orgId: srcOrg, locationId: 'wh-main', type: 'MAIN', isActive: true });
  await srcRef.collection('inventoryBalances').doc('NU-RB012-WHT-38-A__wh-main').set({
    schemaVersion: 1, orgId: srcOrg, sku: 'NU-RB012-WHT-38-A', locationId: 'wh-main', locationType: 'MAIN',
    physicalQty: 25, reservedQty: 0, availableQty: 25, inTransitQty: 0, lastLedgerId: 'L-1',
    updatedAt: Timestamp.now(), updatedBy: 'uid-admin',
  });
  await srcRef.collection('stockLedger').doc('L-1').set({
    schemaVersion: 1, orgId: srcOrg, ledgerId: 'L-1', sku: 'NU-RB012-WHT-38-A', qty: 25,
    fromLocationId: null, toLocationId: 'wh-main', ownershipDelta: 1, status: 'POSTED',
  });
  await srcRef.collection('idempotencyKeys').doc('K-1').set({ schemaVersion: 1, orgId: srcOrg, key: 'K-1', docId: 'L-1' });
  await srcRef.collection('arLedger').doc('AR-1').set({ schemaVersion: 1, orgId: srcOrg, amount: 1200000 });

  // Export to temp file & restore
  const backup = await exportOrg(db, srcOrg);
  const backupFile = path.join(os.tmpdir(), `wms-backup-drill-${Date.now()}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(backup, null, 2), 'utf8');
  const loaded = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  await restoreOrg(db, loaded, dstOrg);

  // Verify parity
  const verified = await exportOrg(db, dstOrg);
  for (const col of COLLECTIONS) {
    assert.equal(verified.collections[col].length, backup.collections[col].length, `Count mismatch in ${col}`);
  }
  const restoredBal = verified.collections.inventoryBalances[0].data;
  assert.equal(restoredBal.physicalQty, 25);
  assert.equal(restoredBal.availableQty, 25);
  fs.unlinkSync(backupFile);

  console.log(JSON.stringify({
    test: 'P4_BACKUP_RESTORE_DRILL',
    sourceOrg: srcOrg,
    restoredOrg: dstOrg,
    collectionsVerified: COLLECTIONS.length,
    totalDocsRestored: COLLECTIONS.reduce((s, c) => s + verified.collections[c].length, 0),
    status: 'PASS',
  }, null, 2));
}

main().catch((err) => {
  console.error('BACKUP_DRILL_ERROR:', err);
  process.exit(1);
});
