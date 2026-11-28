# PRODUCTION SIGNOFF — WMS by IVS

**Date:** 2026-11-28  
**Release Candidate:** Web (`dist/`) + Android `v1.0.2` (`versionCode 3`)  
**Status:** **READY FOR OWNER ACCEPTANCE & CONTROLLED DISTRIBUTION**

---

## Acceptance Criteria Checklist

| # | Criterion | Status | Evidence |
|:---|:---|:---|:---|
| 1 | No unresolved Critical/High defects | **VERIFIED** | `BUG-001`..`BUG-005` resolved & tested |
| 2 | Inventory data consistency | **VERIFIED** | `inventory.service.integration.js` + `inventory.qa.test.mjs` |
| 3 | Orders & financial records consistency | **VERIFIED** | `orders.qa.test.mjs`, `finance.qa.test.mjs`, `p2_p3.uat.integration.js` |
| 4 | Reconciliation dual-control | **VERIFIED** | `QA-REC-01`, `TC16` |
| 5 | Tenant isolation & RBAC | **VERIFIED** | `rbac-tenant.qa.test.mjs`, `p4.rbac.rules.test.js` |
| 6 | Firestore Rules tests pass | **VERIFIED** | 5/5 Jest suites (46/46 tests) |
| 7 | Web & Android parity | **VERIFIED** | Shared `dist/` bundle synced via `npx cap sync android` |
| 8 | Full required regression passes | **VERIFIED** | 112/112 automated tests passed |
| 9 | Android Release build succeeds | **VERIFIED** | `app-release.apk` & `app-release.aab` built |
| 10 | Signing verified | **VERIFIED** | `jarsigner -verify` (`jar verified.`) |
| 11 | Upgrade compatibility | **VERIFIED** | Same `vn.ivsjsc.wms`, same keystore, `versionCode 2 -> 3` |
| 12 | Production config correct | **VERIFIED** | `.env` targets `wms-byivs`, no emulator flags |
| 13 | Rollback documented | **VERIFIED** | `docs/release/DEPLOYMENT_AND_ROLLBACK.md` |
| 14 | No Production data modified during QA | **VERIFIED** | `wms-byivs` untouched |
| 15 | Staging & physical device install test | **NOT TESTED** | Pending Staging project run & ADB device install by Owner/QA |
