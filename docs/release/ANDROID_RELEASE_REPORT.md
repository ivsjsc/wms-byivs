# ANDROID RELEASE REPORT — WMS by IVS

**Date:** 2026-11-28  
**Status:** RELEASE CANDIDATE READY (Signed APK + Signed AAB Verified)

---

## 1. Version & Identity

| Field | Value |
|:---|:---|
| **App Name** | `WMS by IVS` |
| **Application ID** | `vn.ivsjsc.wms` |
| **Previous Version** | `versionCode 2` (`1.0.1`) |
| **New Release Version** | `versionCode 3` (`1.0.2`) |
| **minSdk / targetSdk / compileSdk** | `24` / `36` / `36` |
| **AGP / Google Services / JDK** | `8.13.0` / `4.4.4` / OpenJDK `21.0.10` |

---

## 2. Release Artifacts & Checksums

| Artifact | Path | Size (Bytes) | SHA-256 |
|:---|:---|---:|:---|
| **Signed Release APK** | `android/app/build/outputs/apk/release/app-release.apk` | `7,059,735` | `C0740AEF0472542A1D1BEE1CF008AED6F50111EEC10A2BD73CDAB37A822E4C3A` |
| **Signed Release AAB** | `android/app/build/outputs/bundle/release/app-release.aab` | `6,812,793` | `C6D39FCDFC79A15180CB1BE1F075930A7794B466FFBB2C0C4930C4226D40108E` |

---

## 3. Signing & Production Config Verification

- **Signing Verification:** `jarsigner -verify -certs` returned `jar verified.` on the release artifacts using existing `android/wms-byivs-release.keystore` (`keystore.properties`).
- **Production Config:** Built from `.env` targeting `wms-byivs` (`VITE_USE_EMULATORS` not set).
- **Upgrade Compatibility:** `applicationId` (`vn.ivsjsc.wms`), signing key, and monotonically incremented `versionCode` (`2 -> 3`) preserve upgrade compatibility.
