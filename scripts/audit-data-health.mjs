/**
 * READ-ONLY Firestore Data Health Audit Script (P0.5)
 *
 * Strictly read-only: uses ONLY get(), listDocuments(), and count().get().
 * Never writes, updates, or deletes any Firestore document.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const PROJECT_ID = 'wms-byivs';
const SUBCOLLECTIONS = [
  'users',
  'userProfiles',
  'subAccounts',
  'notifications',
  'auditLogs',
  'products',
  'warehouses',
  'inventory',
  'transactions',
  'orders',
  'transfers',
  'stocktakes',
  'containers',
  'suppliers',
  'customers',
  'carriers',
  'invoices',
  'batches',
];

initializeApp({
  credential: applicationDefault(),
  projectId: PROJECT_ID,
});

const db = getFirestore();

async function countCollection(colRef) {
  const agg = await colRef.count().get();
  return agg.data().count;
}

async function main() {
  const startedAt = new Date().toISOString();
  const report = [];
  report.push(`# DATA_HEALTH.md — Production Firestore Read-Only Audit (P0.5)`);
  report.push(`- **Project:** \`${PROJECT_ID}\``);
  report.push(`- **Audit Timestamp:** ${startedAt}`);
  report.push(`- **Mode:** STRICTLY READ-ONLY (\`count()\`, \`listDocuments()\`, \`get()\`)`);
  report.push('');

  const topCollections = ['userIndex', 'subAccountSecrets', 'organizations'];
  report.push('## 1. Top-Level Collection Counts');
  report.push('| Collection | Document Count |');
  report.push('| :--- | ---: |');
  for (const col of topCollections) {
    const c = await countCollection(db.collection(col));
    report.push(`| \`${col}\` | ${c} |`);
  }
  report.push('');

  const orgRefs = await db.collection('organizations').listDocuments();
  report.push(`## 2. Organizations (${orgRefs.length} total)`);

  for (const orgRef of orgRefs) {
    const orgSnap = await orgRef.get();
    const orgData = orgSnap.data() || {};
    report.push(`### Org: \`${orgRef.id}\` (${orgData.name || 'Unnamed'})`);
    report.push(`- **ownerUid:** \`${orgData.ownerUid || 'N/A'}\``);
    report.push('');
    report.push('| Subcollection | Count |');
    report.push('| :--- | ---: |');

    const counts = {};
    for (const sub of SUBCOLLECTIONS) {
      const c = await countCollection(orgRef.collection(sub));
      counts[sub] = c;
      if (c > 0) {
        report.push(`| \`${sub}\` | ${c} |`);
      }
    }
    if (Object.values(counts).every((v) => v === 0)) {
      report.push('| *(all subcollections empty)* | 0 |');
    }
    report.push('');

    // Reconcile inventory vs transactions (IN/OUT)
    if (counts.inventory > 0 || counts.transactions > 0) {
      const invSnap = await orgRef.collection('inventory').get();
      const invBySku = new Map();
      let totalInvQty = 0;
      let negativeInvCount = 0;

      invSnap.forEach((d) => {
        const data = d.data();
        const sku = data.sku || d.id;
        const qty = Number(data.qty ?? data.quantity ?? 0);
        totalInvQty += qty;
        if (qty < 0) negativeInvCount += 1;
        invBySku.set(sku, (invBySku.get(sku) || 0) + qty);
      });

      const txnSnap = await orgRef.collection('transactions').get();
      const netBySku = new Map();
      let inCount = 0;
      let outCount = 0;
      let otherCount = 0;

      txnSnap.forEach((d) => {
        const data = d.data();
        const type = data.type;
        if (type === 'IN') inCount += 1;
        else if (type === 'OUT') outCount += 1;
        else otherCount += 1;

        const items = Array.isArray(data.items) ? data.items : [];
        for (const it of items) {
          if (!it?.sku) continue;
          const q = Number(it.qty || 0);
          if (type === 'IN') {
            netBySku.set(it.sku, (netBySku.get(it.sku) || 0) + q);
          } else if (type === 'OUT') {
            netBySku.set(it.sku, (netBySku.get(it.sku) || 0) - q);
          }
        }
      });

      const allSkus = new Set([...invBySku.keys(), ...netBySku.keys()]);
      const mismatches = [];
      for (const sku of allSkus) {
        const inv = invBySku.get(sku) || 0;
        const net = netBySku.get(sku) || 0;
        if (inv !== net) {
          mismatches.push({ sku, inv, net, diff: inv - net });
        }
      }

      report.push(`**Ledger ↔ Inventory Reconciliation (\`${orgRef.id}\`):**`);
      report.push(`- Total \`inventory\` units: **${totalInvQty}** across ${invSnap.size} docs (negative docs: ${negativeInvCount})`);
      report.push(`- Total \`transactions\`: **${txnSnap.size}** (IN: ${inCount}, OUT: ${outCount}, Other: ${otherCount})`);
      report.push(`- SKUs with \`inventory != (IN - OUT)\` variance: **${mismatches.length}** / ${allSkus.size}`);
      if (mismatches.length > 0) {
        report.push('');
        report.push('| SKU | Inventory Qty | Ledger Net (IN - OUT) | Variance |');
        report.push('| :--- | ---: | ---: | ---: |');
        for (const m of mismatches.slice(0, 20)) {
          report.push(`| \`${m.sku}\` | ${m.inv} | ${m.net} | ${m.diff > 0 ? '+' : ''}${m.diff} |`);
        }
        if (mismatches.length > 20) {
          report.push(`| *...and ${mismatches.length - 20} more* | | | |`);
        }
      }
      report.push('');
    }
  }

  const outPath = process.env.DATA_HEALTH_OUT || path.resolve('DATA_HEALTH.md');
  fs.writeFileSync(outPath, report.join('\n'), 'utf8');
  console.log(`Wrote ${outPath} (${orgRefs.length} orgs audited).`);
}

main().catch((err) => {
  console.error('Data health audit failed:', err);
  process.exit(1);
});
