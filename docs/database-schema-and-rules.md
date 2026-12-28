# StockFlow — Database Business Rules & SQL Constraints

This document captures the operational rules, consistency guarantees, and **raw PostgreSQL migration constraints** that complement [schema.prisma](../prisma/schema.prisma).

> **Note:** No database migrations have been created or applied yet. When the first Prisma migration is generated (`prisma migrate dev --create-only`), append the SQL `CHECK` constraints in Section 4 before applying it.

---

## 1. Inventory Calculation Rules (Excel Parity)

Waste is **part of total stock usage**, NOT an additional stock deduction.

```text
total_available_qty    = opening_stock + received_qty + transfer_in_qty - transfer_out_qty + adjustment_qty
total_used_qty         = total_available_qty - closing_stock
waste_qty              = SUM(food_waste_events.wasted_qty) where is_voided = false and (waste_date, outlet_id, ingredient_id) matches
normal_consumption_qty = total_used_qty - waste_qty
```

Status precedence on `daily_inventory_logs.status`:
1. `closing_stock > total_available_qty` → `CHECK_CLOSING_GT_AVAIL`
2. `normal_consumption_qty < 0` (`waste_qty > total_used_qty`) → `CHECK_WASTE_GT_USED`
3. `closing_stock <= reorder_level_snapshot` → `LOW_STOCK`
4. Otherwise → `OK`

Effective reorder level:
```text
COALESCE(outlet_ingredient_settings.reorder_level, ingredients.default_reorder_level)
```

---

## 2. Stock Ledger & Balance Consistency (No Double Deduction)

- **`stock_movements` is append-only** and records **every real balance delta** (`quantity_delta != 0`, `balance_after = balance_before + quantity_delta`).
- **`food_waste_events` does NOT post a separate deduction to `outlet_stock_balances`.** Because waste is already reflected inside the day's physical `closing_stock` and therefore `total_used_qty`, only `CONSUMPTION` (from daily closing reconciliation), `OPENING`, `PURCHASE_RECEIPT`, `TRANSFER_IN`, `TRANSFER_OUT`, `ADJUSTMENT_POS`, `ADJUSTMENT_NEG`, and `CORRECTION_REVERSAL` change `on_hand_qty`.
- All stock-mutating operations run inside `prisma.$transaction` with `SELECT ... FOR UPDATE` on `outlet_stock_balances` ordered by `(outlet_id, ingredient_id)` to prevent deadlocks.
- Any transaction that would push `on_hand_qty < 0` or `balance_after < 0` is **rejected** both in the service layer and by PostgreSQL `CHECK` constraints.
- Corrections to historical `stock_movements` are posted as `CORRECTION_REVERSAL` referencing `reversal_of_id` rather than updating or deleting existing rows.

---

## 3. Historical Records, Edit Windows & Integrity

- **Cost snapshots:** `daily_inventory_logs`, `food_waste_events`, `stock_movements`, `stock_adjustments`, `goods_receipt_items`, and `stock_transfer_items` freeze `unit_snapshot` and `unit_cost_snapshot`. Updating `ingredients.current_unit_cost` appends a new `ingredient_cost_history` row (closing the previous `effective_to`) and never alters past reports.
- **Waste correction history:** Wrong waste entries are marked `is_voided = true` with `void_reason`, `voided_by_id`, and `voided_at`. Replacement entries link back via `replaces_waste_event_id`.
- **Daily log 24-hour edit policy (confirmed V1 rule):**
  - Assigned `OUTLET_MANAGER` users may edit a `daily_inventory_logs` row for **24 hours after `created_at`** (provided `locked_at IS NULL`), incrementing `revision` and writing an `audit_logs` entry.
  - **After 24 hours** (or if manually locked early via `locked_at`), edits require **`CENTRAL_ADMIN` approval**, recorded in `edit_approved_by_id` and `edit_approved_at`.
  - **Enforcement boundary:** Prisma ORM does **not** enforce time-window authorization. This 24-hour rule must be enforced explicitly in backend Express authorization/service middleware (`now() - log.createdAt <= 24h`) inside the update transaction.
- **No over-receipt policy (confirmed V1 rule):**
  - Over-receipt against a purchase order is **strictly prohibited in V1**. Cumulative accepted quantity (`purchase_order_items.received_qty`) can never exceed `ordered_qty`.
  - To accept additional delivered quantities beyond `ordered_qty`, an authorized user must **amend the purchase order first** (updating `ordered_qty`, `line_total`, `subtotal_amount`/`total_amount`, and recording an `audit_logs` entry) before posting the goods receipt.
  - Rejected quantities (`goods_receipt_items.rejected_qty`) do **not** increment `purchase_order_items.received_qty`, so rejected goods do not prematurely close a PO line.
