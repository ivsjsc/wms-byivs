import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, type User } from './firebase';
import { ensureOwnerOrganization, type OrgMembership } from './auth';

const SUB_ACCOUNT_EMAIL_SUFFIX = '@sub.wms-byivs.app';

/**
 * Resolve memberships for the signed-in Firebase user and repair the first-login
 * owner bootstrap deadlock when needed.
 *
 * Firestore rules intentionally require organization membership for reads. On a
 * brand-new owner account, however, the deterministic owner organization does not
 * exist yet, so the first getDoc() inside ensureOwnerOrganization() can be denied
 * before the client gets a chance to create that organization. In that case we
 * create only the minimal, rule-valid owner-org shell first, then retry the normal
 * organization bootstrap so the existing auth flow remains the source of truth.
 */
export async function ensureSessionMemberships(
  u: User,
  customOrgName?: string,
): Promise<OrgMembership[]> {
  const memberships = await ensureOwnerOrganization(u);

  // Existing owners/members and all successfully resolved sessions are done.
  if (memberships.length > 0 || !u.email) return memberships;

  // Internal sub-accounts must never self-create an owner organization. Their
  // organization comes from the synthetic login identity/custom claims instead.
  if (u.email.endsWith(SUB_ACCOUNT_EMAIL_SUFFIX)) return memberships;

  const orgId = `org-${u.uid.slice(0, 10)}`;
  const orgName = customOrgName?.trim() || (u.displayName ? `${u.displayName} – Kho` : 'Kho của tôi');
  const orgRef = doc(db, 'organizations', orgId);

  // This write is intentionally minimal and idempotent:
  // - create path: rules allow the signed-in user to create an org they own;
  // - existing path: merge keeps custom organization settings/names untouched.
  await setDoc(
    orgRef,
    {
      orgId,
      ownerUid: u.uid,
    },
    { merge: true }
  );

  // Once the owner shell exists, the ownerUid rule makes the org readable. Fill
  // only missing defaults so an existing organization's custom values are kept.
  const orgSnap = await getDoc(orgRef);
  if (orgSnap.exists()) {
    const data = orgSnap.data();
    const patch: Record<string, unknown> = {};

    if (!data.name) patch.name = orgName;
    if (!data.createdAt) patch.createdAt = serverTimestamp();
    if (!data.featureFlags) {
      patch.featureFlags = { lot: true, serial: true, hsCode: false };
    }

    if (Object.keys(patch).length > 0) {
      await setDoc(orgRef, patch, { merge: true });
    }
  }

  // Retry the canonical flow. It creates/repairs the owner membership document,
  // userIndex entry and active-organization persistence.
  return await ensureOwnerOrganization(u);
}
