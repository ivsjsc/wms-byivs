# AGENTS.md — WMS by IVS Engineering & Safety Rules

## 1. Firestore Integer & Negative-Zero (`-0`) Guardrail (Mandatory)
- **Never** pass raw unary minus (`-x`) or unguarded numeric expressions into Firestore `increment()` or integer fields (`stockLedger`, `inventoryBalances`, `stockReservations`).
- **Always** pass every `increment()` delta and integer document field through `normalizeIntDelta(value, label)` in [`src/lib/stockService.ts`](src/lib/stockService.ts):
  - Enforces `Number.isSafeInteger(value)` (rejects `NaN`, `Infinity`, floats, and unsafe integers with `StockServiceError('INVALID_QUANTITY', ...)`).
  - Normalizes IEEE-754 `-0` to `+0` (`value === 0 ? 0 : value`).
- **Why:** Firebase JS SDK serializes `-0` (`Object.is(-0, 0) === false`) as Firestore `doubleValue: -0.0` instead of `integerValue: 0`. Applying `increment(-0.0)` coerces an integer balance field into a `float` (`0.0`), causing strict `is int` Firestore Security Rules to reject the entire transaction with `PERMISSION_DENIED`.
- **Skip zero-delta fields on `txn.update`:** For existing `inventoryBalances` updates, omit `physicalQty`, `reservedQty`, `availableQty`, and `inTransitQty` whenever their delta is `0` so `affectedKeys()` stays minimal and avoids no-op transforms.
- **Never weaken Rules types:** Keep `is int` strict in [`DRAFT_firestore.rules`](DRAFT_firestore.rules) (and future `firestore.rules`). Fix client serialization bugs in service code, never by relaxing `is int` to `is number`.

## 2. Production & Rules Isolation
- **Do not edit active [`firestore.rules`](firestore.rules)**, production indexes, Functions, Hosting, or production data without explicit Owner approval.
- All P1 Rules development and emulator testing must target [`DRAFT_firestore.rules`](DRAFT_firestore.rules).
- Do not rewrite Git history or deploy automatically.

## 3. Inventory Testing Requirements
- Every change to `stockService.ts` or `DRAFT_firestore.rules` must be verified against:
  1. `npm run lint` (`tsc --noEmit`)
  2. `npm run build` (`vite build`)
  3. Focused Rules suite (`tests/inventory.rules.test.js`) including positive coupled-write and negative float/delta tests
  4. Full service integration suite (`tests/inventory.service.integration.js`) with post-condition ledger↔balance and reservation↔balance reconciliation after every scenario.
- Before go-live (P4), run the full verification suite against a real staging Firebase project (not only the local emulator).
