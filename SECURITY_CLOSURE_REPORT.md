# SECURITY_CLOSURE_REPORT.md — P0.5 Security Closure
**Project:** WMS by IVS (`wms-byivs`)
**Report Date:** 2026-11-27
**Phase:** P0.5 Security Closure — Read-Only Inspection. No production modification.

---

## 1. .gitignore Coverage Assessment — VERIFIED

### Files That SHOULD Be Ignored:

| Pattern in .gitignore | Covers | Status |
|:---|:---|:---|
| `firebase-service-account.json` | Firebase Admin service account keys | ✅ Present |
| `firebase-users.json` | Firebase Auth user exports | ✅ Present |
| `*service-account*.json` | Wildcard service account files | ✅ Present |
| `.env` | Environment variable files | ✅ Present |
| `.env.*` | All .env variants | ✅ Present |
| `.env.local`, `.env.test` | Local and test env files | ✅ Present |

### CRITICAL FINDING — .gitignore Was Added AFTER Files Were Already Committed

Adding a file to `.gitignore` does NOT remove it from Git history. Files committed before the `.gitignore` rule was added remain permanently in Git history.

**Confirmed:** `firebase-service-account.json` and `firebase-users.json` were committed BEFORE they were added to `.gitignore`. They are present in historical commits and were removed in commit `059522ef` on 2026-11-27 (local only — not yet pushed to `origin`).

---

## 2. Files Tracked in Current HEAD — VERIFIED CLEAN

Command used: `git ls-files | Select-String -Pattern "service-account|firebase-users|\.env|secret|token|credential|\.pem|\.key|debug-users|firebase-applet-config"`

| File | Tracked in HEAD | Classification |
|:---|:---|:---|
| `.env.example` | ✅ YES | TEMPLATE — placeholder values + public Web API key only |
| `debug-users.js` | ✅ YES | SAFE — only Firebase CLI instruction strings, no credentials |
| `firebase-applet-config.json` | ✅ YES | PUBLIC — Firebase Web SDK config (browser-safe identifiers) |
| `firebase-service-account.json` | ❌ NOT in HEAD | Removed in commit `059522ef` |
| `firebase-users.json` | ❌ NOT in HEAD | Removed in commit `059522ef` |
| `.env` (actual) | ❌ NOT tracked | Correctly excluded by .gitignore |

---

## 3. Sensitive File History Summary

| File | Added | Removed | In HEAD | Classification |
|:---|:---|:---|:---|:---|
| `firebase-service-account.json` | `4236efa5` (2026-05-06) | `059522ef` (2026-11-27) | NO | ⚠️ PLACEHOLDER CREDENTIALS |
| `firebase-users.json` | `03b4d21b` (2026-05-01) | `059522ef` (2026-11-27) | NO | ⚠️ LIMITED PII (2 user records) |
| `.env.example` | `73a62860` (2026-04-30) | n/a | YES | SAFE — template |
| `firebase-applet-config.json` | `73a62860` (2026-04-30) | n/a | YES | SAFE — public SDK config |
| `debug-users.js` | `0a6aea14` (2026-05-03) | n/a | YES | SAFE — no credentials |

---

## 4. Exposure Classification

### 4.1 `firebase-service-account.json` — PLACEHOLDER CREDENTIALS, NOT ACTUAL PRIVATE KEY

Safe metadata inspection result:
- `type`: `service_account`
- `project_id`: `wms-byivs`
- `private_key` length: **30 characters** (real RSA key = 1,600+ chars)
- `has BEGIN PRIVATE KEY header`: **false**
- `is_placeholder`: **true**
- `client_email` domain: `wms-byivs.iam.gserviceaccount.com`

**Finding:** The committed `firebase-service-account.json` contained a placeholder private key, NOT an actual RSA private key. However, the file exposed real service account identity metadata (`private_key_id`, `client_email`, `client_id`) which is permanently in the remote GitHub repository history (all branches contain commit `4236efa5` as ancestor).

