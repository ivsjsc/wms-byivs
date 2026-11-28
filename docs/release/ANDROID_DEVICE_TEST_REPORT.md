# ANDROID DEVICE TEST REPORT — WMS by IVS (`v1.0.2`, `versionCode 3`)

**Verification Date:** 2026-11-28  
**Device Discovery Command:** `adb.exe devices` → `List of devices attached` (0 devices)

---

## Status Summary

| Test Area | Status | Notes |
|:---|:---|:---|
| APK Installation & Upgrade (`1.0.1` → `1.0.2`) | **NOT VERIFIED** | No physical Android device or emulator attached via ADB |
| Authentication & Session Persistence | **NOT VERIFIED** | Requires live device/WebView run |
| Navigation & Role-Based UI | **NOT VERIFIED** | Requires live device run |
| Inventory, Orders, Payments, Reconciliation UI | **NOT VERIFIED** | Backend logic verified on `wms-qa-emulator`; device UI not tested |
| Offline / Reconnect & Duplicate Submission UI | **NOT VERIFIED** | `networkGuard.ts` verified by inspection; device test pending |

## Recommended Device Smoke Checklist (For Internal QA)

1. Install over `1.0.1`: `adb install -r android/app/build/outputs/apk/release/app-release.apk`
2. Verify app name `WMS by IVS`, icon, login, and role-scoped navigation.
3. Toggle Airplane Mode on `/doi-soat-tuan` and `/don-hang-kenh` to confirm `OFFLINE_LEDGER_MESSAGE` blocks writes cleanly.
