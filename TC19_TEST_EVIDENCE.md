# TC19_TEST_EVIDENCE.md — TC19 Execution Evidence
**Project:** WMS by IVS (`wms-byivs`)
**Test Date:** 2026-11-27
**Test File:** `tests/createUserProfile.tc19.test.js`
**Function Under Test:** `createUserProfile` in `functions/src/index.ts` (compiled to `functions/lib/index.js`)

---

## 1. Execution Command

```powershell
npm --prefix functions run build && npx firebase emulators:exec --only firestore --project wms-test-project "npx cross-env NODE_OPTIONS=--experimental-vm-modules jest tests/createUserProfile.tc19.test.js --no-coverage --forceExit"
```

**Exit code:** `0`
**Result:** **6/6 PASS** (8.844 s)

---

## 2. Individual Test Results

| Test | Result | Time | Evidence |
|:---|:---|:---|:---|
| TC19a: Rejects unauthenticated caller | ✅ **PASS** | 3 ms | `auth: undefined` → `HttpsError('unauthenticated')` |
| TC19b: Blocks identity spoofing (different uid) | ✅ **PASS** | 46 ms | `data.uid !== auth.uid` → `permission-denied` |
| TC19c: Blocks sub-account minting owner org | ✅ **PASS** | 17 ms | `uid.startsWith('sub_')` / `accountType: 'subAccount'` → `permission-denied` |
| TC19d: Blocks hijacking an existing org owned by another user | ✅ **PASS** | 2770 ms | Existing `organizations/{orgId}` with different `ownerUid` → `permission-denied` |
| TC19e: Allows legitimate new user to create their own org & profile | ✅ **PASS** | 97 ms | Creates `organizations/org-{uid10}`, `users/{uid}`, `userIndex/{uid}` with `ownerUid === callerUid` |
| TC19f: Blocks regular user calling `createUserProfile` with `role=OWNER` (privilege escalation) | ✅ **PASS** | 9 ms | (1) Fresh regular user passing `data.role = 'OWNER'` → `permission-denied`; (2) Existing `SALES_STAFF` member calling `createUserProfile` → `permission-denied` |

---

## 3. Verdict
> **TC19 overall result: 6/6 PASS (exit 0) on Firestore Emulator.**