- **Unit lock:** `ingredients.base_unit` must not be modified once any `daily_inventory_logs` or `stock_movements` row references the ingredient.
- **Audit logs:** `audit_logs` is append-only (no update/delete API endpoints) with `old_values`/`new_values` JSONB snapshots, `request_id`, and `actor_user_id`.
- **Auth sessions:** `refresh_tokens` stores only hashed tokens (`token_hash`), tracks rotation chains (`family_id`, `replaced_by_token_id`), and supports instant revocation (`revoked_at`, `revoked_reason`) on logout or token reuse detection.

---

## 4. Raw SQL Constraints Required in the First Migration

Prisma ORM 6 does not natively declare `CHECK` constraints in `schema.prisma`. Add the following SQL statements to the initial migration file:

```sql
-- Master data non-negativity
ALTER TABLE ingredients
  ADD CONSTRAINT chk_ingredients_cost_nonneg CHECK (current_unit_cost >= 0),
  ADD CONSTRAINT chk_ingredients_reorder_nonneg CHECK (default_reorder_level >= 0),
  ADD CONSTRAINT chk_ingredients_shelf_life_pos CHECK (shelf_life_days IS NULL OR shelf_life_days > 0);

ALTER TABLE outlet_ingredient_settings
  ADD CONSTRAINT chk_ois_reorder_nonneg CHECK (reorder_level >= 0),
  ADD CONSTRAINT chk_ois_par_ge_reorder CHECK (par_level IS NULL OR par_level >= reorder_level),
  ADD CONSTRAINT chk_ois_max_ge_reorder CHECK (max_stock_level IS NULL OR max_stock_level >= reorder_level);

ALTER TABLE ingredient_cost_history
  ADD CONSTRAINT chk_ich_cost_nonneg CHECK (unit_cost >= 0),
  ADD CONSTRAINT chk_ich_window_valid CHECK (effective_to IS NULL OR effective_to >= effective_from);

ALTER TABLE suppliers
  ADD CONSTRAINT chk_suppliers_terms_nonneg CHECK (payment_terms_days IS NULL OR payment_terms_days >= 0),
  ADD CONSTRAINT chk_suppliers_lead_nonneg CHECK (lead_time_days IS NULL OR lead_time_days >= 0);

ALTER TABLE ingredient_suppliers
  ADD CONSTRAINT chk_ing_sup_cost_nonneg CHECK (quoted_unit_cost IS NULL OR quoted_unit_cost >= 0),
  ADD CONSTRAINT chk_ing_sup_moq_pos CHECK (min_order_qty IS NULL OR min_order_qty > 0),
  ADD CONSTRAINT chk_ing_sup_lead_nonneg CHECK (lead_time_days IS NULL OR lead_time_days >= 0);

-- Stock balances: strictly prevent negative stock and over-reservation
ALTER TABLE outlet_stock_balances
  ADD CONSTRAINT chk_balance_on_hand_nonneg CHECK (on_hand_qty >= 0),
  ADD CONSTRAINT chk_balance_reserved_nonneg CHECK (reserved_qty >= 0),
  ADD CONSTRAINT chk_balance_reserved_le_on_hand CHECK (reserved_qty <= on_hand_qty);

-- Daily inventory logs
ALTER TABLE daily_inventory_logs
  ADD CONSTRAINT chk_daily_inv_opening_nonneg CHECK (opening_stock >= 0),
  ADD CONSTRAINT chk_daily_inv_received_nonneg CHECK (received_qty >= 0),
  ADD CONSTRAINT chk_daily_inv_transfer_in_nonneg CHECK (transfer_in_qty >= 0),
  ADD CONSTRAINT chk_daily_inv_transfer_out_nonneg CHECK (transfer_out_qty >= 0),
  ADD CONSTRAINT chk_daily_inv_closing_nonneg CHECK (closing_stock >= 0),
  ADD CONSTRAINT chk_daily_inv_waste_nonneg CHECK (waste_qty >= 0),
  ADD CONSTRAINT chk_daily_inv_reorder_nonneg CHECK (reorder_level_snapshot >= 0),
  ADD CONSTRAINT chk_daily_inv_cost_nonneg CHECK (unit_cost_snapshot >= 0),
  ADD CONSTRAINT chk_daily_inv_revision_pos CHECK (revision >= 1),
  ADD CONSTRAINT chk_daily_inv_edit_approval_pair CHECK (
    (edit_approved_by_id IS NULL AND edit_approved_at IS NULL) OR
    (edit_approved_by_id IS NOT NULL AND edit_approved_at IS NOT NULL)
  );

-- Stock adjustments & movements
ALTER TABLE stock_adjustments
  ADD CONSTRAINT chk_stock_adj_delta_nonzero CHECK (quantity_delta <> 0),
  ADD CONSTRAINT chk_stock_adj_cost_nonneg CHECK (unit_cost_snapshot >= 0);

ALTER TABLE stock_movements
  ADD CONSTRAINT chk_mov_delta_nonzero CHECK (quantity_delta <> 0),
  ADD CONSTRAINT chk_mov_cost_nonneg CHECK (unit_cost_snapshot >= 0),
  ADD CONSTRAINT chk_mov_total_cost_nonneg CHECK (total_cost_snapshot >= 0),
  ADD CONSTRAINT chk_mov_balance_before_nonneg CHECK (balance_before >= 0),
  ADD CONSTRAINT chk_mov_balance_after_nonneg CHECK (balance_after >= 0),
  ADD CONSTRAINT chk_mov_balance_math CHECK (balance_after = balance_before + quantity_delta),
  ADD CONSTRAINT chk_mov_max_one_source CHECK (
    (CASE WHEN daily_inventory_log_id IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN adjustment_id IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN goods_receipt_id IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN stock_transfer_id IS NOT NULL THEN 1 ELSE 0 END) <= 1
  );

-- Food waste events
ALTER TABLE food_waste_events
  ADD CONSTRAINT chk_waste_qty_pos CHECK (wasted_qty > 0),
  ADD CONSTRAINT chk_waste_cost_nonneg CHECK (unit_cost_snapshot >= 0),
  ADD CONSTRAINT chk_waste_est_cost_nonneg CHECK (estimated_cost >= 0),
  ADD CONSTRAINT chk_waste_void_reason_req CHECK (NOT is_voided OR (void_reason IS NOT NULL AND length(trim(void_reason)) > 0)),
  ADD CONSTRAINT chk_waste_voided_at_req CHECK (NOT is_voided OR voided_at IS NOT NULL);

-- Purchase orders & partial goods receiving
ALTER TABLE purchase_orders
  ADD CONSTRAINT chk_po_subtotal_nonneg CHECK (subtotal_amount >= 0),
  ADD CONSTRAINT chk_po_tax_nonneg CHECK (tax_amount >= 0),
  ADD CONSTRAINT chk_po_total_nonneg CHECK (total_amount >= 0),
  ADD CONSTRAINT chk_po_expected_ge_order CHECK (expected_date IS NULL OR expected_date >= order_date);

ALTER TABLE purchase_order_items
  ADD CONSTRAINT chk_poi_ordered_pos CHECK (ordered_qty > 0),
  ADD CONSTRAINT chk_poi_received_nonneg CHECK (received_qty >= 0),
  ADD CONSTRAINT chk_poi_received_le_ordered CHECK (received_qty <= ordered_qty),
  ADD CONSTRAINT chk_poi_cost_nonneg CHECK (unit_cost >= 0),
  ADD CONSTRAINT chk_poi_total_nonneg CHECK (line_total >= 0);

ALTER TABLE goods_receipt_items
  ADD CONSTRAINT chk_grni_received_pos CHECK (received_qty > 0),
  ADD CONSTRAINT chk_grni_rejected_nonneg CHECK (rejected_qty >= 0),
  ADD CONSTRAINT chk_grni_accepted_nonneg CHECK (accepted_qty >= 0),
  ADD CONSTRAINT chk_grni_rejected_le_received CHECK (rejected_qty <= received_qty),
  ADD CONSTRAINT chk_grni_accepted_math CHECK (accepted_qty = received_qty - rejected_qty),
  ADD CONSTRAINT chk_grni_cost_nonneg CHECK (unit_cost_snapshot >= 0);

-- Inter-outlet transfers & partial dispatch/receipt
ALTER TABLE stock_transfers
  ADD CONSTRAINT chk_trf_distinct_outlets CHECK (source_outlet_id <> destination_outlet_id);

ALTER TABLE stock_transfer_items
  ADD CONSTRAINT chk_trfi_requested_pos CHECK (requested_qty > 0),
  ADD CONSTRAINT chk_trfi_approved_nonneg CHECK (approved_qty IS NULL OR approved_qty >= 0),
  ADD CONSTRAINT chk_trfi_dispatched_nonneg CHECK (dispatched_qty >= 0),
  ADD CONSTRAINT chk_trfi_received_nonneg CHECK (received_qty >= 0),
  ADD CONSTRAINT chk_trfi_damaged_nonneg CHECK (damaged_qty >= 0),
  ADD CONSTRAINT chk_trfi_disp_le_approved CHECK (dispatched_qty <= COALESCE(approved_qty, requested_qty)),
  ADD CONSTRAINT chk_trfi_recv_plus_dmg_le_disp CHECK (received_qty + damaged_qty <= dispatched_qty),
  ADD CONSTRAINT chk_trfi_cost_nonneg CHECK (unit_cost_snapshot >= 0);
```

### Additional SQL Constraints to Consider at Migration Time
- **One active network-wide cost per ingredient:** Partial unique index `CREATE UNIQUE INDEX uq_ich_active_global ON ingredient_cost_history (ingredient_id) WHERE outlet_id IS NULL AND effective_to IS NULL;` (and similarly for non-null `outlet_id`).
- **Immutability triggers (optional hardening):** `BEFORE UPDATE OR DELETE` trigger blocking modifications on `audit_logs`, `stock_movements`, and `stock_transfer_status_history`.
- **PO amendment audit:** When a PO is amended to increase `ordered_qty`, enforce the amendment in a dedicated service transaction that logs old/new values in `audit_logs` before any subsequent GRN is posted (never relax `chk_poi_received_le_ordered` in V1).
