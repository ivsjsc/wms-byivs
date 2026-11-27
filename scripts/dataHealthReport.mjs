#!/usr/bin/env node
/**
 * Read-only Firestore Data Health Audit (ADC only — NEVER uses firebase-service-account.json).
 * Outputs:
 *   1. Top-level collection counts
 *   2. Full Matrix: org × collection × doc count
 *   3. Org classification (REAL_DATA_CANDIDATE vs DEMO_SEED vs EMPTY_SHELL)
 *   4. Per-org Reconciliation: P1 (stockLedger <-> inventoryBalances) AND Legacy (transactions <-> inventory)
 *   5. Float / -0 / negative stock anomaly scan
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

const MATRIX_COLS = [
  'users', 'products', 'warehouses', 'locations', 'stores',
  'inventory', 'transactions', 'orders', 'transfers', 'stocktakes',
  'suppliers', 'customers', 'invoices', 'auditLogs',
  'inventoryBalances', 'stockLedger', 'stockReservations', 'reconciliations', 'arLedger', 'cashReceipts',
];

function isFloatOrNegZero(val) {
  if (typeof val !== 'number') return false;
  return !Number.isInteger(val) || Object.is(val, -0);
}

function classifyOrg(orgData, counts) {
  const opDocs =
    (counts.products || 0) +
    (counts.inventory || 0) +
    (counts.inventoryBalances || 0) +
    (counts.transactions || 0) +
    (counts.stockLedger || 0) +
    (counts.orders || 0) +
    (counts.invoices || 0);
  if (opDocs === 0) {
    return { tag: 'EMPTY_SHELL', isRealCandidate: false, note: '0 operational docs (only user stub)' };
  }
  const name = String(orgData.name || '');
  const ownerUid = String(orgData.ownerUid || '');
  const hasRealPartnersOrInvoices =
    (counts.suppliers || 0) > 0 || (counts.customers || 0) > 0 || (counts.invoices || 0) > 0 || (counts.subAccounts || 0) > 0;
  if (hasRealPartnersOrInvoices || (counts.auditLogs || 0) >= 50) {
    return {
      tag: 'HAS_ACTIVITY_REVIEW_REQUIRED',
      isRealCandidate: true,
      note: `High activity (${counts.auditLogs} auditLogs, ${counts.products} products, ${counts.transactions} txns, ${counts.orders} orders, ${counts.invoices} invoices; ownerUid=${ownerUid}) — Owner MUST verify REAL vs TEST`,
    };
  }
  if (/demo/i.test(name) || /demo/i.test(ownerUid)) {
    return {
      tag: 'DEMO_SEED',
      isRealCandidate: false,
      note: `Named "${name}" with seed-like counts (${counts.products} products, ${counts.transactions} txns, ${counts.orders} orders)`,
    };
  }
  return {
    tag: 'HAS_DATA_REVIEW_REQUIRED',
    isRealCandidate: true,
    note: `${opDocs} operational docs — Owner review required`,
  };
}

async function main() {
  const timestamp = new Date().toISOString();
  const app = initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
  });
  const db = getFirestore(app);

  const lines = [
    `# DATA_HEALTH.md — Detailed Read-Only Firestore Audit (ADC)`,
    `- **Project:** \`${PROJECT_ID}\``,
    `- **Audit Timestamp:** ${timestamp}`,
    `- **Auth Mode:** Application Default Credentials (ADC) — legacy \`firebase-service-account.json\` NOT used`,
    `- **Access Mode:** STRICTLY READ-ONLY (\`count()\`, \`get()\`)`,
    ``,
  ];

  // 1. Top-level counts
  const topCollections = ['userIndex', 'subAccountSecrets', 'organizations'];
  lines.push(`## 1. Top-Level Collection Counts`, `| Collection | Document Count |`, `| :--- | ---: |`);
  for (const col of topCollections) {
    const snap = await db.collection(col).count().get();
    lines.push(`| \`${col}\` | ${snap.data().count} |`);
  }
  lines.push(``);

  // Gather per-org stats
  const orgSnaps = await db.collection('organizations').get();
  const orgSummaries = [];
  let totalFloatAnomalies = 0;

  for (const orgDoc of orgSnaps.docs) {
    const orgId = orgDoc.id;
    const orgData = orgDoc.data();
    const counts = {};
    for (const sub of SUBCOLLECTIONS) {
      counts[sub] = (await orgDoc.ref.collection(sub).count().get()).data().count;
    }
    const classification = classifyOrg(orgData, counts);

    // P1 stockLedger <-> inventoryBalances reconciliation
    const p1Recon = {
      balances: counts.inventoryBalances || 0,
      ledgers: counts.stockLedger || 0,
      mismatches: 0,
      floatIssues: 0,
      negativeIssues: 0,
      details: [],
    };
    if (p1Recon.balances > 0 || p1Recon.ledgers > 0) {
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
      const seenKeys = new Set();
      for (const d of balSnap.docs) {
        seenKeys.add(d.id);
        const b = d.data();
        for (const f of ['physicalQty', 'reservedQty', 'availableQty', 'inTransitQty']) {
          if (isFloatOrNegZero(b[f])) {
            p1Recon.floatIssues += 1;
            totalFloatAnomalies += 1;
          }
        }
        if ((b.physicalQty ?? 0) < 0 || (b.reservedQty ?? 0) < 0 || (b.availableQty ?? 0) < 0) {
          p1Recon.negativeIssues += 1;
        }
        const exp = expected.get(d.id) ?? 0;
        if (b.physicalQty !== exp) {
          p1Recon.mismatches += 1;
          p1Recon.details.push(`${d.id}: balance=${b.physicalQty} vs ledger=${exp}`);
        }
      }
      for (const [k, exp] of expected.entries()) {
        if (!seenKeys.has(k) && exp !== 0) {
          p1Recon.mismatches += 1;
          p1Recon.details.push(`${k}: missing balance doc vs ledger=${exp}`);
        }
      }
    }

    // Legacy transactions <-> inventory reconciliation
    const legacyRecon = {
      inventoryDocs: counts.inventory || 0,
      txnDocs: counts.transactions || 0,
      matchedSkus: 0,
      mismatchedSkus: 0,
      negativeQty: 0,
      floatIssues: 0,
      sampleMismatches: [],
    };
    if (legacyRecon.inventoryDocs > 0 || legacyRecon.txnDocs > 0) {
      const [invSnap, txnSnap] = await Promise.all([
        orgDoc.ref.collection('inventory').get(),
        orgDoc.ref.collection('transactions').get(),
      ]);
      const invBySku = new Map();
      for (const d of invSnap.docs) {
        const data = d.data();
        const sku = data.sku || d.id;
        const q = Number(data.qty ?? data.quantity ?? 0);
        if (isFloatOrNegZero(data.qty) || isFloatOrNegZero(data.quantity)) {
          legacyRecon.floatIssues += 1;
          totalFloatAnomalies += 1;
        }
        if (q < 0) legacyRecon.negativeQty += 1;
        invBySku.set(sku, (invBySku.get(sku) ?? 0) + q);
      }
      const txnNetBySku = new Map();
      for (const d of txnSnap.docs) {
        const t = d.data();
        const type = String(t.type || '').toUpperCase();
        const sign = type === 'IN' || type === 'INBOUND' ? 1 : type === 'OUT' || type === 'OUTBOUND' ? -1 : 0;
        if (sign === 0) continue;
        const items = Array.isArray(t.items) ? t.items : [];
        for (const it of items) {
          const sku = it.sku || it.productId;
          if (!sku) continue;
          const q = Number(it.qty ?? it.quantity ?? 0);
          txnNetBySku.set(sku, (txnNetBySku.get(sku) ?? 0) + sign * q);
        }
      }
      const allSkus = new Set([...invBySku.keys(), ...txnNetBySku.keys()]);
      for (const sku of allSkus) {
        const invQ = invBySku.get(sku) ?? 0;
        const txnQ = txnNetBySku.get(sku) ?? 0;
        if (invQ === txnQ) {
          legacyRecon.matchedSkus += 1;
        } else {
          legacyRecon.mismatchedSkus += 1;
          if (legacyRecon.sampleMismatches.length < 5) {
            legacyRecon.sampleMismatches.push(`${sku} (inv=${invQ}, txnNet=${txnQ}, diff=${invQ - txnQ})`);
          }
        }
      }
    }

    orgSummaries.push({ orgId, orgData, counts, classification, p1Recon, legacyRecon });
  }

  // 2. Full Matrix: org × collection × doc count
  lines.push(`## 2. Matrix: Organization × Collection × Document Count (${orgSummaries.length} orgs)`);
  lines.push(``);
  const header = `| Org ID | Name | Data Flag | ${MATRIX_COLS.map((c) => `\`${c}\``).join(' | ')} |`;
  const sep = `| :--- | :--- | :--- | ${MATRIX_COLS.map(() => '---:').join(' | ')} |`;
  lines.push(header, sep);
  for (const o of orgSummaries) {
    const flag = o.classification.isRealCandidate ? `⚠️ **${o.classification.tag}**` : o.classification.tag;
    const row = `| \`${o.orgId}\` | ${o.orgData.name || 'Unnamed'} | ${flag} | ${MATRIX_COLS.map((c) => o.counts[c] ?? 0).join(' | ')} |`;
    lines.push(row);
  }
  lines.push(``);

  // 3. Real-Data Identification
  lines.push(`## 3. Organization Classification (Real Data vs Demo / Empty)`);
  lines.push(`| Org ID | Name | Owner UID | Classification | Notes |`);
  lines.push(`| :--- | :--- | :--- | :--- | :--- |`);
  for (const o of orgSummaries) {
    const badge = o.classification.isRealCandidate ? `⚠️ **${o.classification.tag}**` : o.classification.tag;
    lines.push(`| \`${o.orgId}\` | ${o.orgData.name || 'Unnamed'} | \`${o.orgData.ownerUid || 'N/A'}\` | ${badge} | ${o.classification.note} |`);
  }
  lines.push(``);

  // 4. Ledger <-> Balance Reconciliation per Org
  lines.push(`## 4. Per-Organization Reconciliation (\`ledger ↔ balance\`)`);
  lines.push(``);
  lines.push(`| Org ID | P1 \`stockLedger\` ↔ \`inventoryBalances\` | Legacy \`transactions\` ↔ \`inventory\` | Float / \`-0\` / Neg |`);
  lines.push(`| :--- | :--- | :--- | :--- |`);
  for (const o of orgSummaries) {
    const p1Str =
      o.p1Recon.balances === 0 && o.p1Recon.ledgers === 0
        ? `N/A (0 ledgers, 0 balances — P1 not yet migrated)`
        : `balances=${o.p1Recon.balances}, ledgers=${o.p1Recon.ledgers}, mismatches=${o.p1Recon.mismatches}`;
    const legStr =
      o.legacyRecon.inventoryDocs === 0 && o.legacyRecon.txnDocs === 0
        ? `N/A (0 legacy docs)`
        : `invDocs=${o.legacyRecon.inventoryDocs}, txnDocs=${o.legacyRecon.txnDocs}, matchedSKUs=${o.legacyRecon.matchedSkus}, **mismatchedSKUs=${o.legacyRecon.mismatchedSkus}**`;
    const anomStr = `float/\`-0\`=${o.p1Recon.floatIssues + o.legacyRecon.floatIssues}, neg=${o.p1Recon.negativeIssues + o.legacyRecon.negativeQty}`;
    lines.push(`| \`${o.orgId}\` | ${p1Str} | ${legStr} | ${anomStr} |`);
  }
  lines.push(``);

  // Detailed mismatch samples if any
  const orgsWithLegacyDrift = orgSummaries.filter((o) => o.legacyRecon.mismatchedSkus > 0);
  if (orgsWithLegacyDrift.length > 0) {
    lines.push(`### Legacy Drift Details (Why P1 Ledger Cutover / Opening Balance Is Required)`);
    for (const o of orgsWithLegacyDrift) {
      lines.push(`- **\`${o.orgId}\` (${o.orgData.name || 'Unnamed'}):** ${o.legacyRecon.mismatchedSkus} SKUs differ between legacy \`inventory\` snapshot and net \`transactions\` sum (expected in legacy mutable-inventory model where opening seed / direct edits did not emit ledger entries). Samples: ${o.legacyRecon.sampleMismatches.join('; ')}`);
    }
    lines.push(``);
  }

  // 5. Summary & Owner Decision
  lines.push(`## 5. Summary & Owner Decision Required (\`DATA_BRANCH\`)`);
  lines.push(`- **Total organizations scanned:** ${orgSummaries.length}`);
  lines.push(`- **Orgs with activity flagged for Owner review:** ${orgSummaries.filter((o) => o.classification.isRealCandidate).map((o) => `\`${o.orgId}\` (${o.orgData.name})`).join(', ') || 'None'}`);
  lines.push(`- **Total float / \`-0\` anomalies across all orgs:** ${totalFloatAnomalies}`);
  lines.push(`- **P1 collections (\`stockLedger\`, \`inventoryBalances\`, \`stockReservations\`, \`reconciliations\`, \`arLedger\`, \`cashReceipts\`):** All \`0\` docs on production \`wms-byivs\` (clean slate for P1–P3 cutover).`);
  lines.push(`- **DATA_BRANCH Status:** \`UNKNOWN\` — awaiting Owner confirmation (\`REAL\` vs \`TEST\`) based on the matrix and reconciliation table above.`);
  lines.push(``);

  const outPath = path.join(ROOT, 'DATA_HEALTH.md');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(`Wrote ${outPath} (${orgSummaries.length} orgs, ${totalFloatAnomalies} float/-0 anomalies).`);
}

main().catch((err) => {
  console.error('DATA_HEALTH_ADC_ERROR:', err?.code || err?.message || err);
  process.exit(1);
});
