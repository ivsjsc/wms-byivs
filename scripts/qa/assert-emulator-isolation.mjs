/**
 * Hard Production-Isolation Guard for all QA scripts & test runners.
 * Fails immediately if any emulator host is missing or if projectId targets Production (wms-byivs).
 */
export function assertEmulatorIsolation() {
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const projectId = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;

  if (!firestoreHost || !/^(127\.0\.0\.1|localhost):\d+$/.test(firestoreHost)) {
    throw new Error(`ISOLATION_ERROR: FIRESTORE_EMULATOR_HOST must point to localhost/127.0.0.1, got "${firestoreHost}"`);
  }
  if (authHost && !/^(127\.0\.0\.1|localhost):\d+$/.test(authHost)) {
    throw new Error(`ISOLATION_ERROR: FIREBASE_AUTH_EMULATOR_HOST must point to localhost/127.0.0.1, got "${authHost}"`);
  }
  if (!projectId || projectId === 'wms-byivs') {
    throw new Error(`ISOLATION_ERROR: Refusing to run against production or unset projectId ("${projectId}")`);
  }
  return { firestoreHost, authHost, projectId };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  const info = assertEmulatorIsolation();
  console.log('Emulator isolation verified:', JSON.stringify(info));
}
