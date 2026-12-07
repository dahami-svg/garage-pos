# GARAGE_POS Purchase / Inventory / Attendance Audit

## Scope
- Project: `E:\garage-pos`
- Audit date: 2026-12-07
- Mode: **READ-ONLY code inspection** (no code edits, no migrations, no DB writes, no schema changes)
- Evidence sources inspected:
  - `backend/src/services/purchase.service.ts`
  - `backend/src/services/inventory.service.ts`
  - `backend/src/services/stock.service.ts`
  - `backend/src/services/repairJob.service.ts`
  - `backend/src/services/sales.service.ts`
  - `backend/src/services/attendance.service.ts`
  - Controllers/routes for purchases, inventory, repair jobs, sales, attendance
  - `backend/src/utils/http.ts`, `backend/src/config/prisma.ts`, `backend/src/config/permissions.ts`
  - `prisma/schema.prisma` (context; previously compared to live DB)
  - Existing test scripts present (not executed): `backend/scripts/test-attendance.ts`, `backend/scripts/test-repair-jobs.ts`, `backend/scripts/test-rbac-*.ts`

## Summary table

| Module | Implementation status | Confirmed issues | Priority |
|---|---|---|---|
| Purchases | Partially implemented; core create/receive/cancel/edit/payment flows exist with transactions | DRAFT default-risk remains in schema (app sets DRAFT but relies on code path); receive-now + payment/paidAmount inconsistencies; edit can rewrite received purchase financials/lines without audit-grade controls; next-code race (unique-constraint failure possible under concurrency); no explicit "cannot receive twice" business log beyond idempotent movement check (works but silent) | High |
| Stock adjustments | Implemented with DB transaction + row lock + movement/adjustment records | In-memory requestId idempotency is not durable/multi-instance; no server-side upper-bound/approval rules; no concurrency test evidence | Medium |
| Repair job parts | Partially implemented (request/issue/return exist) | **Critical:** deleting a repair job does not restore issued stock / does not block deletion of issued parts; status changes (including cancellation) do not restore issued stock; add-part blocks request when stock insufficient (conservative, may conflict with "request" workflow); delete is non-transactional; no concurrency tests | Critical |
| Quick sales | Implemented for create/cancel/payment with transaction + locked stock deduction | Sale "DRAFT" status accepted by code but **not in sales_sale_status enum** (COMPLETED/CANCELLED only) => would fail; pre-check is non-locked (safe final check exists, but race yields error); cancel returns stock only for deducted sales (ok) but no explicit return/refund entity; sale payments not recorded in payment table (only totals updated) | High |
| Attendance | Core create/update/list exists; Colombo normalization present | **No monthly report endpoint/working-hours calculation found**; duplicate prevention relies on app check + DB unique(datetime) but race returns raw/400; cashier can clear Time Out (null) but cannot re-set Time In/remarks (by design in controller) — needs confirmation; no edit of date/employee; no automated tests run | High |

## PART 1 — Purchases

### Evidence (key paths)
- Routes: `backend/src/routes/purchase.routes.ts` -> `/suppliers`, `/next-code`, `/parts`, GET/POST `/`, GET/PATCH `/:id`, POST `/:id/receive`, POST `/:id/cancel`, POST `/:id/payments` (all auth + `PURCHASES_PERMISSION`).
- Controller: `backend/src/controllers/purchase.controller.ts` parses id, passes `authUser.id` as `userId`, writes audit logs.
- Service: `backend/src/services/purchase.service.ts`.
  - `getNextPurchaseReferences()` uses `nextCode(tx,...,'PUR')` and returns `invoiceNumber = INV-${purchaseCode}`.
  - `createPurchase()` normalizes items, computes totals, sets `receiveNow`, sets `status = receiveNow ? "RECEIVED" : (input.status === "CANCELLED" ? "CANCELLED" : "DRAFT")` (line ~182-184). Runs in `prisma.$transaction`.
  - Validates supplier/parts exist. Generates server-side purchase code + invoice number. Creates purchase + nested `purchase_items`.
  - If `receiveNow`, calls `applyReceive(tx, purchase.id, userId, rackByKey)` inside same transaction.
  - `applyReceive()` loads purchase+items, checks `hasReceivedMovements` (stock_movements reference_type PURCHASE, movement_type PURCHASE/PURCHASE_RETURN) => idempotent return. Applies `applyStockDelta` (+qty, movementType PURCHASE, referenceType PURCHASE) per item; updates part cost/selling when > 0.
  - `receivePurchase()` blocks cancelled; calls `applyReceive`; sets status RECEIVED if not already.
  - `cancelPurchase()` if already cancelled returns row; if wasReceived or hasReceivedMovements and not already reversed (reference_type PURCHASE_REVERSAL, movement_type PURCHASE_RETURN) applies negative deltas; sets status CANCELLED.
  - `updatePurchase()` blocks cancelled edits; if wasReceived reconciles by delta (PURCHASE/PURCHASE_RETURN movements with reference_type PURCHASE_EDIT); replaces items (deleteMany + create); can receive after edit when not wasReceived; can cancel only when not wasReceived.
  - `recordPurchasePayment()` blocks cancelled/overpay/fully paid; creates `purchase_payments` row and updates purchase totals/status in same tx.

