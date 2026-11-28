import { assertEmulatorIsolation } from './assert-emulator-isolation.mjs';

const { firestoreHost, authHost, projectId } = assertEmulatorIsolation();

async function resetEmulators() {
  const fsRes = await fetch(
    `http://${firestoreHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  if (!fsRes.ok) {
    throw new Error(`Failed to clear Firestore emulator: ${fsRes.status} ${await fsRes.text()}`);
  }

  if (authHost) {
    const authRes = await fetch(
      `http://${authHost}/emulator/v1/projects/${projectId}/accounts`,
      { method: 'DELETE' },
    );
    if (!authRes.ok) {
      throw new Error(`Failed to clear Auth emulator: ${authRes.status} ${await authRes.text()}`);
    }
  }
  console.log(`Reset complete for emulator project "${projectId}"`);
}

resetEmulators().catch((err) => {
  console.error(err);
  process.exit(1);
});
