# RELEASE FREEZE RECORD — WMS by IVS (`v1.0.2`, `versionCode 3`)

**Freeze Timestamp:** 2026-11-28T17:27:38+07:00  
**Status:** **FROZEN FOR INTERNAL TESTING** (Do not rebuild or modify artifacts unless a reproducible defect is found)

---

## 1. Source & Git State

- **Base Commit (`HEAD`):** `ce3f81eee59e05cadb3f367c219ced0b7cfdf999` (`ce3f81e`)
- **Working Tree State:** Dirty with the approved v1.0.2 release delta (pending commit/tag by Owner):
  - Modified: `DRAFT_firestore.rules`, `android/app/build.gradle`, `functions/src/index.ts`, `functions/lib/index.js`, `src/lib/commercialService.ts`, `src/lib/distributionService.ts`, `src/pages/Reconciliation.tsx`, `tests/firestore.rules.test.js`, `tests/p2_p3.uat.integration.js`
  - Untracked: `docs/qa/`, `docs/release/`, `firebase.emulator.json`, `scripts/qa/`, `tests/backend/`
- **Production Rules (`firestore.rules`):** **UNMODIFIED** (`git diff --stat firestore.rules` empty).

---

## 2. Frozen Release Artifacts

| Artifact | Path | Size (Bytes) | SHA-256 |
|:---|:---|---:|:---|
| **Signed APK** | `android/app/build/outputs/apk/release/app-release.apk` | `7,059,735` | `C0740AEF0472542A1D1BEE1CF008AED6F50111EEC10A2BD73CDAB37A822E4C3A` |
| **Signed AAB** | `android/app/build/outputs/bundle/release/app-release.aab` | `6,812,793` | `C6D39FCDFC79A15180CB1BE1F075930A7794B466FFBB2C0C4930C4226D40108E` |

---

## 3. Signing Identity & Keystore Backup Status

- **Application ID:** `vn.ivsjsc.wms`
- **Version:** `1.0.2` (`versionCode 3`)
- **Certificate Subject:** `CN=WMS by IVS, OU=Engineering, O=IVS JSC, L=Ho Chi Minh, ST=Ho Chi Minh, C=VN`
- **Certificate SHA-256 Fingerprint:** `bdcd1603f2f4e07967764d77360d43156f7c1b9d8b190ff7a85429b25c189d34`
- **Signature Verification:** `apksigner verify` (v2: `true`) & `jarsigner -verify` (`jar verified.`).
- **Keystore Backup Status:** `android/wms-byivs-release.keystore` and `android/keystore.properties` are present locally and gitignored (`.backups/2026-11-27T03-56-51-084Z` exists in workspace). **Action Required:** Owner must confirm an off-machine encrypted backup of the keystore and credentials is stored safely before Play Console upload.
