# GIT_HISTORY_INSPECTION.md — Git History Inspection Evidence
**Project:** WMS by IVS (`wms-byivs`)
**Inspection Date:** 2026-11-27
**Method:** Read-only Git commands only. No filter-repo. No history rewrite. No force-push.

---

## 1. Repository State

| Property | Value |
|:---|:---|
| Current branch | `main` |
| Local HEAD | `8327bbc9` (2026-11-27) |
| Remote HEAD (origin/main) | `1d54dc45` (2026-09-16) |
| Divergence | Local `main` 2 commits ahead, 4 commits behind `origin/main` |
| Total commits inspected | ~80+ (all branches and stash) |
| Tags | **None** |

---

## 2. All Refs / Branches

| Ref | Commit | Date |
|:---|:---|:---|
| `refs/heads/main` | `8327bbc` | 2026-11-27 |
| `refs/heads/claude/brave-mestorf-422c95` | `3f74db0` | 2026-05-06 |
| `refs/heads/claude/nervous-kare-f69d2e` | `dab0e51` | 2026-05-26 |
| `refs/heads/feat/wms-ui-optimize` | `78f2595` | — |
| `refs/remotes/origin/main` | `1d54dc4` | 2026-09-16 |
| `refs/remotes/origin/fix/auth-login-logout-flow` | `74ac2dc` | 2026-09-06 |
| `refs/remotes/origin/fix/auth-session-bootstrap` | `941abcd` | 2026-09-06 |
| `refs/remotes/origin/pwa_and_admin_permissions_errors-87a45` | `e88ba74` | — |
| `refs/remotes/origin/pwa_and_dashboard_issues-97388` | `6365bd9` | — |
| `refs/remotes/origin/pwaandfirestoreissues-f4874` | `81b170f` | — |
| `refs/remotes/origin/serviceworkerissues-8ab74` | `e3d02b2` | — |
| `refs/remotes/origin/skuautocomplete-component-db8d7` | `88e4c19` | — |
| `refs/remotes/origin/tạo-người-dùng-thất-bại-ea560` | `42a3679` | — |
| `refs/remotes/origin/tạo-phiếu-nhập-xuất-từ-danh-sách-hàng-hóa-13de2` | `b853506` | — |
| `refs/stash` | `fe6e007` | 2026-05-06 (5 entries) |

---

## 3. Sensitive File History — Full Evidence

### 3.1 `firebase-service-account.json`

| Field | Value |
|:---|:---|
| Added | `4236efa5` — "Setup Firebase Hosting GitHub Actions deployment" — 2026-05-06 |
| Removed | `059522ef` — "Commit" — 2026-11-27 (local only, not pushed) |
| Present in HEAD | **NO** |
| In origin/main history | **YES** |
| Classification | **PLACEHOLDER CREDENTIALS — NOT actual private key** |

Safe metadata (no secret values):
- `private_key` length: 30 chars (placeholder, no RSA content)
- `has BEGIN PRIVATE KEY`: false
- `project_id`: `wms-byivs`
- `client_email` domain: `wms-byivs.iam.gserviceaccount.com`

**Branches containing this commit:** ALL (local and remote).

### 3.2 `firebase-users.json`

| Field | Value |
|:---|:---|
| Added | `03b4d21b` — "Add Firebase users backup and ignore nul file" — 2026-05-01 |
| Removed | `059522ef` — 2026-11-27 (local only) |
| Present in HEAD | **NO** |
| In origin/main history | **YES** |
| Classification | **LIMITED PII — 2 user email/UID records, no password hashes** |

Safe metadata (no PII values):
- `users` count: 2
- Fields: `localId`, `email`, `emailVerified`, `displayName`, `photoUrl`, timestamps, `providerUserInfo`
- `passwordHash`: absent
- `salt`: absent

**Branches containing this commit:** ALL (local and remote).

### 3.3 `.env.example`

| Field | Value |
|:---|:---|
| First added | `73a62860` — "first commit" — 2026-04-30 |
| Present in HEAD | **YES** |
| Classification | **SAFE — public Firebase Web SDK config template** |

The `VITE_FIREBASE_API_KEY` is a standard browser-side identifier (public by design). Firebase Security Rules are the access control layer, not key secrecy.

### 3.4 `firebase-applet-config.json`

| Field | Value |
|:---|:---|
| First added | `73a62860` — 2026-04-30 |
| Present in HEAD | **YES** |
| Classification | **SAFE — public Firebase Web App config** |

### 3.5 `debug-users.js`

| Field | Value |
|:---|:---|
| Added | `0a6aea14` — 2026-05-03 |
| Present in HEAD | **YES** |
| Classification | **SAFE — Firebase CLI instruction strings only, no credentials** |

---

## 4. Sensitive File Timeline

| Date | Commit | Action | File | Classification |
|:---|:---|:---|:---|:---|
| 2026-04-30 | `73a62860` | Added | `.env.example`, `firebase-applet-config.json` | SAFE |
| 2026-05-01 | `03b4d21b` | Added | `firebase-users.json` | ⚠️ LIMITED PII |
| 2026-05-03 | `0a6aea14` | Added | `debug-users.js` | SAFE |
| 2026-05-06 | `4236efa5` | Added | `firebase-service-account.json` | ⚠️ PLACEHOLDER SA |
| 2026-11-27 | `059522ef` | Removed both | `firebase-service-account.json`, `firebase-users.json` | Local only |

---

## 5. Stash Assessment — SAFE

5 stash entries (`stash@{0}` through `stash@{4}`). Most recent stash (`fe6e007`) shows changes to `.gitignore`, `functions/lib/index.js`, `functions/src/index.ts` only. **No sensitive files in any stash entry.**

---

## 6. No Tags Found

`git tag -l` returned empty. No releases or version tags exist in the repository.

---

## 7. Owner Decisions Required

| Decision | Priority |
|:---|:---|
| Make GitHub repository private immediately (limits further exposure without history rewrite) | HIGH |
| Verify GCP service account `private_key_id`/`client_email` from `4236efa5` — does an active key pair exist? If yes, rotate. | HIGH |
| Privacy assessment: 2 user records in `firebase-users.json` — are they real users requiring notification? | MEDIUM |
| Decide on Git history rewrite (`git filter-repo`) — requires separate explicit Owner approval | LOW (after above) |

---

## 8. Commands Used (Read-Only)

```
git ls-files
git log --all --full-history --name-only --pretty=format:"..." --date=iso
git log --all --full-history --stat -- "firebase-service-account.json" "firebase-users.json" ...
git branch -a --contains <commit>
git tag --contains <commit>
git for-each-ref --format="%(refname) %(objectname:short)"
git stash list
git show --stat refs/stash
node -e '...' (safe metadata inspection only — no secret values extracted or printed)
```

**Zero destructive commands. Zero history modifications. Zero force-pushes.**
