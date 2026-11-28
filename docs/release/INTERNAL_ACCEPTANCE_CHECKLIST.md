# INTERNAL ACCEPTANCE CHECKLIST — WMS by IVS (`v1.0.2`, `versionCode 3`)

**Date:** 2026-11-28  
**Final Recommendation:** **READY WITH ACCEPTED LIMITATIONS**

---

| # | Gate | Status | Evidence / Notes |
|:---|:---|:---|:---|
| 1 | Source & Git integrity | **VERIFIED** | Clean scope; `firestore.rules` untouched |
| 2 | `functions/lib/index.js` matches `src/index.ts` | **VERIFIED** | `npm --prefix functions run build` exit 0 |
| 3 | Independent automated regression | **VERIFIED** | `112/112` passed (`42/42` QA + `24/24` Int/UAT + `46/46` Jest) on `wms-qa-emulator` |
| 4 | Production untouched during QA | **VERIFIED** | `wms-byivs` untouched |
| 5 | `applicationId` & signing continuity | **VERIFIED** | `vn.ivsjsc.wms`, cert SHA-256 `bdcd1603...` |
| 6 | Version increment (`2 -> 3`, `1.0.1 -> 1.0.2`) | **VERIFIED** | `aapt2 dump badging` |
| 7 | APK & AAB signatures & SHA-256 | **VERIFIED** | `apksigner` v2 + `jarsigner` |
| 8 | Physical Android device install/upgrade | **NOT VERIFIED** | `adb devices` empty (no device attached) |
| 9 | Live Web ↔ Android device E2E | **NOT VERIFIED** | Pending physical device QA |
| 10 | Google Play Internal Testing upload | **BLOCKED** | No Play Console credentials in workspace; manual `.aab` upload required |
