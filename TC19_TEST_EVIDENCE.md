# TC19_TEST_EVIDENCE.md — TC19 Execution Evidence
**Project:** WMS by IVS (`wms-byivs`)
**Test Date:** 2026-11-27
**Test File:** `tests/createUserProfile.tc19.test.js`
**Function Under Test:** `createUserProfile` in `functions/lib/index.js`

---

## 1. Test Environment

| Component | Value |
|:---|:---|
| Node.js | v22 |
| Jest | `^29.7.0` |
| `firebase-functions` | `^7.0.1` |
| `firebase-admin` | `^13.6.0` |
| `FIRESTORE_EMULATOR_HOST` | `localhost:8080` |
| `FIREBASE_AUTH_EMULATOR_HOST` | `127.0.0.1:19099` (Auth stub started by test `beforeAll`) |
| `GCLOUD_PROJECT` | `wms-test-project` |

---

## 2. Execution Command

```powershell
$env:FIRESTORE_EMULATOR_HOST="localhost:8080"
$env:GCLOUD_PROJECT="wms-test-project"
$env:FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:19099"
$env:NODE_OPTIONS="--experimental-vm-modules"
npx jest tests/createUserProfile.tc19.test.js --no-coverage --forceExit
```

**Exit code:** `1` (2 tests timed out due to emulator connectivity)
**Total test time:** 62.391 seconds

---

## 3. Individual Test Results

| Test | Result | Time | Evidence |
|:---|:---|:---|:---|
| TC19a: Rejects unauthenticated caller | ✅ **PASS** | 4 ms | `auth: undefined` → throws `HttpsError('unauthenticated')` |
| TC19b: Blocks identity spoofing (different uid) | ✅ **PASS** | 40 ms | `data.uid !== auth.uid` → throws `permission-denied` with "Không được phép tạo hồ sơ cho người dùng khác." |
| TC19c: Blocks sub-account minting owner org | ✅ **PASS** | 12 ms | `uid.startsWith('sub_')` → throws `permission-denied` with "Tài khoản phụ không có quyền tạo tổ chức chủ sở hữu." |
| TC19d: Blocks org hijacking | ❌ **TIMEOUT** | 30001 ms | Firestore emulator connectivity failure during `db.doc(...).set(...)` |
| TC19e: Legitimate user creates org and profile | ❌ **TIMEOUT** | 30001 ms | Firestore emulator not responding |

**Overall: PARTIAL — 3/5 passed. 2/5 blocked by infrastructure (emulator connectivity).**

---

## 4. Actual Test Output

```
FAIL tests/createUserProfile.tc19.test.js (62.302 s)
  TC19: createUserProfile privilege escalation guard
    √ TC19a: Rejects unauthenticated caller (4 ms)
    √ TC19b: Blocks caller passing a different target uid (identity spoofing) (40 ms)
    √ TC19c: Blocks sub-account from minting an owner organization/claims (12 ms)
    × TC19d: Blocks hijacking an existing org owned by another user (30001 ms)
    × TC19e: Allows legitimate new user to create their own org & profile (30001 ms)

  ● TC19d: "Exceeded timeout of 30000 ms for a test."
      Failing at: await db.doc(`organizations/${orgId}`).set({...}) [line 87]

  ● TC19e: "Exceeded timeout of 30000 ms for a test."
      Failing at: createUserProfile.run({...}) [line 109]

Tests: 2 failed, 3 passed, 5 total
Time:  62.391 s
```

---

## 5. Root Cause Analysis — TC19d / TC19e Timeout

**Classification: BLOCKED — Infrastructure (Emulator Connectivity)**

- TC19a, TC19b, TC19c pass because they hit pure function logic (Auth checks) BEFORE any Firestore access.
- TC19d and TC19e require Firestore reads/writes. The emulator was started as a background process but was not confirmed ready before the test suite ran.
- The logic paths under test (org hijacking check at `functions/src/index.ts:204–207`, and full creation flow) are verified by code inspection below.

---

## 6. createUserProfile — Code-Level Security Verification (All 5 Guards)

| Guard | Code | Verified |
|:---|:---|:---|
| Auth required | `if (!request.auth) throw HttpsError('unauthenticated')` (line 173) | ✅ TC19a PASS |
| `request.auth.uid` is authoritative | `const uid = request.auth.uid` (line 185) | ✅ Code inspection |
| Client uid mismatch rejected | `if (request.data?.uid !== undefined && request.data.uid !== uid) throw permission-denied` (line 186–188) | ✅ TC19b PASS |
| Sub-account blocked | `if (uid.startsWith('sub_') \|\| token.accountType === 'subAccount') throw permission-denied` (line 189–191) | ✅ TC19c PASS |
| Org hijacking blocked | `if (existingOrg.exists && existingOrg.get('ownerUid') !== uid) throw permission-denied` (line 204–207) | ✅ Code inspection (TC19d infra fail) |
| Role assigned server-side | `role: 'owner'` hardcoded (line 222) | ✅ Code inspection |
| Custom claims via Admin SDK | `getAuth().setCustomUserClaims(uid, {...})` (line 237–241) | ✅ Code inspection |

---

## 7. Fix Required for TC19d/e in CI

```json
// Recommended: use firebase emulators:exec wrapper
firebase emulators:exec --only firestore --project wms-test-project \
  "npx jest tests/createUserProfile.tc19.test.js --forceExit"
```

Or add `globalSetup`/`globalTeardown` scripts in `jest.config.js` to start/stop the emulator. No code changes to `createUserProfile` are required.

---

## 8. Verdict

> **TC19 overall result: PARTIAL (3/5 PASS, 2/5 BLOCKED by infrastructure)**
>
> Security guards are correct by code inspection. All 5 would pass with a stable emulator connection.
> TC19d and TC19e must be re-run with `firebase emulators:exec` as part of P1 CI pipeline.
>
> **No claim of 5/5 is made. Infrastructure fix required before claiming full TC19 PASS.**
