# WEB–ANDROID ACCEPTANCE PLAN — WMS by IVS (`v1.0.2`)

**Current Execution Status:** **NOT VERIFIED** (Physical device cross-platform session not yet executed; shared backend logic is **VERIFIED** on `wms-qa-emulator`)

---

| Test ID | Direction | Workflow | Steps | Expected Result | Status |
|:---|:---|:---|:---|:---|:---|
| **SYNC-01** | Web → Android | Inventory | Post inbound stock receipt on Web (`/nhap-kho`), open `/ton-kho` on Android | Exact `physicalQty` and `availableQty` match immediately | **NOT VERIFIED** |
| **SYNC-02** | Android → Web | Inventory | Post stock movement/consignment on Android, refresh/view `/ton-kho` on Web | Exact balance & ledger entry visible on Web | **NOT VERIFIED** |
| **SYNC-03** | Web → Android | Orders | Create & ship order on Web (`/don-hang-kenh`), view order & AR on Android | Order status `SHIPPED`/`COMPLETED` and `arLedger` match | **NOT VERIFIED** |
| **SYNC-04** | Android → Web | Payments & AR | Record partial cash receipt on Android (`/cong-no`), view `/cong-no` on Web | `paidAmount` and `paymentStatus` (`PARTIAL`/`PAID`) match; overpayment blocked on both | **NOT VERIFIED** |
| **SYNC-05** | Web ↔ Android | Reconciliation | Create reconciliation on Android (User A), lock on Web (User B), inspect on Android | Status `LOCKED`, `createdBy` = User A, `approvedBy` = User B, AR posted once | **NOT VERIFIED** |
