import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertFails,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  postStockMovement,
} from '../src/lib/stockService.ts';
import {
  calculateReconciliationLines,
  confirmAndLockReconciliation,
  confirmInTransitReceipt,
  createReconciliation,
  createStore,
  dispatchConsignment,
  dispatchInTransitTransfer,
  exportReconciliationCsv,
  exportReconciliationHtml,
  processStoreRecallQC,
  recordConsignmentSale,
} from '../src/lib/distributionService.ts';
import {
  cancelReservedOrder,
  completeOrderAndPostAr,
  computeDashboardKpis,
  computeExactOrderFinancials,
  confirmAndReserveOrder,
  createOrder,
  processCustomerReturnToQc,
  recordCashReceipt,
  resolveUnitPrice,
  shipReservedOrder,
} from '../src/lib/commercialService.ts';
import { inventoryBalanceId, isValidSkuFormat } from '../src/types/inventory.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rules = fs.readFileSync(path.join(__dirname, '../DRAFT_firestore.rules'), 'utf8');

let ORG = 'UAT-REEBOK-SANDBOX';
let seq = 0;
const OWNER = 'uid-owner';
const ADMIN = 'uid-admin';
const MANAGER = 'uid-manager';
const STAFF = 'uid-staff';
const ACCOUNTANT = 'uid-accountant';
const SKU_A = 'NU-RB012-WHT-38-A';
const SKU_B = 'NAM-RB015-BLK-42-A';
const MAIN = 'wh-main';
const STORE_A_ID = 'store-a';
const STORE_A_LOC = 'loc-store-a';

let testEnv;

function dbFor(uid) {
  return testEnv.authenticatedContext(uid).firestore();
}

function orgDoc(db, col, id) {
  return doc(db, 'organizations', ORG, col, id);
}

async function colDocs(db, col) {
  const snap = await getDocs(collection(doc(db, 'organizations', ORG), col));
  return snap.docs.map((d) => d.data());
}

async function readBal(db, sku, loc) {
  const snap = await getDoc(orgDoc(db, 'inventoryBalances', inventoryBalanceId(sku, loc)));
  return snap.exists() ? snap.data() : null;
}

function seedBalance(sku, locationId, locationType, physicalQty) {
  const now = new Date();
  return {
    schemaVersion: 1,
    orgId: ORG,
    sku,
    locationId,
    locationType,
    physicalQty,
    reservedQty: 0,
    availableQty: physicalQty,
    inTransitQty: locationType === 'IN_TRANSIT' ? physicalQty : 0,
    lastLedgerId: `seed-${sku}-${locationId}`,
    locationEnteredAt: now,
    lastMovementAt: now,
    updatedAt: now,
    updatedBy: ADMIN,
  };
}

