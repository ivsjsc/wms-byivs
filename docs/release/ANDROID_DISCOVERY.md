# ANDROID DISCOVERY REPORT — WMS by IVS

**Date:** 2026-11-28  
**Repository Location:** `d:\IVS\Apps\wms-byivs\android\` (integrated Capacitor 8 Android project)  
**Status:** VERIFIED

---

## 1. Application Identity & Configuration

| Property | Value | Source |
|:---|:---|:---|
| **Architecture Type** | Capacitor 8.6.3 Hybrid (WebView + Native Plugins) | `package.json`, `capacitor.config.ts` |
| **Application ID** | `vn.ivsjsc.wms` | `android/app/build.gradle` L13 |
| **App Name** | `WMS by IVS` | `android/app/src/main/res/values/strings.xml` L3 |
| **Current `versionCode`** | `2` | `android/app/build.gradle` L16 |
| **Current `versionName`** | `"1.0.1"` | `android/app/build.gradle` L17 |
| **Min / Target / Compile SDK** | `24` / `36` / `36` | `android/variables.gradle` |
| **Gradle / AGP** | AGP `8.13.0`, Google Services `4.4.4`, JDK `21.0.10` | `android/build.gradle`, `java -version` |
| **WebView Scheme** | `https` (`https://localhost`) | `capacitor.config.ts` L17 |
| **Mixed Content** | `false` (`allowMixedContent: false`) | `capacitor.config.ts` L21 |

---

## 2. Native Plugins & Capabilities

- `@capacitor/core` & `@capacitor/android` (`^8.6.3`)
- `@capacitor-firebase/authentication` (`^8.6.0`, `skipNativeAuth: true`, `providers: ['google.com']`)
- `@capacitor/network` (`^8.0.1`) — used by `src/lib/networkGuard.ts` for offline detection before `runTransaction`
- `@capacitor/filesystem` (`^8.1.5`) & `@capacitor/share` (`^8.0.3`) — used by `src/lib/fileExport.ts` for CSV/HTML sharing
- `@capacitor/status-bar` (`^8.0.4`) — used by `src/lib/nativeShell.ts` (`#0f172a`, non-overlay)
- Permissions in `AndroidManifest.xml`: `INTERNET`, `ACCESS_NETWORK_STATE`, `CAMERA` (`required="false"`).

---

## 3. Signing & Existing Artifacts

- **Release Keystore:** `android/wms-byivs-release.keystore` + `android/keystore.properties` **PRESENT** (gitignored; secrets not exposed).
- **Google Services:** `android/app/google-services.json` **PRESENT**.
- **Existing Build Outputs:**
  - `android/app/build/outputs/apk/debug/app-debug.apk`
  - `android/app/build/outputs/bundle/release/app-release.aab`
- **Next Release Version:** Must increment `versionCode` to `3` (e.g., `versionName "1.0.2"`) and produce both signed `app-release.apk` and `app-release.aab`.

---

## 4. Key Observations

1. **Shared Codebase Advantage:** Because Android wraps `dist/` via Capacitor, all backend services (`stockService.ts`, `commercialService.ts`, `distributionService.ts`), RBAC, and UI fixes automatically apply to both Web and Android after `npm run android:sync`.
2. **No Separate Android Repo:** Checked `D:\IVS\Apps\ANDROID\` (contains unrelated apps: `acfmart-android`, `aivy-architect`, `centercare`, `ELearners`). `d:\IVS\Apps\wms-byivs\android\` is the sole authoritative Android project.
3. **Production Config Check:** `.env` targets `wms-byivs` (no `VITE_USE_EMULATORS=true` in `.env`). Service Worker registration is disabled on native (`if (isNativePlatform()) return;` in `src/App.tsx`).
