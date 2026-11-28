# PHYSICAL DEVICE ACCEPTANCE PLAN — WMS by IVS (`v1.0.2`, `versionCode 3`)

**Current Execution Status:** **NOT VERIFIED** (No physical Android device attached during automated release verification)  
**Target Artifact:** `android/app/build/outputs/apk/release/app-release.apk` (SHA-256: `C0740AEF...`)

---

| Test ID | Area | Procedure | Expected Result | Actual Result | Status |
|:---|:---|:---|:---|:---|:---|
| **DEV-01** | Install & Upgrade | Install `v1.0.2` (`adb install -r app-release.apk`) over `v1.0.1` (`versionCode 2`) | Installs cleanly without uninstalling; app data/session preserved; name `WMS by IVS` | — | **NOT VERIFIED** |
| **DEV-02** | Authentication | Sign in with Email/Password and/or Google Sign-In; force-close & reopen app | Session persists across restart; org context loads | — | **NOT VERIFIED** |
| **DEV-03** | Role-Based Access | Sign in as `WAREHOUSE_STAFF` and `ADMIN` | Restricted menus hidden for staff; unauthorized routes blocked | — | **NOT VERIFIED** |
| **DEV-04** | Inventory Workflows | View `/ton-kho`, post inbound `/nhap-kho` and transfer `/ky-gui` | Balances update accurately; no `-0` or float errors | — | **NOT VERIFIED** |
| **DEV-05** | Order Workflows | Create wholesale/retail order, reserve, ship, complete | Status transitions cleanly; AR entry posted atomically | — | **NOT VERIFIED** |
| **DEV-06** | Payments & AR | Record partial payment, attempt overpayment (`> totalAmount`), attempt payment on `CANCELLED` order | Partial succeeds; overpayment and `CANCELLED` payment rejected with clear error | — | **NOT VERIFIED** |
| **DEV-07** | Store Reconciliation | Create weekly reconciliation as User A; attempt self-lock; sign in as User B (Admin/Owner) and lock | Self-lock blocked; User B locks successfully; `createdBy` = User A, `approvedBy` = User B | — | **NOT VERIFIED** |
| **DEV-08** | Offline & Reconnect | Enable Airplane Mode on `/doi-soat-tuan` or `/don-hang-kenh` and submit write; reconnect and retry | Fails fast with `OFFLINE_LEDGER_MESSAGE`; zero partial writes; retry succeeds online | — | **NOT VERIFIED** |
| **DEV-09** | Duplicate Prevention | Tap submit twice rapidly on receipt/reconciliation creation | Idempotency / duplicate-period guard prevents double posting | — | **NOT VERIFIED** |