async function assertLedgerBalanceReconciliation() {
  const db = dbFor(ADMIN);
  const [ledgers, balances, reservations] = await Promise.all([
    colDocs(db, 'stockLedger'),
    colDocs(db, 'inventoryBalances'),
    colDocs(db, 'stockReservations'),
  ]);

  const expectedPhysical = new Map([
    [inventoryBalanceId(SKU_A, MAIN), 50],
    [inventoryBalanceId(SKU_B, MAIN), 30],
  ]);

  for (const e of ledgers) {
    assert.equal(e.status, 'POSTED');
    assert.ok(Number.isSafeInteger(e.qty) && e.qty > 0);
    if (e.toLocationId) {
      const k = inventoryBalanceId(e.sku, e.toLocationId);
      expectedPhysical.set(k, (expectedPhysical.get(k) ?? 0) + e.qty);
    }
    if (e.fromLocationId) {
      const k = inventoryBalanceId(e.sku, e.fromLocationId);
      expectedPhysical.set(k, (expectedPhysical.get(k) ?? 0) - e.qty);
    }
  }

  const expectedReserved = new Map();
  for (const r of reservations) {
    if (r.status === 'ACTIVE' || r.status === 'PARTIALLY_RELEASED') {
      const k = inventoryBalanceId(r.sku, r.locationId);
      expectedReserved.set(k, (expectedReserved.get(k) ?? 0) + (r.qty - (r.releasedQty ?? 0)));
    }
  }

  for (const b of balances) {
    const k = inventoryBalanceId(b.sku, b.locationId);
    for (const f of ['physicalQty', 'reservedQty', 'availableQty', 'inTransitQty']) {
      assert.ok(Number.isSafeInteger(b[f]) && b[f] >= 0 && !Object.is(b[f], -0), `Invalid int ${k}.${f}=${b[f]}`);
    }
    const expPhys = expectedPhysical.get(k) ?? 0;
    const expRes = expectedReserved.get(k) ?? 0;
    assert.equal(b.physicalQty, expPhys, `physicalQty mismatch for ${k}`);
    assert.equal(b.reservedQty, expRes, `reservedQty mismatch for ${k}`);
    assert.equal(b.availableQty, expPhys - expRes, `availableQty mismatch for ${k}`);
    assert.equal(b.inTransitQty, b.locationType === 'IN_TRANSIT' ? expPhys : 0, `inTransitQty mismatch for ${k}`);
  }
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'wms-p2-p3-uat',
    firestore: { rules },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  ORG = `UAT-REEBOK-SANDBOX-${++seq}`;
  await testEnv?.cleanup();
  testEnv = await initializeTestEnvironment({
    projectId: 'wms-p2-p3-uat',
    firestore: { rules },
  });
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'organizations', ORG), { orgId: ORG, ownerUid: OWNER, name: 'UAT Reebok Sandbox' });
    await setDoc(orgDoc(db, 'users', ADMIN), { uid: ADMIN, orgId: ORG, role: 'ADMIN' });
    await setDoc(orgDoc(db, 'users', MANAGER), { uid: MANAGER, orgId: ORG, role: 'WAREHOUSE_MANAGER' });
    await setDoc(orgDoc(db, 'users', STAFF), { uid: STAFF, orgId: ORG, role: 'WAREHOUSE_STAFF', warehouseAccess: [MAIN] });
    await setDoc(orgDoc(db, 'users', ACCOUNTANT), { uid: ACCOUNTANT, orgId: ORG, role: 'ACCOUNTANT' });
    await setDoc(orgDoc(db, 'products', SKU_A), {
      orgId: ORG, sku: SKU_A, name: 'Reebok Classic White 38',
      wholesalePrices: { L1: 800000, L2: 850000, L3: 900000 }, retailPrice: 1200000,
    });
    await setDoc(orgDoc(db, 'products', SKU_B), {
      orgId: ORG, sku: SKU_B, name: 'Reebok Runner Black 42',
      wholesalePrices: { L1: 900000, L2: 950000, L3: 1000000 }, retailPrice: 1400000,
    });
    await setDoc(orgDoc(db, 'locations', MAIN), {
      orgId: ORG, locationId: MAIN, code: 'MAIN', name: 'Main WH', type: 'MAIN', isActive: true,
    });
    await setDoc(orgDoc(db, 'locations', STORE_A_LOC), {
      orgId: ORG, locationId: STORE_A_LOC, code: 'STORE-A', name: 'Store A', type: 'STORE', storeId: STORE_A_ID, isActive: true,
    });
    await setDoc(orgDoc(db, 'inventoryBalances', inventoryBalanceId(SKU_A, MAIN)), seedBalance(SKU_A, MAIN, 'MAIN', 50));
    await setDoc(orgDoc(db, 'inventoryBalances', inventoryBalanceId(SKU_B, MAIN)), seedBalance(SKU_B, MAIN, 'MAIN', 30));
  });
});

afterEach(async () => {
  await assertLedgerBalanceReconciliation();
});

