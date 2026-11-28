# DEPLOYMENT AND ROLLBACK PLAN — WMS by IVS

**Date:** 2026-11-28  
**Governance:** No Production deployment executed without explicit Owner approval.

---

## 1. Production Deployment Sequence (Pending Owner Approval)

1. **Promote Firestore Rules:**
   - Copy `DRAFT_firestore.rules` → `firestore.rules` (after Owner review).
   - Deploy rules: `npm run deploy:rules` (`firebase deploy --only firestore:rules`).
2. **Deploy Web Hosting:**
   - `npm run build && npm run deploy:hosting`.
3. **Cloud Functions (Blaze Plan Only):**
   - Currently excluded on Spark; if Blaze is enabled, run `npm run deploy:functions`.
4. **Android Distribution:**
   - Distribute `android/app/build/outputs/apk/release/app-release.apk` for internal QA install/upgrade verification (`1.0.1` → `1.0.2`).
   - Upload `android/app/build/outputs/bundle/release/app-release.aab` to Google Play Internal Testing track.

---

## 2. Rollback Procedure

- **Firestore Rules:** Restore `rollback/baseline-firestore.rules` (or `git checkout HEAD -- firestore.rules`) and run `npm run deploy:rules`.
- **Web Hosting:** Use Firebase Hosting console/CLI rollback to previous release version.
- **Android:** Halt staged rollout in Play Console; `versionCode` cannot be downgraded on-device, so issue a hotfix `versionCode 4` if a regression is discovered after release.
