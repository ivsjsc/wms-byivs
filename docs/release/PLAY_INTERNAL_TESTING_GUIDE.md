# GOOGLE PLAY INTERNAL TESTING GUIDE — WMS by IVS (`v1.0.2`, `versionCode 3`)

**Target Track:** Internal Testing ONLY (Do **NOT** promote to Production track)  
**Play Console CLI Access:** **BLOCKED** (No `fastlane` or Play Console service-account credentials in workspace — manual upload required)

---

## 1. Release Metadata

- **Package ID:** `vn.ivsjsc.wms`
- **Release Title:** `WMS by IVS 1.0.2 (Internal Testing — Build 3)`
- **Artifact to Upload:** `android/app/build/outputs/bundle/release/app-release.aab`
  - **SHA-256:** `C6D39FCDFC79A15180CB1BE1F075930A7794B466FFBB2C0C4930C4226D40108E`
- **Release Notes:** Use `docs/release/RELEASE_NOTES_VI.md` (Vietnamese) and `docs/release/RELEASE_NOTES_EN.md` (English).

---

## 2. Manual Upload Steps (Owner / Release Manager)

1. Open Google Play Console → select **WMS by IVS** (`vn.ivsjsc.wms`).
2. Navigate to **Testing → Internal testing → Create new release**.
3. Upload `android/app/build/outputs/bundle/release/app-release.aab` and verify `versionCode` displays as `3` (`1.0.2`).
4. Paste release notes from `RELEASE_NOTES_VI.md` and `RELEASE_NOTES_EN.md`.
5. Save and **Roll out to Internal testing** (authorized internal testers only).

---

## 3. Internal Testing Checklist & Known Limitations

- **Tester Instructions:** Install via Internal Testing opt-in link (or `adb install -r app-release.apk`), sign in with assigned QA/internal account, and execute `PHYSICAL_DEVICE_ACCEPTANCE_PLAN.md` + `WEB_ANDROID_ACCEPTANCE_PLAN.md`.
- **Known Limitations:**
  - `DRAFT_firestore.rules` (`BUG-001` fix) is verified on `wms-qa-emulator` but **NOT YET DEPLOYED** to Production `wms-byivs`. Testing against Production `wms-byivs` for first-time `WAREHOUSE_STAFF`/`STORE_MANAGER` SKU balance creation will remain blocked until Owner approves Rules promotion.
  - Cloud Functions (`createUserProfile`, `createSubAccount`) are excluded on Spark Production plan.

---

## 4. Rollback & Version Update Instructions

- **Halt Internal Release:** Pause/deactivate the release in Play Console Internal Testing track.
- **On-Device Downgrade:** Android does not allow downgrading `versionCode 3` → `2` without uninstalling; any fix must increment to `versionCode 4` (`1.0.3`).
