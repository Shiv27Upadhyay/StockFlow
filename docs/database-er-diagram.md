# StockFlow — Entity-Relationship Diagram

This diagram reflects all **28 implemented Prisma models** in [schema.prisma](../prisma/schema.prisma) (27 approved V1+V2 core tables + `refresh_tokens` for revocable JWT sessions).

```mermaid
erDiagram
    roles ||--o{ users : "assigns role"
    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "granted to"
    users ||--o{ refresh_tokens : "holds sessions"
    refresh_tokens o|--o| refresh_tokens : "rotates to"
    users ||--o{ user_outlet_assignments : "assigned user"
    users ||--o{ user_outlet_assignments : "assigned by"
    outlets ||--o{ user_outlet_assignments : "has members"

    ingredient_categories ||--o{ ingredients : "classifies"
    ingredients ||--o{ ingredient_cost_history : "tracks cost"
    outlets ||--o{ ingredient_cost_history : "optional override"
    users ||--o{ ingredient_cost_history : "changed by"

    outlets ||--o{ outlet_ingredient_settings : "configures"
    ingredients ||--o{ outlet_ingredient_settings : "overridden at"
    users ||--o{ outlet_ingredient_settings : "updated by"

    suppliers ||--o{ ingredient_suppliers : "supplies"
    ingredients ||--o{ ingredient_suppliers : "sourced from"

    outlets ||--o{ outlet_stock_balances : "holds"
    ingredients ||--o{ outlet_stock_balances : "balanced for"

    outlets ||--o{ daily_inventory_logs : "logs daily"
    ingredients ||--o{ daily_inventory_logs : "tracked daily"
    users ||--o{ daily_inventory_logs : "recorded by"
    users ||--o{ daily_inventory_logs : "edit approved by"

    outlets ||--o{ stock_adjustments : "adjusts at"
    ingredients ||--o{ stock_adjustments : "adjusted item"
    users ||--o{ stock_adjustments : "created/approved by"

    outlets ||--o{ stock_movements : "moves at"
    ingredients ||--o{ stock_movements : "moves item"
    daily_inventory_logs ||--o{ stock_movements : "consumption/opening"
    stock_adjustments ||--o{ stock_movements : "adjustment delta"
    goods_receipts ||--o{ stock_movements : "receipt delta"
    stock_transfers ||--o{ stock_movements : "transfer delta"
    stock_movements o|--o{ stock_movements : "reversal of"
    users ||--o{ stock_movements : "posted by"

    waste_reasons ||--o{ food_waste_events : "categorizes"
    outlets ||--o{ food_waste_events : "wastes at"
    ingredients ||--o{ food_waste_events : "wasted item"
    daily_inventory_logs ||--o{ food_waste_events : "reconciles against"
    food_waste_events o|--o| food_waste_events : "replaces voided"
    users ||--o{ food_waste_events : "reported/voided by"

    outlets ||--o{ purchase_orders : "orders for"
    suppliers ||--o{ purchase_orders : "receives PO"
    users ||--o{ purchase_orders : "created/approved by"
    purchase_orders ||--|{ purchase_order_items : "contains"
    ingredients ||--o{ purchase_order_items : "ordered as"
    purchase_orders ||--o{ goods_receipts : "fulfilled by"
    outlets ||--o{ goods_receipts : "received at"
    suppliers ||--o{ goods_receipts : "delivered by"
    users ||--o{ goods_receipts : "received by"
    goods_receipts ||--|{ goods_receipt_items : "receives"
    purchase_order_items ||--o{ goods_receipt_items : "fulfills line"
    ingredients ||--o{ goods_receipt_items : "received item"

    outlets ||--o{ stock_transfers : "source outlet"
    outlets ||--o{ stock_transfers : "destination outlet"
    users ||--o{ stock_transfers : "req/app/disp/recv"
    stock_transfers ||--|{ stock_transfer_items : "transfers"
    ingredients ||--o{ stock_transfer_items : "transferred item"
    stock_transfers ||--|{ stock_transfer_status_history : "logs status"
    users ||--o{ stock_transfer_status_history : "changed by"

    users ||--o{ audit_logs : "performs"
    outlets ||--o{ audit_logs : "scoped outlet"
    users ||--o{ notifications : "receives"
    outlets ||--o{ notifications : "scoped alert"
```

## Key Relationship Notes

- **Unique daily inventory key:** `daily_inventory_logs` enforces `UNIQUE (log_date, outlet_id, ingredient_id)` so duplicate daily entries cannot exist in PostgreSQL.
- **Typed ledger links:** `stock_movements` uses typed nullable FKs (`daily_inventory_log_id`, `adjustment_id`, `goods_receipt_id`, `stock_transfer_id`, `reversal_of_id`) rather than an untyped polymorphic UUID, preserving strict referential integrity.
- **Waste correction chain:** `food_waste_events.replaces_waste_event_id` links corrected entries to voided predecessors without deleting historical records.
- **No double deduction:** `food_waste_events` reconciles against `daily_inventory_logs` and does **not** emit a separate balance-deducting `stock_movements` row.
