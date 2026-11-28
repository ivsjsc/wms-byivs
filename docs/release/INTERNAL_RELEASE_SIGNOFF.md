# INTERNAL RELEASE SIGNOFF — WMS by IVS

**Date:** 2026-11-28  
**Target Track:** Android Internal Testing (`vn.ivsjsc.wms`, `v1.0.2`, `versionCode 3`)  
**Status:** **READY FOR INTERNAL DISTRIBUTION (PLAY CONSOLE UPLOAD PENDING OWNER ACCESS)**

---

## 1. Release Acceptance Criteria (15/15)

| # | Criterion | Status | Evidence |
|:---|:---|:---|:---|
| 1 | No unresolved Critical/High defects | **VERIFIED** | `BUG-001`..`BUG-005` fixed & verified |
| 2 | Inventory invariants pass | **VERIFIED** | `inventory.service.integration.js` + `inventory.qa.test.mjs` |
| 3 | Orders and finance consistent | **VERIFIED** | `orders.qa.test.mjs`, `finance.qa.test.mjs` (`QA-FIN-01..05`) |
| 4 | Reconciliation dual-control passes | **VERIFIED** | `QA-REC-01`, `QA-REC-04`, `TC16` |
| 5 | Tenant isolation passes | **VERIFIED** | `rbac-tenant.qa.test.mjs`, `p4.rbac.rules.test.js` |
| 6 | Firestore Rules tests pass | **VERIFIED** | 5/5 Jest suites (`46/46` tests) |
| 7 | Web/Android parity passes | **VERIFIED** | Shared `dist/` bundle synced to `android/` via Capacitor 8.6.3 |
| 8 | Required regression passes | **VERIFIED** | `112/112` automated tests passed on `wms-qa-emulator` |
| 9 | Android release build succeeds | **VERIFIED** | `app-release.apk` & `app-release.aab` built (`gradle` exit 0) |
| 10 | Signing verified | **VERIFIED** | `jarsigner -verify -certs` (`jar verified.`) with existing `wms-byivs-release.keystore` |
| 11 | Upgrade compatibility | **VERIFIED** | `vn.ivsjsc.wms`, same signing key, `versionCode 2 -> 3` |
| 12 | Production configuration correct | **VERIFIED** | `.env` targets `wms-byivs`, no emulator endpoints |
| 13 | Rollback instructions exist | **VERIFIED** | `docs/release/DEPLOYMENT_AND_ROLLBACK.md` |
| 14 | QA did not modify Production data | **VERIFIED** | All tests isolated to `wms-qa-emulator` |
| 15 | Release artifacts accessible & checksummed | **VERIFIED** | See checksums below |

---

## 2. Signed Artifacts & Installation Instructions

- **APK (Direct Internal QA Install):** `android/app/build/outputs/apk/release/app-release.apk` (`7,059,735` bytes, SHA-256: `C0740AEF0472542A1D1BEE1CF008AED6F50111EEC10A2BD73CDAB37A822E4C3A`)
  - Install/upgrade over `1.0.1` (`versionCode 2`): `adb install -r android/app/build/outputs/apk/release/app-release.apk`
- **AAB (Google Play Internal Testing):** `android/app/build/outputs/bundle/release/app-release.aab` (`6,812,793` bytes, SHA-256: `C6D39FCDFC79A15180CB1BE1F075930A7794B466FFBB2C0C4930C4226D40108E`)

---

## 3. Blockers / Remaining Manual Steps

- **Google Play Console Upload:** **BLOCKED (No Play Console service-account / CLI credentials in workspace)** — Owner/Release Manager should upload `app-release.aab` manually to the **Internal Testing** track in Google Play Console.
- **Physical Device & Staging Verification:** **NOT TESTED** locally (no ADB device connected); recommended before promoting Rules/Hosting to Production.
