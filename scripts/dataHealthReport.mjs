#!/usr/bin/env node
/**
 * Read-only Firestore Data Health Audit (ADC only — NEVER uses firebase-service-account.json).
 * Counts docs per collection, lists orgs, reconciles ledger<->balance, and scans for float / -0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const requireFromFunctions = createRequire(path.join(ROOT, 'functions', 'package.json'));
const { initializeApp, applicationDefault } = requireFromFunctions('firebase-admin/app');
const { getFirestore } = requireFromFunctions('firebase-admin/firestore');
const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT || 'wms-byivs';

// Hard guard: never use legacy local service-account key file.
const credEnv = process.env.GOOGLE_APPLICATION_CREDENTIALS || '';
if (credEnv.toLowerCase().includes('firebase-service-account.json')) {
  console.error('BLOCKED: GOOGLE_APPLICATION_CREDENTIALS points to legacy firebase-service-account.json. Unset it and use ADC (`gcloud auth application-default login`).');
  process.exit(2);
}

const SUBCOLLECTIONS = [
  'users', 'userProfiles', 'subAccounts', 'auditLogs', 'products', 'productCosts',
  'locations', 'warehouses', 'stores', 'inventory', 'inventoryBalances',
  'stockLedger', 'stockReservations', 'idempotencyKeys', 'transactions',
  'orders', 'transfers', 'stocktakes', 'reconciliations', 'arLedger',
  'cashReceipts', 'aggregates', 'suppliers', 'customers', 'carriers', 'invoices',
];

function isFloatOrNegZero(val) {
  if (typeof val !== 'number') return false;
  return !Number.isInteger(val) || Object.is(val, -0);
}

async function main() {
  const timestamp = new Date().toISOString();
  const app = initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
  });
  const db = getFirestore(app);

  const lines = [
    `# DATA_HEALTH.md — Read-Only Firestore Audit (ADC)`,
    `- **Project:** \`${PROJECT_ID}\``,
    `- **Audit Timestamp:** ${timestamp}`,
    `- **Auth Mode:** Application Default Credentials (ADC) — legacy \`firebase-service-account.json\` NOT used`,
    `- **Access Mode:** STRICTLY READ-ONLY (\`count()\`, \`get()\`)`,
    ``,
  ];

  // Top-level counts
  const topCollections = ['userIndex', 'subAccountSecrets', 'organizations'];
  lines.push(`## 1. Top-Level Collection Counts`, `| Collection | Document Count |`, `| :--- | ---: |`);
  for (const col of topCollections) {
    const snap = await db.collection(col).count().get();
    lines.push(`| \`${col}\` | ${snap.data().count} |`);
  }
  lines.push(``);

  // Organizations
  const orgSnaps = await db.collection('organizations').get();
  lines.push(`## 2. Organizations (${orgSnaps.size} total)`, ``);

  let totalFloatAnomalies = 0;

  for (const orgDoc of orgSnaps.docs) {
    const orgId = orgDoc.id;
    const orgData = orgDoc.data();
    lines.push(`### Org: \`${orgId}\` (${orgData.name || 'Unnamed'})`);
    lines.push(`- **ownerUid:** \`${orgData.ownerUid || 'N/A'}\``);
    lines.push(``);
    lines.push(`| Subcollection | Count |`, `| :--- | ---: |`);

    const counts = {};
    for (const sub of SUBCOLLECTIONS) {
      const c = (await orgDoc.ref.collection(sub).count().get()).data().count;
      counts[sub] = c;
      if (c > 0) lines.push(`| \`${sub}\` | ${c} |`);
    }
    lines.push(``);

    // P1 stockLedger <-> inventoryBalances reconciliation + float/-0 scan
    if (counts.inventoryBalances > 0 || counts.stockLedger > 0) {
      const [balSnap, ledgerSnap] = await Promise.all([
        orgDoc.ref.collection('inventoryBalances').get(),
        orgDoc.ref.collection('stockLedger').get(),
      ]);
      const expected = new Map();
      for (const d of ledgerSnap.docs) {
        const e = d.data();
        if (e.toLocationId) {
          const k = `${e.sku}__${e.toLocationId}`;
          expected.set(k, (expected.get(k) ?? 0) + (e.qty ?? 0));
        }
        if (e.fromLocationId) {
          const k = `${e.sku}__${e.fromLocationId}`;
          expected.set(k, (expected.get(k) ?? 0) - (e.qty ?? 0));
        }
      }
      let mismatches = 0;
      let floatIssues = 0;
      for (const d of balSnap.docs) {
        const b = d.data();
        for (const f of ['physicalQty', 'reservedQty', 'availableQty', 'inTransitQty']) {
          if (isFloatOrNegZero(b[f])) {
            floatIssues += 1;
            totalFloatAnomalies += 1;
          }
        }
        const exp = expected.get(d.id) ?? 0;
        if (b.physicalQty !== exp) mismatches += 1;
      }
      lines.push(`- **P1 Reconciliation (\`stockLedger\` ↔ \`inventoryBalances\`):** balances=${balSnap.size}, ledgers=${ledgerSnap.size}, physicalQty mismatches=${mismatches}, float/\`-0\` anomalies=${floatIssues}`);
      lines.push(``);
    }

    // Legacy inventory float/-0 scan
    if (counts.inventory > 0) {
      const invSnap = await orgDoc.ref.collection('inventory').get();
      let legacyFloat = 0;
      let legacyNeg = 0;
      for (const d of invSnap.docs) {
        const q = d.data().quantity ?? d.data().qty;
        if (isFloatOrNegZero(q)) {
          legacyFloat += 1;
          totalFloatAnomalies += 1;
        }
        if (typeof q === 'number' && q < 0) legacyNeg += 1;
      }
      lines.push(`- **Legacy \`inventory\` Scan:** docs=${invSnap.size}, negative=${legacyNeg}, float/\`-0\` anomalies=${legacyFloat}`);
      lines.push(``);
    }
  }

  lines.push(`## 3. Summary & Owner Decision Required`);
  lines.push(`- **Total float / \`-0\` anomalies across all orgs:** ${totalFloatAnomalies}`);
  lines.push(`- **DATA_BRANCH Status:** \`UNKNOWN\` — awaiting Owner confirmation (\`REAL\` vs \`TEST\`) before any migration or production deploy.`);
  lines.push(``);

  const outPath = path.join(ROOT, 'DATA_HEALTH.md');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(`Wrote ${outPath} (${orgSnaps.size} orgs, ${totalFloatAnomalies} float/-0 anomalies).`);
}

main().catch((err) => {
  console.error('DATA_HEALTH_ADC_ERROR:', err?.code || err?.message || err);
  process.exit(1);
});