describe('P2 Distribution UAT (TC03, TC04, TC05, TC06, TC16)', { concurrency: false }, () => {
  it('TC03 & TC04: Consignment dispatch has 0 revenue/0 AR; store sale reduces ownership and creates append-only AR', async () => {
    const db = dbFor(ADMIN);
    assert.equal(isValidSkuFormat(SKU_A), true);

    await createStore(db, {
      orgId: ORG,
      storeId: STORE_A_ID,
      code: 'ST-A',
      name: 'Store A Consignment',
      contractType: 'CONSIGNMENT',
      creditLimit: 50000000,
      locationId: STORE_A_LOC,
      status: 'ACTIVE',
    });

    // TC03: Consignment out -> ownershipDelta = 0, ZERO AR, ZERO revenue
    const disp = await dispatchConsignment(db, {
      orgId: ORG,
      transferId: 'consign-1',
      transferNo: 'CS-001',
      fromLocationId: MAIN,
      storeLocationId: STORE_A_LOC,
      items: [{ sku: SKU_A, qty: 10, unitCost: 500000 }],
      createdBy: ADMIN,
    });
    assert.equal(disp.ledgerIds.length, 1);
    assert.equal((await readBal(db, SKU_A, MAIN)).physicalQty, 40);
    assert.equal((await readBal(db, SKU_A, STORE_A_LOC)).physicalQty, 10);
    assert.equal((await colDocs(db, 'arLedger')).length, 0);

    // TC04: Store declares sale of 4 pairs -> ownership -1 + append-only AR created
    const sale = await recordConsignmentSale(db, {
      orgId: ORG,
      saleId: 'csale-1',
      storeId: STORE_A_ID,
      storeLocationId: STORE_A_LOC,
      items: [{ sku: SKU_A, qty: 4, unitPrice: 1100000 }],
      createdBy: ADMIN,
    });
    assert.equal(sale.arAmount, 4400000);
    assert.equal((await readBal(db, SKU_A, STORE_A_LOC)).physicalQty, 6);
    const arDocs = await colDocs(db, 'arLedger');
    assert.equal(arDocs.length, 1);
    assert.equal(arDocs[0].amount, 4400000);
    // AR is append-only (cannot be updated or deleted)
    await assertFails(updateDoc(orgDoc(db, 'arLedger', sale.arEntryId), { amount: 1 }));
  });

  it('TC05: In-transit transfer records short receipt discrepancy and keeps unreceived stock in IN_TRANSIT', async () => {
    const db = dbFor(ADMIN);
    await dispatchInTransitTransfer(db, {
      orgId: ORG,
      transferId: 'xfer-1',
      transferNo: 'TR-001',
      type: 'WAREHOUSE_TRANSFER',
      fromLocationId: MAIN,
      toLocationId: STORE_A_LOC,
      items: [{ sku: SKU_A, sentQty: 8 }],
      createdBy: ADMIN,
    });
    assert.equal((await readBal(db, SKU_A, MAIN)).physicalQty, 42);
    assert.equal((await readBal(db, SKU_A, 'IN_TRANSIT')).inTransitQty, 8);

    const receipt = await confirmInTransitReceipt(db, {
      orgId: ORG,
      transferId: 'xfer-1',
      receivedItems: [{ sku: SKU_A, receivedQty: 6 }],
      receivedBy: ADMIN,
      discrepancyReport: '2 pairs missing in carton #2',
    });
    assert.equal(receipt.status, 'DISCREPANCY');
    assert.equal((await readBal(db, SKU_A, STORE_A_LOC)).physicalQty, 6);
    assert.equal((await readBal(db, SKU_A, 'IN_TRANSIT')).inTransitQty, 2);
  });

  it('TC06: Store recall QC splits GOOD / DAMAGED / LOST with exact conservation and dual-control approval', async () => {
    const db = dbFor(ADMIN);
    await dispatchConsignment(db, {
      orgId: ORG,
      transferId: 'consign-recall-seed',
      transferNo: 'CS-002',
      fromLocationId: MAIN,
      storeLocationId: STORE_A_LOC,
      items: [{ sku: SKU_A, qty: 10 }],
      createdBy: ADMIN,
    });

    const qc = await processStoreRecallQC(db, {
      orgId: ORG,
      transferId: 'recall-1',
      transferNo: 'RC-001',
      storeLocationId: STORE_A_LOC,
      goodDestinationLocationId: MAIN,
      items: [{ sku: SKU_A, sentQty: 10, qcGoodQty: 7, qcDamagedQty: 2, qcLostQty: 1 }],
      createdBy: ADMIN,
      approvedBy: MANAGER,
    });
    assert.equal(qc.status, 'DISCREPANCY');
    assert.equal((await readBal(db, SKU_A, STORE_A_LOC)).physicalQty, 0);
    assert.equal((await readBal(db, SKU_A, MAIN)).physicalQty, 47); // 50 - 10 + 7
    assert.equal((await readBal(db, SKU_A, 'DAMAGED')).physicalQty, 2);
  });

  it('TC16: Weekly store reconciliation calculates sold qty, generates AR, exports CSV/HTML, and locks immutably', async () => {
    const db = dbFor(ADMIN);
    await dispatchConsignment(db, {
      orgId: ORG,
      transferId: 'consign-rec-seed',
      transferNo: 'CS-003',
      fromLocationId: MAIN,
      storeLocationId: STORE_A_LOC,
      items: [{ sku: SKU_A, qty: 12 }],
      createdBy: ADMIN,
    });

    const calc = calculateReconciliationLines([{
      sku: SKU_A,
      openingQty: 0,
      receivedQty: 12,
      otherInflowQty: 0,
      actualClosingQty: 7,
      otherOutflowQty: 0,
      declaredSoldQty: 5,
      unitPrice: 1000000,
    }]);
    assert.equal(calc.totalCalculatedSoldQty, 5);
    assert.equal(calc.totalArGenerated, 5000000);
    assert.equal(calc.hasDiscrepancy, false);

    const rec = await createReconciliation(db, {
      orgId: ORG,
      recId: 'rec-w47',
      storeId: STORE_A_ID,
      locationId: STORE_A_LOC,
      periodStart: '2026-11-20',
      periodEnd: '2026-11-26',
      lines: [{
        sku: SKU_A, openingQty: 0, receivedQty: 12, actualClosingQty: 7, declaredSoldQty: 5, unitPrice: 1000000,
      }],
      createdBy: ADMIN,
    });

    const csv = exportReconciliationCsv(rec);
    assert.ok(csv.startsWith('\uFEFFSKU,Opening'));
    assert.ok(csv.includes('5000000'));
    const html = exportReconciliationHtml(rec);
    assert.ok(html.includes('BẢNG ĐỐI SOÁT KÝ GỬI'));

    const locked = await confirmAndLockReconciliation(dbFor(OWNER), {
      orgId: ORG,
      recId: 'rec-w47',
      actorUid: ADMIN,
      approvedBy: OWNER,
    });
    assert.equal(locked.totalArGenerated, 5000000);
    assert.equal((await readBal(db, SKU_A, STORE_A_LOC)).physicalQty, 7);

    // LOCKED reconciliation cannot be modified (enforced by Rules)
    await assertFails(updateDoc(orgDoc(db, 'reconciliations', 'rec-w47'), { status: 'DRAFT' }));
  });
});

