# GARAGE_POS Schema Comparison Report

## Scope
- Project: E:\garage-pos
- Prisma schema: prisma/schema.prisma
- Prisma config: prisma7.config.ts (datasource URL from env; credentials not exposed)
- Prisma client output: generated/prisma
- Database: utocare_garage (MySQL/MariaDB, as configured)
- Comparison date: 2026-12-07

## Method (read-only)
- Read the complete Prisma schema (36 models, 15 enums) and Prisma config.
- Performed **read-only** introspection against the live MySQL utocare_garage database using information_schema (TABLES, COLUMNS, STATISTICS, KEY_COLUMN_USAGE, REFERENTIAL_CONSTRAINTS) only. No DDL/DML, no migrations, no schema/data changes.
- The user also stated the actual MySQL structure was supplied via phpMyAdmin (36 tables, columns/types/null/defaults/PK/unique/indexes/FKs). The live information_schema snapshot is consistent with that scope (36 base tables) and was used as the concrete MySQL reference.
- No source files were modified during comparison; this report file is the only artifact created.

## 1. Summary
- **Tables in MySQL:** 36. **Models in Prisma:** 36. **Missing tables:** 0. **Extra tables:** 0.
- **Column coverage:** 332 MySQL columns across 36 tables; no missing columns and no extra columns detected relative to Prisma scalar/enum fields.
- **Enums:** 18 enum-typed columns checked. Enum value sets and defaults match Prisma definitions (same values: BRAND_NEW/RECONDITIONED, REQUESTED/ISSUED/RETURNED, statuses, payment methods, movement types, etc.).
- **Real structural mismatches found:** 1 confirmed FK rule mismatch (meaningful), 3 FK name/explicitness notes, 7 updated_at DB-vs-Prisma behavior mismatches, 1 user_permission_overrides.updated_at behavior mismatch, and 4 index-name-not-pinned notes (low risk).
- **No data type / length / precision / nullability / default literal / auto-increment / PK mismatches** were found on scalar columns.
- **Business-rule risks:** the most important is purchases.purchase_status defaulting to RECEIVED (both DB and Prisma) which can conflict with the "draft must not increase inventory" rule if application logic relies on default status.

## 2. Tables successfully matched (structure)
All 36 tables exist in both MySQL and Prisma with matching column sets:
ttendances, udit_logs, customers, employees, expense_categories, expenses, invoice_items, invoices, login_attempts, part_stock, parts, password_reset_tokens, payment_allocations, payments, permissions, purchase_items, purchase_payments, purchases, epair_job_labour, epair_job_parts, epair_job_status_history, epair_jobs, ole_permissions, oles, sale_items, sales, sessions, stock_adjustment_items, stock_adjustments, stock_movements, suppliers, user_permission_overrides, user_roles, users, ehicle_types, ehicles.

Primary keys matched for all tables (including composite PKs: ole_permissions(role_id,permission_id), user_roles(user_id,role_id)).

## 3. Missing / extra tables and columns
- Missing tables (in DB but not Prisma): **none**.
- Extra tables (in Prisma but not DB): **none**.
- Missing columns: **none**.
- Extra columns: **none**.

## 4. Data type mismatches
No scalar data type, length, or decimal precision/scale mismatches detected.

| Table | Column/Constraint | Actual MySQL | Prisma | Why it matters | Recommended correction |
|---|---|---|---|---|---|
| (none) | - | - | - | All checked scalar/enum column types, lengths (`VarChar` sizes), and decimals (`Decimal(12,2)`, `Decimal(10,2)`) match. | No action. |

Notes (confirmed matches of interest):
- Money/qty decimals match: `Decimal(12,2)` for amounts/prices/subtotals; `Decimal(10,2)` for quantities (`invoice_items.quantity`, `repair_job_labour.quantity`).
- IDs are `bigint(20)` / `BigInt` with auto_increment where expected.
- Booleans mapped as MySQL `tinyint(1)` match Prisma `Boolean` (confirmed: `customers.is_active`, `employees.is_active`, `parts.is_active`, `suppliers.is_active`, `users.is_active` all `tinyint(1) NOT NULL default 1`).
- Date/datetime types match as declared: `Date @db.Date` <-> MySQL `date` (`expenses.expense_date`, `purchases.purchase_date/due_date`, `invoices.due_date`, `repair_jobs.estimated_completion`); `DateTime @db.DateTime(0)` <-> MySQL `datetime` (`attendances.attendance_date/time_in/time_out`, `invoices.invoice_date`, `payments.payment_date`, `purchase_payments.payment_date`, `sales.sale_date`, `sessions.expires_at`, `password_reset_tokens.expires_at/used_at`, `users.last_login_at`, `stock_adjustments.adjustment_date`); `DateTime @db.Timestamp(0)` <-> MySQL `timestamp` for created/updated/login/reset timestamps.
- Enum column types/values match for all 18 enum columns (value sets and defaults identical). DB stores MySQL ENUM types with same value sets as Prisma enums.

