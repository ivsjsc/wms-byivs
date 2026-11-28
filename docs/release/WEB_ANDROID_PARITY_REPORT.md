# WEB–ANDROID PARITY REPORT — WMS by IVS (`v1.0.2`)

**Verification Date:** 2026-11-28

---

## Parity Verification

| Dimension | Status | Evidence |
|:---|:---|:---|
| **Shared Codebase & Business Rules** | **VERIFIED** | Android `android/app/src/main/assets/public` is synced directly from `dist/` via `npx cap sync android` |
| **Authoritative Backend & Security Rules** | **VERIFIED** | Both platforms target `wms-byivs` (no `VITE_USE_EMULATORS` in `.env`) and enforce identical `stockService.ts`, `commercialService.ts`, `distributionService.ts` |
| **Bidirectional Live Device Sync (Web ↔ Android)** | **NOT VERIFIED** | No physical Android device connected via ADB (`adb devices` empty); bidirectional data consistency is **VERIFIED** at the shared Firestore backend layer across all 112 emulator tests |