### Findings

1. **Schema default risk (confirmed by prior comparison; code partially mitigates)**
- Feature/module: Purchases / schema default.
- Relevant source: `prisma/schema.prisma` (`purchases.purchase_status @default(RECEIVED)`); `backend/src/services/purchase.service.ts` createPurchase lines ~182-226.
- Current implementation: App explicitly sets status to `RECEIVED` or `DRAFT` (or `CANCELLED`) on create. It never omits status.
- Expected business rule: Draft purchase must not increase inventory; stock increases only when actually received.
- Confirmed problem or potential risk: **Potential risk (not active in this code path).** DB/Prisma default is RECEIVED; any future code path/raw SQL/Prisma create omitting status would create RECEIVED purchases. Also create+receiveNow creates as RECEIVED but only after stock apply inside tx (good) — status and stock are consistent in this path.
- Severity: **High** (schema-level footgun).
- Recommended correction: Change schema default to DRAFT in planned migration; keep explicit status in service; add defensive assertion that receive action is required for stock.
- Tests needed: Unit/integration: create purchase without receiveNow => status DRAFT, no stock movement, no part_stock change. Create with receiveNow => RECEIVED + PURCHASE movement + stock increment. Raw-create omission test (schema-level) after migration.

2. **Purchase creation does not increase stock unless receiveNow is true**
- Feature/module: Purchase create.
- Source: `purchase.service.ts` createPurchase (~182-238).
- Current implementation: Creates purchase/items only; calls `applyReceive` only when `receiveNow` is true.
- Expected rule: Draft must not increase inventory.
- Confirmed problem/potential risk: **No confirmed defect in inspected code path.** Correct.
- Severity: Low (informational).
- Recommended correction: None; keep.
- Tests needed: create draft, verify `part_stock.quantity` unchanged and no PURCHASE movement.

3. **Stock increased only when explicitly received (mostly), but receive can be triggered during edit**
- Feature/module: Purchase receive / edit.
- Source: `receivePurchase()` (~268-281), `updatePurchase()` (~398-405).
- Current implementation: `receivePurchase` endpoint applies receive. `updatePurchase` can also receive when not previously received and `desiredStatus==="RECEIVED" || input.receiveNow`.
- Expected rule: Stock increases only when purchase is actually received.
- Confirmed problem/potential risk: **Potential risk.** Edit endpoint can silently trigger receiving/stock increase. This may be intended but is a side effect; callers/UI must be explicit.
- Severity: Medium.
- Recommended correction: Require explicit receive action (separate endpoint) or require a clear confirmation flag; reject status transition to RECEIVED via generic edit unless explicitly intended.
- Tests needed: PATCH purchase with status RECEIVED from DRAFT increments stock once; PATCH without receive flag does not.