## 5. Nullability / default / timestamp-behavior mismatches

**Nullability and literal defaults:** no mismatches detected for scalar/enum columns (required/nullable, `0.00`, `CURRENT_TIMESTAMP`, enum defaults, `is_active` default 1/true all match).

**Timestamp auto-update behavior mismatches (confirmed):**

| Table | Column/Constraint | Actual MySQL | Prisma | Why it matters | Recommended correction |
|---|---|---|---|---|---|
| `customers` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | DB auto-updates on any row update; Prisma schema does not declare `@updatedAt`. Can cause schema-diff noise and confusion about source of truth. | Medium: pick one strategy. Either add `@updatedAt` (and document DB ON UPDATE) or remove DB ON UPDATE in a planned migration and rely on Prisma/app; apply consistently. |
| `parts` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | Same drift. | Same. |
| `purchases` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | Same drift. | Same. |
| `repair_jobs` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | Same drift. | Same. |
| `suppliers` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | Same drift. | Same. |
| `users` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | Same drift. | Same. |
| `vehicles` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | Same drift. | Same. |
| `attendances` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` (no ON UPDATE) | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | Neither DB nor Prisma auto-updates; `updated_at` stays at creation time unless app sets it. | Medium: if edits are tracked, add `@updatedAt` and/or DB ON UPDATE in a planned migration; ensure app sets it. |
| `employees` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` (no ON UPDATE) | `updated_at DateTime @default(now()) @db.Timestamp(0)` (no `@updatedAt`) | Same as attendances. | Same. |
| `user_permission_overrides` | `updated_at` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` (no ON UPDATE) | `updated_at DateTime @default(now()) @updatedAt @db.Timestamp(0)` | Prisma updates this field on Prisma writes, but raw SQL/other clients will not; DB does not enforce it. | Low/Medium: decide canonical mechanism (DB ON UPDATE vs Prisma-managed). |

Confirmed business-relevant defaults (match, but see Business-rule risks):
- `purchases.purchase_status` default: MySQL `RECEIVED`, Prisma `@default(RECEIVED)`.
- `purchases.payment_status` default: `UNPAID` / `UNPAID`.
- `repair_job_parts.stock_status` default: `REQUESTED` / `REQUESTED`.
- `part_stock.quantity` default `0`; `parts.minimum_stock` default `0`.

## 6. Index and unique constraint mismatches
No missing/extra unique constraints or functional index-column mismatches detected. The items below are **name/explicitness notes** (DB names exist; Prisma does not pin map: names for some).

| Table | Column/Constraint | Actual MySQL | Prisma | Why it matters | Recommended correction |
|---|---|---|---|---|---|
| permissions | unique on permission_key | Unique index permissions_permission_key_key on (permission_key) | permission_key String @unique (no map) | Functionally equivalent today; if Prisma's generated name differs across versions/tooling, prisma migrate diff may report drift. | Low priority: pin the map name in Prisma (@unique(map: "permissions_permission_key_key")) or confirm Prisma generates the same name; verify with prisma migrate diff (read-only) before any migration work. |
| ole_permissions | index on permission_id | Index ole_permissions_permission_id_idx on (permission_id), non-unique | @@index([permission_id]) (no map) | Same as above; lookup performance is present either way. | Low priority: pin map: "role_permissions_permission_id_idx" for explicit alignment. |
| user_permission_overrides | unique on (user_id,permission_id) | Unique index user_permission_overrides_user_id_permission_id_key on (user_id,permission_id) | @@unique([user_id, permission_id]) (no map) | Functionally equivalent; name drift can create noisy migration diffs. | Low priority: pin map name to match DB. |
| user_permission_overrides | index on permission_id | Index user_permission_overrides_permission_id_idx | @@index([permission_id]) (no map) | Functionally equivalent. | Low priority: pin map name. |
| user_permission_overrides | index on changed_by | Index user_permission_overrides_changed_by_idx | @@index([changed_by]) (no map) | Functionally equivalent. | Low priority: pin map name. |

Confirmed index/unique matches (business-critical):
- ttendances: UNIQUE unique_employee_attendance_date on (employee_id,ttendance_date) — matches Prisma @@unique([employee_id, attendance_date], map: "unique_employee_attendance_date"). Also unique ttendance_code, indexes on employee/date/created_by/updated_by present.
- part_stock: UNIQUE unique_part_condition on (part_id,condition_type) — matches. Enforces one row per part+condition.
- stock_movements: indexes idx_stock_part_condition (part_id,condition_type) and idx_stock_reference (eference_type,eference_id) — match.
- All *_code unique keys, primary keys, and expected lookup indexes are present.

## 7. Foreign-key mismatches
Confirmed FK column/reference matches for all 53 DB foreign keys. The items below are rule/name explicitness differences.

| Table | Column/Constraint | Actual MySQL | Prisma | Why it matters | Recommended correction |
|---|---|---|---|---|---|
| user_permission_overrides | FK user_permission_overrides_changed_by_fkey (changed_by -> users.id) | ON UPDATE CASCADE ON DELETE SET NULL (name: user_permission_overrides_changed_by_fkey) | changer users? @relation("permission_override_changed_by", fields:[changed_by], references:[id], onDelete: SetNull) — onUpdate not specified, no map | Prisma default onUpdate for relational DBs is typically Cascade (matches DB behavior), but the schema is implicit. The missing map means Prisma's expected FK name may differ from the DB name, causing migration-diff noise. | **Medium:** make explicit: add onUpdate: Cascade, map: "user_permission_overrides_changed_by_fkey" (after confirming with read-only diff) so schema documents the real rule and name. |
| epair_jobs | FK epair_jobs_customer_fk (customer_id -> customers.id) | ON UPDATE RESTRICT ON DELETE SET NULL | onDelete: SetNull, onUpdate: Restrict, map: "repair_jobs_customer_fk" | Rules match. (Earlier automated token comparison showed SETNULL vs SET NULL formatting only; not a behavioral mismatch.) | No behavioral change. |
| epair_jobs | FK epair_jobs_vehicle_fk (ehicle_id -> ehicles.id) | ON UPDATE RESTRICT ON DELETE SET NULL | onDelete: SetNull, onUpdate: Restrict, map: "repair_jobs_vehicle_fk" | Rules match. | No behavioral change. |
| epair_jobs | FK epair_jobs_mechanic_fk (mechanic_id -> employees.id) | ON UPDATE RESTRICT ON DELETE SET NULL | onDelete: SetNull, onUpdate: Restrict, map: "repair_jobs_mechanic_fk" | Rules match; optional mechanic is preserved while job remains. | No behavioral change. |
| parts | FK parts_supplier_fk (supplier_id -> suppliers.id) | ON UPDATE RESTRICT ON DELETE SET NULL | onDelete: SetNull, onUpdate: Restrict, map: "parts_supplier_fk" | Rules match. | No behavioral change. |

Confirmed FK matches (selected business-critical):
- ttendances.employee_id -> employees.id RESTRICT/RESTRICT (named ttendances_employee_ibfk) — matches.
- ttendances.created_by/updated_by -> users.id RESTRICT/RESTRICT — match.
- purchases.supplier_id -> suppliers.id, purchases.created_by -> users.id RESTRICT/RESTRICT — match.
- purchase_items.purchase_id -> purchases.id, purchase_items.part_id -> parts.id RESTRICT/RESTRICT — match.
- stock_movements.part_id -> parts.id, created_by -> users.id RESTRICT/RESTRICT — match.
- epair_job_parts.repair_job_id -> repair_jobs.id, part_id -> parts.id RESTRICT/RESTRICT — match.
- user_permission_overrides.user_id/permission_id -> users/permissions CASCADE/CASCADE — match.
- ole_permissions.role_id/permission_id -> roles/permissions CASCADE/CASCADE — match.

## 8. Business-rule risks

| Area | Table / Constraint | Actual MySQL | Prisma | Why it matters | Recommended correction |
|---|---|---|---|---|---|
| Purchases / inventory | purchases.purchase_status default | enum('DRAFT','RECEIVED','CANCELLED') default RECEIVED | purchases_purchase_status @default(RECEIVED) | **Confirmed risk.** Rule requires draft purchases not to increase inventory and stock to increase only when actually received. A default of RECEIVED means any code path that creates a purchase without explicitly setting status will be treated as received; if stock-increment logic keys off "received" (or assumes new rows are received), inventory can be inflated accidentally. | **High priority:** change default to DRAFT in a future, carefully planned migration (and align Prisma). Audit purchase-creation code to set status explicitly and to increment stock only on an explicit receive transition. Do not apply schema change without migration planning/data review. |
| Purchases / reference | purchases.invoice_number | archar(100) NULL, no unique constraint | invoice_number String? @db.VarChar(100), no @unique | Duplicate supplier invoice numbers can be entered. May be acceptable if suppliers reuse numbers, but it weakens traceability. | **Medium (business decision):** if supplier invoice numbers should be unique per supplier, add a composite unique (supplier_id,invoice_number) with NULL handling policy; otherwise document as intentionally non-unique. |
| Attendance / one-per-day | ttendances.attendance_date + unique | datetime NOT NULL; UNIQUE (employee_id,ttendance_date) named unique_employee_attendance_date | DateTime @db.DateTime(0); @@unique([employee_id, attendance_date], map:"unique_employee_attendance_date") | The unique constraint exists (good), but because the column is DATETIME, "one per calendar day" is only enforced if the application always stores a normalized time (e.g., midnight). Two rows for same day with different times would be considered different datetimes and would bypass the unique. | **High priority (logic):** ensure application normalizes ttendance_date to a date-only value (00:00:00) on write/query. Consider migrating column to DATE in a planned change; alternatively enforce via app/service layer and/or a generated date column with unique key. Verify existing data for duplicate calendar days before any constraint change. |
| Attendance / FKs | ttendances.employee_id, created_by, updated_by | FKs to employees.id and users.id all RESTRICT/RESTRICT | Same (onDelete: Restrict, onUpdate: Restrict) | Correct: prevents orphan attendance rows and preserves audit trail. | No action. |
| Inventory separation | part_stock.condition_type, unique | enum('BRAND_NEW','RECONDITIONED') NOT NULL; UNIQUE (part_id,condition_type) | matching enum + @@unique([part_id, condition_type]) | **Confirmed good:** DB enforces one stock row per part/condition, keeping BRAND_NEW and RECONDITIONED separate. | No action. |
| Inventory separation (movements/adjustments) | stock_movements.condition_type, stock_adjustment_items.condition_type, purchase_items.condition_type, epair_job_parts.condition_type, sale_items.condition_type | All enums ('BRAND_NEW','RECONDITIONED') NOT NULL | Matching Prisma enums | Condition is required everywhere it matters; prevents mixing conditions. | No action. |
| Stock adjustments consistency | stock_adjustments / stock_adjustment_items / stock_movements | Adjustment items store previous/new qty and INCREASE/DECREASE; movements store signed quantity_change + previous/new + reference. No DB check constraints visible. | Matching fields | Schema supports auditability, but consistency (new = previous ± qty, movement matches adjustment, stock row updated atomically) depends on application transactions. No DB-level CHECK enforces arithmetic. | **Medium:** ensure adjustment application uses a DB transaction, row locks on part_stock, writes stock_adjustment_items + stock_movements + updates part_stock atomically. Consider DB CHECK constraints for non-negative quantities in a future migration. |
| Stock movements integrity | stock_movements.movement_type | enum includes PURCHASE, SALE, REPAIR_ISSUE, REPAIR_RETURN, ADJUSTMENT_IN, ADJUSTMENT_OUT, PURCHASE_RETURN, SALE_RETURN | Same | Covers required flows. But no DB constraint ties movement_type to eference_type. | **Low/Medium:** enforce reference-type/movement-type pairing in service layer; optionally add CHECK constraints later. |
| Repair job parts stock flow | epair_job_parts.stock_status default | enum('REQUESTED','ISSUED','RETURNED') default REQUESTED | @default(REQUESTED) | **Confirmed good default:** new parts start as REQUESTED, so they should not reduce stock until explicitly issued. | No schema action. Application must only decrement stock on transition to ISSUED and increment on RETURNED (idempotently). |
| Repair job relations | epair_jobs.customer_id/vehicle_id/mechanic_id | nullable FKs with ON DELETE SET NULL | optional relations with SetNull | Jobs survive deletion of linked records, but can become orphaned contextually. | Acceptable if intended; ensure UI/queries handle null customer/vehicle/mechanic. |
| RBAC | oles table data | Roles present: Administrator, Manager, Cashier, Mechanic, Storekeeper (5 rows) | oles model supports these; no enum constraint | Required roles exist in DB. No DB constraint prevents renaming/deleting them. | **Medium:** protect required role names in admin UI and seed/migration logic; consider application-level guard. |
| RBAC relations | user_roles, ole_permissions, user_permission_overrides, permissions | Composite PKs/FKs present; cascade rules for role/permission joins and overrides are CASCADE; changed_by SET NULL | Matching models/relations | Structure supports RBAC and per-user allow/deny overrides. | No action; see FK/index name notes above. |

## 9. Confirmed issues versus unverified concerns

### Confirmed (evidence from live MySQL + Prisma)
1. **purchases.purchase_status defaults to RECEIVED in both DB and Prisma** — conflicts with the stated draft-must-not-affect-inventory rule unless every create path overrides it.
2. **ttendances.attendance_date is DATETIME with a unique on (employee_id,ttendance_date)** — enforces uniqueness per exact datetime value, not per calendar day.
3. **user_permission_overrides.changed_by FK is implicit in Prisma for onUpdate/map** while DB defines ON UPDATE CASCADE ON DELETE SET NULL named user_permission_overrides_changed_by_fkey. Behavior is likely equivalent (Prisma default onUpdate=Cascade) but schema is not explicit.
4. **updated_at behavior drift:** DB has ON UPDATE CURRENT_TIMESTAMP for customers, parts, purchases, epair_jobs, suppliers, users, ehicles; Prisma has no @updatedAt for these. Conversely user_permission_overrides.updated_at has Prisma @updatedAt but DB has no ON UPDATE CURRENT_TIMESTAMP. employees.updated_at and ttendances.updated_at have neither DB ON UPDATE nor Prisma @updatedAt (only default now).
5. **No missing/extra tables or columns; scalar types/nullability/defaults/PKs/unique/composite indexes/FKs align** (except notes above).

### Unverified / requires application-code or data review
- Whether purchase creation code always sets status explicitly to DRAFT and only increments stock on receive transition.
- Whether attendance creation normalizes ttendance_date to midnight/calendar-date.
- Whether repair-part ISSUE/RETURN transitions are transactional and idempotent (schema allows correct flow but cannot prove it).
- Whether stock adjustments/movements are written atomically with part_stock updates.
- Whether duplicate calendar-day attendance rows already exist with different times (data check not performed; read-only query would be needed and was not run).
- Whether supplier invoice numbers must be unique (business decision).

## 10. Recommended fixes (priority order)
1. **[High] Fix purchase default/status flow (plan only).** Change purchases.purchase_status default from RECEIVED to DRAFT in Prisma and a planned migration; audit code paths so stock increases only on explicit receive. *Do not apply in this task.*
2. **[High] Enforce one-attendance-per-calendar-day semantically.** Normalize ttendance_date to date-only in application logic now; plan migration to DATE (or add a generated calendar-date column + unique constraint) after data verification.
3. **[Medium] Make user_permission_overrides.changed_by FK explicit in Prisma.** Add onUpdate: Cascade and map: "user_permission_overrides_changed_by_fkey" to match DB and avoid diff noise.
4. **[Medium] Reconcile updated_at strategy.** Decide one strategy: DB ON UPDATE CURRENT_TIMESTAMP (and reflect in Prisma where supported/expected) or Prisma @updatedAt/app-managed consistently. Current mixed approach can cause confusing diffs and inconsistent timestamps (notably employees/ttendances never auto-update).
5. **[Medium] Pin index/unique map names in Prisma for RBAC tables.** Add explicit map: for permissions.permission_key, ole_permissions.permission_id index, and the three user_permission_overrides indexes/unique to lock names to existing DB.
6. **[Medium] Add transactional/consistency guards in application logic.** For stock receive/issue/return/adjustment: transaction + row lock + movement record + stock row update. Consider DB CHECKs (quantity >= 0, adjustment arithmetic) in a future migration.
7. **[Low] Decide on supplier invoice uniqueness.** If needed, plan composite unique (supplier_id, invoice_number) with NULL policy.
8. **[Low] Add defensive DB constraints where appropriate.** E.g., non-negative stock/amount checks, movement/reference pairing checks (after validating existing data).

## Explicit confirmation
- No source files were modified.
- No Prisma schema files were modified.
- No migrations were run.
- No prisma db push, prisma db pull, migrate reset, migrate dev, migrate deploy, seed, truncate, delete, or update commands were run.
- No database records, tables, columns, indexes, or constraints were changed.
- The only file created is this report: GARAGE_POS_SCHEMA_COMPARISON.md.
