#!/usr/bin/env node
/**
 * TC18 Performance Benchmark — Seed 15,000 stockLedger rows + 100 inventoryBalances
 * on local Firestore Emulator and measure paginated inventory report load (< 3s) + estimated reads.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const requireFromFunctions = createRequire(path.join(ROOT, 'functions', 'package.json'));
const { initializeApp } = requireFromFunctions('firebase-admin/app');
const { getFirestore, Timestamp } = requireFromFunctions('firebase-admin/firestore');

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error('ERROR: Must run inside Firebase Firestore Emulator (FIRESTORE_EMULATOR_HOST not set).');
  process.exit(2);
}

const ORG = 'UAT-REEBOK-PERF-TC18';
const LEDGER_COUNT = 15000;
const SKU_COUNT = 100;
const PAGE_SIZE = 50;

async function main() {
  const app = initializeApp({ projectId: 'demo-wms-tc18' });
  const db = getFirestore(app);
  const orgRef = db.collection('organizations').doc(ORG);

  const seedStart = performance.now();
  const baseMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

  // Seed 15,000 ledger rows in chunks of 500
  for (let offset = 0; offset < LEDGER_COUNT; offset += 500) {
    const batch = db.batch();
    for (let i = 0; i < 500; i++) {
      const idx = offset + i;
      const sku = `NU-RB${String(idx % SKU_COUNT).padStart(3, '0')}-WHT-38-A`;
      const ref = orgRef.collection('stockLedger').doc(`L-${String(idx).padStart(6, '0')}`);
      batch.set(ref, {
        schemaVersion: 1,
        orgId: ORG,
        ledgerId: ref.id,
        idempotencyKey: `K-${idx}`,
        txnType: idx % 3 === 0 ? 'SALES_ISSUE' : 'PURCHASE_RECEIPT',
        sku,
        qty: (idx % 5) + 1,
        fromLocationId: idx % 3 === 0 ? 'wh-main' : null,
        toLocationId: idx % 3 === 0 ? null : 'wh-main',
        ownershipDelta: idx % 3 === 0 ? -1 : 1,
        unitCost: 500000,
        referenceDocId: `REF-${Math.floor(idx / 5)}`,
        reservedQtyReleased: 0,
        sourceLineCount: 1,
        reason: 'TC18 perf seed',
        status: 'POSTED',
        createdBy: 'uid-admin',
        createdAt: Timestamp.fromMillis(baseMs + idx * 1000),
      });
    }
    await batch.commit();
  }

  // Seed 100 inventoryBalances + 1 precomputed summary aggregate
  const balBatch = db.batch();
  let totalPhysical = 0;
  for (let i = 0; i < SKU_COUNT; i++) {
    const sku = `NU-RB${String(i).padStart(3, '0')}-WHT-38-A`;
    const qty = 200 + i;
    totalPhysical += qty;
    balBatch.set(orgRef.collection('inventoryBalances').doc(`${sku}__wh-main`), {
      schemaVersion: 1,
      orgId: ORG,
      sku,
      locationId: 'wh-main',
      locationType: 'MAIN',
      physicalQty: qty,
      reservedQty: 0,
      availableQty: qty,
      inTransitQty: 0,
      lastLedgerId: `L-014999`,
      locationEnteredAt: Timestamp.now(),
      lastMovementAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      updatedBy: 'uid-admin',
    });
  }
  balBatch.set(orgRef.collection('aggregates').doc('inventory_summary'), {
    schemaVersion: 1,
    orgId: ORG,
    totalOwnedQty: totalPhysical,
    mainAvailable: totalPhysical,
    reserved: 0,
    inTransit: 0,
    consignedAtStores: 0,
    damagedQty: 0,
    updatedAt: Timestamp.now(),
    updatedBy: 'uid-admin',
  });
  await balBatch.commit();
  const seedMs = Math.round(performance.now() - seedStart);

  // Measure TC18 Inventory Report Load: 1 summary doc + 1 paginated balance page (50) + 1 paginated ledger page (50)
  const reportStart = performance.now();
  const [summarySnap, balPageSnap, ledgerPageSnap] = await Promise.all([
    orgRef.collection('aggregates').doc('inventory_summary').get(),
    orgRef.collection('inventoryBalances').orderBy('sku').limit(PAGE_SIZE).get(),
    orgRef.collection('stockLedger').orderBy('createdAt', 'desc').limit(PAGE_SIZE).get(),
  ]);
  const reportMs = Math.round(performance.now() - reportStart);

  const ledgerCountSnap = await orgRef.collection('stockLedger').count().get();
  const totalLedgers = ledgerCountSnap.data().count;
  const estimatedReads = (summarySnap.exists ? 1 : 0) + balPageSnap.size + ledgerPageSnap.size;

  assert.equal(totalLedgers, LEDGER_COUNT);
  assert.equal(balPageSnap.size, PAGE_SIZE);
  assert.equal(ledgerPageSnap.size, PAGE_SIZE);
  assert.ok(reportMs < 3000, `TC18 FAILED: report took ${reportMs}ms (>= 3000ms)`);

  console.log(JSON.stringify({
    test: 'TC18_PERF_BENCHMARK',
    seededLedgers: totalLedgers,
    seededBalances: SKU_COUNT,
    seedDurationMs: seedMs,
    reportLoadMs: reportMs,
    thresholdMs: 3000,
    estimatedFirestoreReads: estimatedReads,
    status: 'PASS',
  }, null, 2));
}

main().catch((err) => {
  console.error('TC18_ERROR:', err);
  process.exit(1);
});