**Recommendation:** Owner should verify whether the exposed service account identity corresponds to an active GCP service account with a real key pair ever generated. If so, that key pair should be rotated.

### 4.2 `firebase-users.json` — LIMITED PII, NO PASSWORD HASHES

Safe metadata inspection result:
- `users` count: **2 user records**
- Fields: `localId`, `email`, `emailVerified`, `displayName`, `photoUrl`, `lastSignedInAt`, `createdAt`, `providerUserInfo`
- `passwordHash`: **NOT present**
- `salt`: **NOT present**

**Finding:** 2 real user email addresses and Firebase UIDs are permanently accessible in GitHub history. No authentication secrets were exposed. No password rotation is required, but the email/UID association constitutes PII under applicable privacy laws.

### 4.3 `.env.example` — VERIFIED SAFE

Contains `VITE_FIREBASE_API_KEY` (standard public client identifier — intentionally in browser bundle), not a private admin credential. Firestore Security Rules are the actual access control layer.

### 4.4 `debug-users.js` — VERIFIED SAFE

Only Firebase CLI instruction strings (`console.log`). No credentials, tokens, PII or database contents.

---

## 5. Branch and Tag Exposure Scope

Both sensitive commits (`4236efa5`, `03b4d21b`) are reachable from:
- **All local branches:** `main`, `claude/brave-mestorf-422c95`, `claude/nervous-kare-f69d2e`, `feat/wms-ui-optimize`
- **All remote branches on origin:** `origin/main`, `origin/fix/auth-login-logout-flow`, `origin/fix/auth-session-bootstrap`, and all other `origin/*` branches
- **Tags:** None found in repository

The removal commit (`059522ef`) is local only — it has NOT been pushed to `origin/main`. The sensitive file content remains accessible to anyone with read access to the GitHub repository.

---

## 6. createUserProfile Security Review — A5 — VERIFIED SECURE

| Security Property | Code Location | Assessment |
|:---|:---|:---|
| `request.auth` required | `functions/src/index.ts:173` | ✅ SECURE — throws `unauthenticated` |
| `request.auth.uid` is authoritative | `functions/src/index.ts:185` | ✅ SECURE — `const uid = request.auth.uid` |
| Client-supplied uid mismatch rejected | `functions/src/index.ts:186–188` | ✅ SECURE — throws `permission-denied` |
| Sub-account cannot create org | `functions/src/index.ts:189–191` | ✅ SECURE — checks `sub_` prefix + `accountType` |
| Org hijacking prevented | `functions/src/index.ts:204–207` | ✅ SECURE — checks `ownerUid !== uid` |
| `role: 'owner'` server-assigned | `functions/src/index.ts:222` | ✅ SECURE — hardcoded, not from client |
| Custom claims via Admin SDK | `functions/src/index.ts:237–241` | ✅ SECURE — `getAuth().setCustomUserClaims()` |

**Previous defect from SYSTEM_AUDIT.md (A5 Defect #3):** The prior audit identified that `createUserProfile` accepted `request.data?.uid` from the caller. **This has been fixed** in current code. The server-side fix is sufficient; no client-side changes are required.

---

## 7. Summary and Actions Required

| Item | Status | Action |
|:---|:---|:---|
| `firebase-service-account.json` in Git history | PLACEHOLDER KEY | ⚠️ OWNER_DECISION_REQUIRED: Verify GCP service account key rotation need |
| `firebase-users.json` in Git history | LIMITED PII | ⚠️ OWNER_DECISION_REQUIRED: Privacy impact assessment |
| `createUserProfile` privilege escalation | FIXED | ✅ Verified secure — no action needed |
| Current HEAD credential exposure | CLEAN | ✅ No action needed |
| Git history rewrite | NOT performed | ✅ Inspection only per Owner instruction |
| Production modified | NO | ✅ Confirmed |

**Recommended immediate action:** Make the GitHub repository private to limit exposure without requiring history rewrite.

---
*Read-only inspection only. Zero production writes. Zero history rewrites.*
