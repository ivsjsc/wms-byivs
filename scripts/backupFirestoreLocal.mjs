#!/usr/bin/env node
/**
 * Spark-Compatible Read-Only Local Firestore JSON Backup (ADC only).
 * Replaces `gcloud firestore export` (which requires Blaze/GCS) on Spark Plan.
 *
 * Usage:
 *   node scripts/backupFirestoreLocal.mjs
 * Output:
 *   .backups/<timestamp>/backup.json (gitignored)
 *   .backups/<timestamp>/manifest.json
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const requireFromFunctions = createRequire(path.join(ROOT, 'functions', 'package.json'));
const { initializeApp, applicationDefault } = requireFromFunctions('firebase-admin/app');
const { getFirestore, Timestamp } = requireFromFunctions('firebase-admin/firestore');

const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT || 'wms-byivs';

const credEnv = process.env.GOOGLE_APPLICATION_CREDENTIALS || '';
if (credEnv.toLowerCase().includes('firebase-service-account.json')) {
  console.error('BLOCKED: GOOGLE_APPLICATION_CREDENTIALS points to legacy firebase-service-account.json. Use ADC only.');
  process.exit(2);
}

const SUBCOLLECTIONS = [
  'users', 'userProfiles', 'subAccounts', 'auditLogs', 'products', 'productCosts',
  'locations', 'warehouses', 'stores', 'inventory', 'inventoryBalances',
  'stockLedger', 'stockReservations', 'idempotencyKeys', 'transactions',
  'orders', 'transfers', 'stocktakes', 'reconciliations', 'arLedger',
  'cashReceipts', 'aggregates', 'suppliers', 'customers', 'carriers', 'invoices',
];

function serializeValue(v) {
  if (v instanceof Timestamp) {
    return { __type: 'Timestamp', seconds: v.seconds, nanoseconds: v.nanoseconds };
  }
  if (Array.isArray(v)) return v.map(serializeValue);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[k] = serializeValue(val);
    return out;
  }
  return v;
}

async function dumpCollection(colRef) {
  const snap = await colRef.get();
  const docs = {};
  for (const d of snap.docs) {
    docs[d.id] = serializeValue(d.data());
  }
  return docs;
}

async function main() {
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.join(ROOT, '.backups', ts);
  fs.mkdirSync(outDir, { recursive: true });

  const app = initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
  });
  const db = getFirestore(app);

  const backup = {
    projectId: PROJECT_ID,
    exportedAt: new Date().toISOString(),
    topLevel: {},
    organizations: {},
  };

  for (const col of ['userIndex', 'subAccountSecrets']) {
    backup.topLevel[col] = await dumpCollection(db.collection(col));
  }

  const orgSnap = await db.collection('organizations').get();
  let totalDocs = Object.values(backup.topLevel).reduce((s, m) => s + Object.keys(m).length, 0);

  for (const orgDoc of orgSnap.docs) {
    const orgId = orgDoc.id;
    const subcollections = {};
    for (const sub of SUBCOLLECTIONS) {
      const docs = await dumpCollection(orgDoc.ref.collection(sub));
      const count = Object.keys(docs).length;
      if (count > 0) {
        subcollections[sub] = docs;
        totalDocs += count;
      }
    }
    backup.organizations[orgId] = {
      data: serializeValue(orgDoc.data()),
      subcollections,
    };
    totalDocs += 1;
  }

  const jsonPayload = JSON.stringify(backup, null, 2);
  const sha256 = crypto.createHash('sha256').update(jsonPayload).digest('hex');

  const backupFile = path.join(outDir, 'backup.json');
  const manifestFile = path.join(outDir, 'manifest.json');
  fs.writeFileSync(backupFile, jsonPayload, 'utf8');
  fs.writeFileSync(
    manifestFile,
    JSON.stringify(
      {
        projectId: PROJECT_ID,
        exportedAt: backup.exportedAt,
        orgCount: orgSnap.size,
        totalDocs,
        sha256,
        backupFile,
      },
      null,
      2,
    ),
    'utf8',
  );

  console.log(
    JSON.stringify({
      status: 'OK',
      projectId: PROJECT_ID,
      orgCount: orgSnap.size,
      totalDocs,
      sha256,
      outDir,
    }),
  );
}

main().catch((err) => {
  console.error('LOCAL_BACKUP_ERROR:', err?.code || err?.message || err);
  process.exit(1);
});