describe('P3 Commercial & Finance UAT (TC07, TC08, TC09, TC17)', { concurrency: false }, () => {
  it('TC07 & TC08: Wholesale tiers, credit limit guard, atomic reserve, single-deduction ship, and cancel release', async () => {
    const db = dbFor(ADMIN);
    const l1Price = resolveUnitPrice({ wholesalePrices: { L1: 800000, L2: 850000, L3: 900000 }, retailPrice: 1200000 }, 'L1');
    assert.equal(l1Price, 800000);

    // Credit limit guard rejects over-limit wholesale order
    await assert.rejects(
      createOrder(db, {
        orgId: ORG, orderId: 'ord-overlimit', orderNo: 'SO-OVER', channel: 'WHOLESALE',
        customerId: 'cust-1', priceTier: 'L1', warehouseId: MAIN,
        items: [{ sku: SKU_A, qty: 10, unitPrice: l1Price, lineTotal: 8000000, unitCostSnapshot: 500000 }],
        currentArBalance: 5000000, creditLimit: 10000000, createdBy: ADMIN,
      }),
      (err) => err?.code === 'INVALID_REQUEST',
    );

    // Valid wholesale order: reserve -> ship (single deduction) -> complete + AR
    await createOrder(db, {
      orgId: ORG, orderId: 'ord-ws-1', orderNo: 'SO-001', channel: 'WHOLESALE',
      customerId: 'cust-1', priceTier: 'L1', warehouseId: MAIN,
      items: [{ sku: SKU_A, qty: 5, unitPrice: l1Price, lineTotal: 4000000, unitCostSnapshot: 500000 }],
      createdBy: ADMIN,
    });
    await confirmAndReserveOrder(db, { orgId: ORG, orderId: 'ord-ws-1', actorUid: ADMIN });
    let bal = await readBal(db, SKU_A, MAIN);
    assert.equal(bal.physicalQty, 50);
    assert.equal(bal.reservedQty, 5);
    assert.equal(bal.availableQty, 45);

    await shipReservedOrder(db, { orgId: ORG, orderId: 'ord-ws-1', actorUid: ADMIN });
    bal = await readBal(db, SKU_A, MAIN);
    assert.equal(bal.physicalQty, 45); // Single deduction: 50 - 5 = 45 (NOT 40!)
    assert.equal(bal.reservedQty, 0);
    assert.equal(bal.availableQty, 45);

    const ar = await completeOrderAndPostAr(db, { orgId: ORG, orderId: 'ord-ws-1', actorUid: ADMIN });
    assert.equal(ar.amount, 4000000);

    // Cancel reserved order releases reservation cleanly
    await createOrder(db, {
      orgId: ORG, orderId: 'ord-cancel', orderNo: 'SO-CANCEL', channel: 'WHOLESALE',
      customerId: 'cust-1', priceTier: 'L1', warehouseId: MAIN,
      items: [{ sku: SKU_B, qty: 4, unitPrice: 900000, lineTotal: 3600000, unitCostSnapshot: 550000 }],
      createdBy: ADMIN,
    });
    await confirmAndReserveOrder(db, { orgId: ORG, orderId: 'ord-cancel', actorUid: ADMIN });
    assert.equal((await readBal(db, SKU_B, MAIN)).reservedQty, 4);
    await cancelReservedOrder(db, { orgId: ORG, orderId: 'ord-cancel', actorUid: ADMIN });
    assert.equal((await readBal(db, SKU_B, MAIN)).reservedQty, 0);
  });

  it('TC09: Livestream order blocks reserve without size+address confirmation, supports COD & CUSTOMER_RETURN to QC', async () => {
    const db = dbFor(ADMIN);
    await createOrder(db, {
      orgId: ORG, orderId: 'ord-live-1', orderNo: 'LV-001', channel: 'LIVESTREAM',
      customerId: 'cust-tiktok-1', priceTier: 'RETAIL', warehouseId: MAIN,
      items: [{ sku: SKU_A, qty: 2, unitPrice: 1200000, lineTotal: 2400000, unitCostSnapshot: 500000 }],
      sizeConfirmed: true, addressConfirmed: false, createdBy: ADMIN,
    });

    // Missing addressConfirmed -> blocked
    await assert.rejects(
      confirmAndReserveOrder(db, { orgId: ORG, orderId: 'ord-live-1', actorUid: ADMIN }),
      (err) => err?.code === 'INVALID_REQUEST',
    );

    // Confirm both size & address -> reserve & ship succeeds
    await confirmAndReserveOrder(db, {
      orgId: ORG, orderId: 'ord-live-1', actorUid: ADMIN, sizeConfirmed: true, addressConfirmed: true,
    });
    await shipReservedOrder(db, { orgId: ORG, orderId: 'ord-live-1', actorUid: ADMIN });
    await recordCashReceipt(db, {
      orgId: ORG, receiptId: 'rcpt-cod-1', orderId: 'ord-live-1',
      counterpartyId: 'cust-tiktok-1', method: 'COD', amount: 2400000, createdBy: ADMIN,
    });

    // Customer return 1 pair -> goes to QC (ownershipDelta = +1)
    await processCustomerReturnToQc(db, {
      orgId: ORG, returnId: 'ret-1', orderId: 'ord-live-1', sku: SKU_A, qty: 1, unitCost: 500000, createdBy: ADMIN,
    });
    assert.equal((await readBal(db, SKU_A, 'QC')).physicalQty, 1);
  });

  it('TC17: Exact line-level COGS (no Math.round distortion), Finance separation, and Real Dashboard KPIs with slow-moving threshold', async () => {
    // Prove exact COGS = Σ(qty × unitCostSnapshot) even when weighted avg would round
    const items = [
      { sku: SKU_A, qty: 1, unitPrice: 1000, lineTotal: 1000, unitCostSnapshot: 10 },
      { sku: SKU_A, qty: 1, unitPrice: 1000, lineTotal: 1000, unitCostSnapshot: 11 },
    ];
    const fin = computeExactOrderFinancials(items);
    assert.equal(fin.totalAmount, 2000);
    assert.equal(fin.cogsTotal, 21); // Exact 1*10 + 1*11 = 21 (NOT Math.round(10.5)*2 = 22!)
    assert.equal(fin.grossProfit, 1979);

    const oldDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
    const kpis = computeDashboardKpis({
      balances: [
        {
          schemaVersion: 1, orgId: ORG, sku: SKU_A, locationId: MAIN, locationType: 'MAIN',
          physicalQty: 40, reservedQty: 5, availableQty: 35, inTransitQty: 0,
          lastLedgerId: 'l1', locationEnteredAt: oldDate, lastMovementAt: oldDate, updatedAt: oldDate, updatedBy: ADMIN,
        },
        {
          schemaVersion: 1, orgId: ORG, sku: SKU_A, locationId: STORE_A_LOC, locationType: 'STORE',
          physicalQty: 10, reservedQty: 0, availableQty: 10, inTransitQty: 0,
          lastLedgerId: 'l2', locationEnteredAt: new Date(), lastMovementAt: new Date(), updatedAt: new Date(), updatedBy: ADMIN,
        },
      ],
      orders: [{
        orgId: ORG, orderId: 'o1', orderNo: 'O1', channel: 'WHOLESALE', customerId: 'c1',
        priceTier: 'L1', warehouseId: MAIN, status: 'COMPLETED', items,
        ...fin, paymentStatus: 'PARTIAL', paidAmount: 500, createdBy: ADMIN, createdAt: new Date(), updatedAt: new Date(),
      }],
      arEntries: [{ amount: 2000 }],
      cashReceipts: [{ amount: 500 }],
      slowMovingThresholdDays: 14,
    });

    assert.equal(kpis.totalOwnedQty, 50);
    assert.equal(kpis.mainAvailable, 35);
    assert.equal(kpis.reserved, 5);
    assert.equal(kpis.consignedAtStores, 10);
    assert.equal(kpis.revenue, 2000);
    assert.equal(kpis.cashCollected, 500);
    assert.equal(kpis.arBalance, 1500);
    assert.equal(kpis.cogs, 21);
    assert.equal(kpis.grossProfit, 1979);
    assert.equal(kpis.slowMovingSkus.length, 1);
    assert.equal(kpis.slowMovingSkus[0].sku, SKU_A);
  });
});