4. **Double receive protection exists (idempotent)**
- Feature/module: Purchase receive.
- Source: `applyReceive()` uses `hasReceivedMovements`; `receivePurchase()` also handles alreadyReceived.
- Current implementation: If a PURCHASE/PURCHASE_RETURN movement exists for reference PURCHASE/id, returns already. Also sets status to RECEIVED.
- Expected rule: Cannot receive twice.
- Confirmed problem/potential risk: **Partially confirmed safe.** Idempotent by movement existence check; returns success/"already received". Concurrent double-receive requests could race before movement row exists (see #7).
- Severity: Medium.
- Recommended correction: Add DB-level guard (e.g., unique movement marker or `SELECT ... FOR UPDATE` on purchase row / status check under lock) inside tx.
- Tests needed: call receive twice sequentially => one stock increment; concurrent receive calls => one increment.

5. **Cancelled purchase stock reversal is guarded but has edge cases**
- Feature/module: Purchase cancel.
- Source: `cancelPurchase()` (~283-317).
- Current implementation: If already cancelled returns. Determines wasReceived by status or movement existence. Reverses only if no PURCHASE_REVERSAL movement exists. Then sets CANCELLED.
- Expected rule: Cancelled purchase must not affect stock incorrectly.
- Confirmed problem/potential risk: **Potential risk.** If purchase was received, then edited (which uses PURCHASE_EDIT deltas, not PURCHASE_REVERSAL), cancellation reverses based on current purchase_items quantities (good) but only if no PURCHASE_REVERSAL exists. This is acceptable. However cancel is allowed after receive and creates reversal movements; but there is no block on cancel when paid/partially paid (business decision). Also `updatePurchase` blocks editing cancelled purchases but does not block setting status CANCELLED on a *received* purchase (it only cancels when !wasReceived) — so received purchases cannot be cancelled via edit, only via cancel endpoint (good).
- Severity: Low/Medium.
- Recommended correction: Consider locking purchase row during cancel/receive; define policy for cancelling paid purchases.
- Tests needed: cancel draft => no stock change; cancel received => stock decremented once; cancel twice => no second decrement; cancel after edit-reconciled received purchase => restores correct quantities.

6. **Transactions are used, but next-code generation is race-prone**
- Feature/module: Purchases/stock/adjustments/sales code generation.
- Source: `nextCode()` in `stock.service.ts` (~42-59) uses `aggregate _max id` + loop findUnique; `getNextPurchaseReferences()` uses it; create purchase uses it inside tx. Similar patterns in inventory adjustment/sale.
- Current implementation: Not atomic across concurrent transactions; unique DB constraint may reject duplicates.
- Expected rule: Reference numbers generated uniquely.
- Confirmed problem/potential risk: **Confirmed risk.** Concurrent creates can pick same next code and one will fail with unique constraint error (poor UX, possible partial retry issues). `purchase_code` is unique in DB so data corruption is unlikely, but request failure is likely under concurrency.
- Severity: Medium.
- Recommended correction: Use DB sequence/atomic counter table, or retry-on-unique-violation loop.
- Tests needed: concurrent purchase creates do not produce duplicate-code 500s (or are retried safely).

7. **Purchase cost/selling price separation**
- Feature/module: Purchase items / part master update.
- Source: `normalizeItems` stores `unitCost` and `sellingPrice`; `applyReceive` updates `parts.purchase_price` and/or `parts.selling_price` when > 0.
- Current implementation: Stores both on purchase_items. On receive, overwrites part master prices with latest received values.
- Expected rule: Purchase cost kept separate from selling price.
- Confirmed problem/potential risk: **Potential risk.** Separation is stored, but receiving silently overwrites master selling price. That can unintentionally change future pricing.
- Severity: Medium.
- Recommended correction: Only update purchase_price automatically; require explicit user action to update selling_price.
- Tests needed: receive purchase with new selling price - confirm intended behavior; ensure cost/selling stored separately on item.

8. **BRAND_NEW/RECONDITIONED handled separately**
- Feature/module: Purchase items / stock apply.
- Source: `normalizeItems` merges by `partId|condition`; `applyReceive` applies delta per item condition; `toCondition` normalizes.
- Current implementation: Condition included in key and stock delta.
- Expected rule: New and reconditioned quantities handled separately.
- Confirmed problem/potential risk: **No confirmed defect.**
- Severity: Low.
- Recommended correction: None.
- Tests needed: same part in both conditions in one purchase updates correct rows.

9. **Supplier invoice number stored correctly (server-generated)**
- Feature/module: Purchase reference/invoice number.
- Source: `createPurchase()` sets `invoice_number: invoiceNumber` from `getNextPurchaseReferences()`; `invoiceNumberFor` = `INV-${purchaseCode}`.
- Current implementation: Always server-generated; client cannot overwrite. Also stored as `invoice_number` (varchar 100, nullable in schema).
- Expected rule: Supplier invoice number stored correctly / generated uniquely.
- Confirmed problem/potential risk: **Potential mismatch with business meaning.** Field name/UI label "invoice number" is actually a system-generated internal reference derived from purchase code, not the supplier's invoice number. Real supplier invoice number is not captured.
- Severity: Medium.
- Recommended correction: If business needs supplier invoice number, add separate `supplier_invoice_number` field; keep internal reference unique.
- Tests needed: create purchase => invoice_number present and unique; clarify business requirement.

10. **Purchase edit/payment consistency gaps**
- Feature/module: Purchase edit / payment.
- Source: `updatePurchase()` recalculates totals from input `paidAmount` but does not reconcile `purchase_payments` rows; sets `payment_status` from totals.
- Current implementation: Financial totals can diverge from payment records. Paid amount can be set arbitrarily on edit.
- Expected rule: Payments/paid totals should be consistent and auditable.
- Confirmed problem/potential risk: **Confirmed risk.** Editing a purchase can set `paid_amount` without a matching `purchase_payments` record, or make it inconsistent with existing payments.
- Severity: High.
- Recommended correction: Disallow manual paid_amount edits when payment records exist; derive paid_amount from sum of purchase_payments (or create adjustment records transactionally).
- Tests needed: edit purchase after recording payment; ensure totals/payments remain consistent.

## PART 2 — Stock Adjustments

### Evidence
- Route: `POST /inventory/adjustments`, `GET /inventory/movements`, part/supplier/part CRUD routes under `inventory.routes.ts` with auth + INVENTORY_PERMISSION.
- Service: `inventory.service.ts` `adjustStock()`, `stock.service.ts` `applyStockDelta()`.

### Findings

11. **Adjustment creation is transactional and locks stock row**
- Feature/module: Stock adjustment.
- Source: `inventory.service.ts` adjustStock (~214-297); `stock.service.ts` applyStockDelta (~78-166).
- Current implementation: `prisma.$transaction` wraps adjustment create + `applyStockDelta` + `stock_adjustment_items` create. `applyStockDelta` does `SELECT ... FOR UPDATE` on `part_stock` row and checks negative result.
- Expected rule: Correct condition row updated; cannot go negative; records consistent; transaction-safe.
- Confirmed problem/potential risk: **No confirmed defect in core path.** Negative stock is blocked.
- Severity: Low.
- Recommended correction: None for core logic.
- Tests needed: decrease below zero rejected; concurrent decreases serialized; adjustment+movement+stock match.

12. **Condition-specific row is enforced**
- Feature/module: Stock adjustment condition.
- Source: `toCondition()` accepts BRAND_NEW/RECONDITIONED/NEW/RECON; `applyStockDelta` uses `part_id_condition_type` unique key and locks that row.
- Current implementation: Correct unique condition row selected.
- Expected rule: New/reconditioned separate.
- Confirmed problem/potential risk: **No confirmed defect.**
- Severity: Low.
- Recommended correction: None.
- Tests needed: adjust BRAND_NEW does not affect RECONDITIONED.

13. **In-memory idempotency is not durable**
- Feature/module: Adjustment duplicate submission guard.
- Source: `inventory.service.ts` `recentAdjustmentRequests` Map (~205-246, 285-294).
- Current implementation: If `requestId` seen within 60s in-process map, returns cached result. Cleanup on size > 500.
- Expected rule: Repeated requests must not cause duplicate adjustments.
- Confirmed problem/potential risk: **Potential risk.** Not durable across server restart, multiple instances, or after 60s window. No DB unique idempotency key.
- Severity: Medium.
- Recommended correction: Persist request idempotency key (unique table/column) or require client-generated unique adjustment key with DB unique constraint.
- Tests needed: duplicate POST with same requestId after restart/multi-instance; rapid double-submit.

14. **Movement/adjustment consistency is good but audit linkage depends on reference**
- Feature/module: Adjustment history.
- Source: `adjustStock()` creates `stock_adjustments` then movement with `referenceType STOCK_ADJUSTMENT`, `referenceId adjustment.id`; creates `stock_adjustment_items`.
- Current implementation: Same tx, previous/new stored in both movement and adjustment item.
- Expected rule: Stock adjustment records and stock movements consistent.
- Confirmed problem/potential risk: **Minor risk.** Two sources of truth (movement previous/new and adjustment item previous/new) are written once; should remain consistent but no constraint enforces.
- Severity: Low.
- Recommended correction: Acceptable; add tests.

## PART 3 — Repair Job Parts

### Evidence
- Routes: `repairJob.routes.ts` includes `POST /:id/parts`, `POST /:id/parts/:partId/issue`, `POST /:id/parts/:partId/return`, status/update/delete.
- Service: `repairJob.service.ts` add/issue/return/delete.

### Findings

15. **REQUESTED does not deduct stock (good)**
- Feature/module: Repair part request.
- Source: `addRepairJobPart()` (~715-771).
- Current implementation: Validates job/part/condition/quantity; checks available stock; creates or merges `repair_job_parts` with `stock_status: REQUESTED`; no `applyStockDelta` call.
- Expected rule: REQUESTED must not deduct stock.
- Confirmed problem/potential risk: **No confirmed defect.**
- Severity: Low.
- Recommended correction: None.
- Tests needed: request part => part_stock unchanged, movement count unchanged.

16. **ISSUE deducts stock once with idempotency guard**
- Feature/module: Repair part issue.
- Source: `issueRepairJobPart()` (~773-834).
- Current implementation: Locks/reads line in tx; if already ISSUED returns alreadyIssued; blocks RETURNED. Checks existing REPAIR_ISSUE movement for reference_type REPAIR_JOB_PART + reference_id line id; if exists marks ISSUED and returns. Applies `applyStockDelta` delta -qty. Supports partial issue by splitting remaining as REQUESTED.
- Expected rule: ISSUED must deduct stock exactly once.
- Confirmed problem/potential risk: **Mostly safe.** Idempotency guard exists. Concurrent issue requests still have a window before movement insert; `applyStockDelta` locks stock row but does not lock repair_job_part row. Two concurrent issues could both pass "not issued" and both deduct unless unique business constraint exists (none). Movement existence check is not locked.
- Severity: High.
- Recommended correction: Lock repair_job_part row (`SELECT ... FOR UPDATE`) and/or add unique constraint for issue movement/reference.
- Tests needed: issue twice sequentially => one deduction; concurrent issue => one deduction.

17. **RETURN restores stock once (outstanding-based)**
- Feature/module: Repair part return.
- Source: `returnRepairJobPart()` (~836-885).
- Current implementation: Requires ISSUED status. Sums existing REPAIR_RETURN movements for REPAIR_JOB_PART_RETURN/reference id; rejects if qty > outstanding. Applies +qty movement. Supports partial return by splitting line.
- Expected rule: RETURNED must restore stock exactly once / no over-return.
- Confirmed problem/potential risk: **Good guard.** Outstanding calculation prevents over-return. But concurrent returns can race (same window) because line not locked.
- Severity: Medium.
- Recommended correction: Lock repair_job_part row and use transaction-safe outstanding check.
- Tests needed: return twice, partial returns, concurrent returns.

18. **Repair job deletion/cancellation does not restore issued stock (critical)**
- Feature/module: Repair job delete/cancel.
- Source: `deleteRepairJob()` (~887-898) deletes history/parts/labour/job with no transaction and no stock checks. `updateRepairJobStatus()` only updates status/history (no stock logic). Routes expose DELETE and status patch.
- Current implementation: Deleting a job with ISSUED parts removes part lines but leaves stock deducted and leaves no reversal movement. Cancelling status also leaves issued stock deducted.
- Expected rule: Cancelled jobs must not leave stock incorrectly deducted; issued parts must be accounted for.
- Confirmed problem/potential risk: **Confirmed critical defect/risk.** Issued stock can be permanently lost from inventory records when job is deleted/cancelled.
- Severity: **Critical**.
- Recommended correction: Block deletion when any issued part exists (or require return first). On cancellation, auto-return or require explicit return workflow. Wrap delete in transaction. Consider soft-delete.
- Tests needed: issue part then delete job => blocked or stock restored; cancel job with issued parts => stock restored or blocked.

19. **Add-part availability check blocks requests above current stock**
- Feature/module: Repair part request.
- Source: `addRepairJobPart()` checks `quantity > available` and throws.
- Current implementation: Cannot request more than currently available stock.
- Expected rule: "Requested parts must not reduce stock" (satisfied). Also "Prevent issuing more than available quantity" (satisfied at request time too). But may block legitimate requests for out-of-stock parts.
- Confirmed problem/potential risk: **Potential business-process mismatch.** Request is blocked rather than recorded as requested-but-unavailable.
- Severity: Medium.
- Recommended correction: Decide business rule: allow REQUESTED even when unavailable, but block ISSUE when unavailable.
- Tests needed: request when stock 0 (current rejects); issue when insufficient (must reject).

20. **No repair-job-part edit/remove endpoint**
- Feature/module: Repair parts management.
- Source: routes/controllers expose add/issue/return only; no remove/edit.
- Current implementation: Cannot edit/remove requested line via API.
- Expected rule: Removing/editing repair parts should be safe.
- Confirmed problem/potential risk: **Potential gap (not a defect).** Lower risk because dangerous operations aren't exposed.
- Severity: Low.
- Recommended correction: If added later, ensure requested-only lines can be removed without stock movement; issued lines require return.

## PART 4 — Quick Sales

### Evidence
- Routes: `sales.routes.ts` GET/POST /, GET /:id, POST /:id/cancel, POST /:id/payments.
- Service: `sales.service.ts`.

### Findings

21. **Sale creation deducts stock in same transaction (completed sales)**
- Feature/module: Quick sale create.
- Source: `createSale()` (~54-147).
- Current implementation: Validates items/part active/stock availability (non-locked read), creates sale with items, then for COMPLETED sales applies `applyStockDelta` -qty with movement SALE inside same `prisma.$transaction`.
- Expected rule: Stock deducted at correct stage; never deducted twice; insufficient stock rejected; transaction-safe.
- Confirmed problem/potential risk: **Mostly safe.** Final deduction uses locked `applyStockDelta` so insufficient stock at commit time is rejected. Pre-check gives nicer message but is racy; race results in error, not oversell.
- Severity: Low/Medium.
- Recommended correction: Rely on locked delta as source of truth; optionally remove/keep pre-check.
- Tests needed: concurrent sales for last unit => one succeeds, one fails; no negative stock.

22. **DRAFT sale status is broken against schema enum**
- Feature/module: Sale status.
- Source: `createSale()` line ~69 sets `status = ... === "DRAFT" ? "DRAFT" : "COMPLETED"`; schema enum `sales_sale_status` allows only COMPLETED/CANCELLED.
- Current implementation: Code accepts DRAFT.
- Expected rule: Valid sale statuses only.
- Confirmed problem/potential risk: **Confirmed defect.** Attempting to create DRAFT sale will fail with DB/Prisma enum error.
- Severity: **High**.
- Recommended correction: Either add DRAFT to schema enum + migration plan, or remove DRAFT handling from code.
- Tests needed: create sale with DRAFT status (should be intentionally supported or rejected cleanly).

23. **Sale cancellation restores stock once when deducted**
- Feature/module: Sale cancel.
- Source: `cancelSale()` (~175-205).
- Current implementation: If already cancelled returns. Checks for SALE movement (wasDeducted) and SALE_RETURN movement (alreadyReturned). Restores only when deducted and not already returned. Updates status CANCELLED.
- Expected rule: Cancelled sales restore stock correctly if stock was previously deducted.
- Confirmed problem/potential risk: **Mostly safe.** Idempotent by return-movement existence. Concurrent cancels could race before return movement insert.
- Severity: Medium.
- Recommended correction: Lock sale row / use unique return marker.
- Tests needed: cancel completed sale => stock restored once; cancel twice => one restore; cancel draft/undeducted sale => no stock change.

24. **No sale return/edit endpoint; payments not ledgered**
- Feature/module: Sales returns/payments.
- Source: routes only list/get/create/cancel/payments. `recordSalePayment()` updates sale totals only.
- Current implementation: No return entity/endpoint; no sale_payments table write.
- Expected rule: Return sold items if supported.
- Confirmed problem/potential risk: **Potential gap.** Returns not supported except full cancel. Payment audit trail weaker than purchases.
- Severity: Low/Medium.
- Recommended correction: Document as not supported or implement proper return/payment ledger.
- Tests needed: n/a until feature exists.

25. **Sale create may create customer implicitly**
- Feature/module: Quick sale customer handling.
- Source: `createSale()` creates customer when customerId not provided but name given.
- Current implementation: Auto-creates CUS code/customer inside tx.
- Expected rule: Not specified, but must be safe.
- Confirmed problem/potential risk: **Potential risk.** Uses max-id nextCode (race). Also creates customer with phone "N/A" fallback; may create duplicates.
- Severity: Low.
- Recommended correction: Require existing customer or explicit walk-in customer; use robust code generation.

## PART 5 — Attendance

### Evidence
- Routes: `attendance.routes.ts` auth + ATTENDANCE_PERMISSION; DELETE also requires Administrator.
- Controller: `attendance.controller.ts`.
- Service: `attendance.service.ts`.

### Findings

26. **Attendance date is normalized to Colombo midnight (good)**
- Feature/module: Attendance create.
- Source: `createAttendance()` (~181-188) stores `attendance_date` as `new Date(toColomboDateTime(dateStr, "00:00"))` (+05:30 offset). Duplicate check uses Colombo day range.
- Current implementation: Normalized to Colombo midnight.
- Expected rule: `attendance_date` normalized consistently to calendar date.
- Confirmed problem/potential risk: **No confirmed defect.** This aligns with the unique (employee_id, attendance_date) datetime constraint.
- Severity: Low.
- Recommended correction: Keep; consider DATE column in future migration.
- Tests needed: same employee same Colombo date cannot be created twice; different dates allowed.

27. **Duplicate attendance prevention exists but race is not gracefully handled**
- Feature/module: Attendance duplicate.
- Source: `getAttendanceByEmployeeAndDate()` then create; DB also has unique constraint (employee_id, attendance_date).
- Current implementation: App-level pre-check plus DB unique constraint as final guard.
- Expected rule: Duplicate attendance on same employee/calendar day prevented.
- Confirmed problem/potential risk: **Potential risk.** Concurrent requests can pass pre-check and hit DB unique error; controller catches and returns 400 with raw message.
- Severity: Medium.
- Recommended correction: Catch Prisma unique-constraint error and return friendly 409 message.
- Tests needed: concurrent duplicate create => one succeeds, one clean 409.

28. **Timezone handling is Colombo-aware but has mixed patterns**
- Feature/module: Attendance timezone.
- Source: `attendance.service.ts` uses `Asia/Colombo` offset +05:30 for parsing/storing; formatting uses manual UTC-shift getters. Other modules use different Colombo helpers (`http.ts` shiftColombo, purchase uses `Asia/Colombo` Intl for date-only).
- Current implementation: Attendance create stores explicit +05:30 timestamps; list filters by +05:30 day bounds.
- Expected rule: Asia/Colombo timezone handling correct.
- Confirmed problem/potential risk: **Potential risk.** Mixed timezone utilities across codebase can drift. Attendance itself appears Colombo-consistent.
- Severity: Medium.
- Recommended correction: Centralize Colombo date/time helpers.
- Tests needed: records around midnight UTC vs Colombo; monthly boundary dates.

29. **Permission enforcement is present at route level**
- Feature/module: Attendance permissions.
- Source: `attendance.routes.ts` uses `requireAuth` + `requirePermission(ATTENDANCE_PERMISSION)`; delete requires `requireAdministrator`. Controller additionally restricts Time In/Remarks edits to Administrator.
- Current implementation: Cashier/Admin/others with attendance permission can list/create/update (per route); only admin can edit timeIn/remarks in controller; only admin can delete.
- Expected rule: Cashier and Administrator permissions enforced.
- Confirmed problem/potential risk: **Potential gap / needs confirmation.** "Cashier and Administrator permissions" may mean only those roles; actual enforcement is permission-based (`attendance.view`) plus admin-only delete/edit-fields. Manager/others could access if granted permission. This is flexible RBAC but may differ from stated business rule.
- Severity: Medium.
- Recommended correction: Confirm intended role matrix; if only Cashier/Admin, enforce role or tighten permission defaults.
- Tests needed: Cashier can create/time-out; cannot delete/edit time-in/remarks; unauthorized role blocked.

30. **Attendance edits preserve existing values but allow clearing Time Out**
- Feature/module: Attendance update.
- Source: `updateAttendance()` only sets fields when provided; rejects empty timeIn when explicitly provided. TimeOut can be cleared to null. Controller allows timeOut for any attendance-permitted user; timeIn/remarks only admin.
- Current implementation: Preserves existing when undefined.
- Expected rule: Edits preserve existing Time In/Time Out information.
- Confirmed problem/potential risk: **Potential risk.** Cashier can clear Time Out (sets null) even if previously recorded; this is an edit that destroys information. Time In cannot be cleared.
- Severity: Medium.
- Recommended correction: Disallow clearing Time Out unless admin and with audit reason; or require confirmation.
- Tests needed: cashier update with only timeOut keeps timeIn/remarks; cashier cannot clear timeIn.

31. **No monthly attendance report / working-hours calculation found**
- Feature/module: Attendance monthly reports.
- Source: searched `backend/src` for monthly/report/workingHours; only `reports.view` permission exists. No attendance report route/controller/service.
- Current implementation: List endpoint supports date/from/to filters only.
- Expected rule: Monthly reports calculate working hours correctly.
- Confirmed problem/potential risk: **Confirmed gap.** No monthly report or working-hours calculation implementation found.
- Severity: **High** (missing required feature).
- Recommended correction: Implement monthly report endpoint/service with Colombo-day grouping, break/overnight rules defined, and tested totals.
- Tests needed: month boundary, missing timeOut, overtime/total hours, multiple employees, timezone.

## Cross-cutting risks

32. **No automated test evidence executed; only scripts exist**
- Feature/module: Verification.
- Source: `backend/scripts/test-attendance.ts`, `test-repair-jobs.ts` exist.
- Current implementation: Scripts are present but were not executed during this read-only audit.
- Expected rule: Claims require supporting code/test evidence.
- Confirmed problem/potential risk: **Unverified runtime behavior.**
- Severity: Medium.
- Recommended correction: Run existing scripts against a test DB; add transaction/concurrency tests.
- Tests needed: run listed scripts in CI/test env.

33. **Stock row locking is good, but entity rows are not always locked**
- Feature/module: Concurrency.
- Source: `stock.service.ts` locks `part_stock` row FOR UPDATE. Purchase/sale/repair job entities are not locked before status-transition decisions.
- Current implementation: Stock quantity updates are protected; status transitions (receive/cancel/issue/return) rely on checks then writes.
- Expected rule: Concurrent operations must not overwrite one another incorrectly.
- Confirmed problem/potential risk: **Potential risk** for double receive/cancel/issue/return under concurrency.
- Severity: High.
- Recommended correction: Lock parent entity rows (`SELECT id FROM purchases WHERE id=? FOR UPDATE`) in state-transition transactions; add unique idempotency markers where appropriate.
- Tests needed: parallel receive/cancel/issue/return.

## Final confirmation
- No application source files were modified.
- No database records were changed.
- No migrations, db push/pull, seed, or reset commands were run.
- This report file was created: `GARAGE_POS_PURCHASE_INVENTORY_AUDIT.md`.
