-- CreateEnum
CREATE TYPE "MeasurementUnit" AS ENUM ('KG', 'G', 'L', 'ML', 'PCS', 'PACK');

-- CreateEnum
CREATE TYPE "InventoryLogStatus" AS ENUM ('OK', 'LOW_STOCK', 'CHECK_CLOSING_GT_AVAIL', 'CHECK_WASTE_GT_USED', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('OPENING', 'PURCHASE_RECEIPT', 'TRANSFER_IN', 'TRANSFER_OUT', 'ADJUSTMENT_POS', 'ADJUSTMENT_NEG', 'CONSUMPTION', 'CORRECTION_REVERSAL');

-- CreateEnum
CREATE TYPE "AdjustmentType" AS ENUM ('PHYSICAL_COUNT', 'SHRINKAGE', 'DATA_CORRECTION', 'OPENING_CORRECTION', 'SPILLAGE_UNLOGGED');

-- CreateEnum
CREATE TYPE "WasteReconciliationStatus" AS ENUM ('PENDING', 'MATCHED', 'NO_INVENTORY_ROW', 'CHECK_WASTE_GT_USED');

-- CreateEnum
CREATE TYPE "CostSource" AS ENUM ('MANUAL', 'PURCHASE_RECEIPT', 'IMPORT', 'SEED');

-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "GoodsReceiptStatus" AS ENUM ('POSTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('DRAFT', 'REQUESTED', 'APPROVED', 'REJECTED', 'DISPATCHED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('LOW_STOCK', 'WASTE_RECONCILIATION', 'PO_APPROVAL', 'PO_RECEIVED', 'TRANSFER_REQUESTED', 'TRANSFER_APPROVED', 'TRANSFER_DISPATCHED', 'TRANSFER_RECEIVED', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NotificationSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'DEACTIVATE', 'LOGIN', 'LOGOUT', 'TOKEN_REFRESH', 'TOKEN_REVOKE', 'APPROVE', 'REJECT', 'DISPATCH', 'RECEIVE', 'RECONCILE', 'ADJUST', 'REVERSE', 'VOID');

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "is_global_scope" BOOLEAN NOT NULL DEFAULT false,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "module" VARCHAR(40) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "employee_code" VARCHAR(24),
    "full_name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(24),
    "password_hash" VARCHAR(255) NOT NULL,
    "role_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "family_id" UUID NOT NULL,
    "replaced_by_token_id" UUID,
    "device_info" VARCHAR(255),
    "ip_address" VARCHAR(64),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "revoked_reason" VARCHAR(120),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_outlet_assignments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "outlet_id" UUID NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "assigned_by_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_outlet_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outlets" (
    "id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "city_zone" VARCHAR(80) NOT NULL,
    "address" TEXT,
    "manager_name" VARCHAR(120),
    "contact_info" VARCHAR(120),
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "outlets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredient_categories" (
    "id" UUID NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "ingredient_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredients" (
    "id" UUID NOT NULL,
    "code" VARCHAR(24) NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "category_id" UUID NOT NULL,
    "base_unit" "MeasurementUnit" NOT NULL,
    "current_unit_cost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "default_reorder_level" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "shelf_life_days" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "ingredients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outlet_ingredient_settings" (
    "id" UUID NOT NULL,
    "outlet_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "reorder_level" DECIMAL(12,3) NOT NULL,
    "par_level" DECIMAL(12,3),
    "max_stock_level" DECIMAL(12,3),
    "is_tracked" BOOLEAN NOT NULL DEFAULT true,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "outlet_ingredient_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredient_cost_history" (
    "id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "outlet_id" UUID,
    "unit_cost" DECIMAL(12,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "effective_from" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMPTZ(3),
    "source" "CostSource" NOT NULL DEFAULT 'MANUAL',
    "reason" TEXT,
    "changed_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ingredient_cost_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" UUID NOT NULL,
    "code" VARCHAR(24) NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "contact_person" VARCHAR(120),
    "phone" VARCHAR(30),
    "email" VARCHAR(160),
    "address" TEXT,
    "gst_number" VARCHAR(30),
    "payment_terms_days" INTEGER,
    "lead_time_days" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredient_suppliers" (
    "id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "supplier_sku" VARCHAR(60),
    "quoted_unit_cost" DECIMAL(12,2),
    "min_order_qty" DECIMAL(12,3),
    "lead_time_days" INTEGER,
    "is_preferred" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ingredient_suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outlet_stock_balances" (
    "id" UUID NOT NULL,
    "outlet_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "on_hand_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "reserved_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "last_movement_at" TIMESTAMPTZ(3),
    "last_log_date" DATE,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "outlet_stock_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_inventory_logs" (
    "id" UUID NOT NULL,
    "record_code" VARCHAR(24) NOT NULL,
    "log_date" DATE NOT NULL,
    "outlet_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "unit_snapshot" "MeasurementUnit" NOT NULL,
    "opening_stock" DECIMAL(12,3) NOT NULL,
    "received_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "transfer_in_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "transfer_out_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "adjustment_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "total_available_qty" DECIMAL(12,3) NOT NULL,
    "closing_stock" DECIMAL(12,3) NOT NULL,
    "total_used_qty" DECIMAL(12,3) NOT NULL,
    "waste_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "normal_consumption_qty" DECIMAL(12,3) NOT NULL,
    "reorder_level_snapshot" DECIMAL(12,3) NOT NULL,
    "unit_cost_snapshot" DECIMAL(12,2) NOT NULL,
    "status" "InventoryLogStatus" NOT NULL DEFAULT 'OK',
    "notes" TEXT,
    "recorded_by_id" UUID,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "locked_at" TIMESTAMPTZ(3),
    "edit_approved_by_id" UUID,
    "edit_approved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "daily_inventory_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_adjustments" (
    "id" UUID NOT NULL,
    "adjustment_code" VARCHAR(24) NOT NULL,
    "outlet_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "adjustment_date" DATE NOT NULL,
    "adjustment_type" "AdjustmentType" NOT NULL,
    "quantity_delta" DECIMAL(12,3) NOT NULL,
    "unit_snapshot" "MeasurementUnit" NOT NULL,
    "unit_cost_snapshot" DECIMAL(12,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "created_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" UUID NOT NULL,
    "movement_code" VARCHAR(28) NOT NULL,
    "outlet_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "movement_type" "MovementType" NOT NULL,
    "movement_date" DATE NOT NULL,
    "quantity_delta" DECIMAL(12,3) NOT NULL,
    "unit_snapshot" "MeasurementUnit" NOT NULL,
    "unit_cost_snapshot" DECIMAL(12,2) NOT NULL,
    "total_cost_snapshot" DECIMAL(14,2) NOT NULL,
    "balance_before" DECIMAL(12,3) NOT NULL,
    "balance_after" DECIMAL(12,3) NOT NULL,
    "daily_inventory_log_id" UUID,
    "adjustment_id" UUID,
    "goods_receipt_id" UUID,
    "stock_transfer_id" UUID,
    "reversal_of_id" UUID,
    "notes" TEXT,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_reasons" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "waste_reasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_waste_events" (
    "id" UUID NOT NULL,
    "waste_code" VARCHAR(24) NOT NULL,
    "waste_date" DATE NOT NULL,
    "outlet_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "waste_reason_id" UUID NOT NULL,
    "daily_inventory_log_id" UUID,
    "wasted_qty" DECIMAL(12,3) NOT NULL,
    "unit_snapshot" "MeasurementUnit" NOT NULL,
    "unit_cost_snapshot" DECIMAL(12,2) NOT NULL,
    "estimated_cost" DECIMAL(14,2) NOT NULL,
    "reconciliation_status" "WasteReconciliationStatus" NOT NULL DEFAULT 'PENDING',
    "reported_by_id" UUID,
    "reported_by_name" VARCHAR(120) NOT NULL,
    "notes" TEXT,
    "is_voided" BOOLEAN NOT NULL DEFAULT false,
    "void_reason" TEXT,
    "voided_by_id" UUID,
    "voided_at" TIMESTAMPTZ(3),
    "replaces_waste_event_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "food_waste_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" UUID NOT NULL,
    "po_number" VARCHAR(30) NOT NULL,
    "outlet_id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "order_date" DATE NOT NULL,
    "expected_date" DATE,
    "subtotal_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "notes" TEXT,
    "created_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_items" (
    "id" UUID NOT NULL,
    "purchase_order_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "unit_snapshot" "MeasurementUnit" NOT NULL,
    "ordered_qty" DECIMAL(12,3) NOT NULL,
    "received_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(12,2) NOT NULL,
    "line_total" DECIMAL(14,2) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_receipts" (
    "id" UUID NOT NULL,
    "grn_number" VARCHAR(30) NOT NULL,
    "purchase_order_id" UUID,
    "outlet_id" UUID NOT NULL,
    "supplier_id" UUID,
    "received_date" DATE NOT NULL,
    "invoice_number" VARCHAR(60),
    "status" "GoodsReceiptStatus" NOT NULL DEFAULT 'POSTED',
    "received_by_id" UUID NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "goods_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_receipt_items" (
    "id" UUID NOT NULL,
    "goods_receipt_id" UUID NOT NULL,
    "purchase_order_item_id" UUID,
    "ingredient_id" UUID NOT NULL,
    "unit_snapshot" "MeasurementUnit" NOT NULL,
    "received_qty" DECIMAL(12,3) NOT NULL,
    "rejected_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "accepted_qty" DECIMAL(12,3) NOT NULL,
    "unit_cost_snapshot" DECIMAL(12,2) NOT NULL,
    "batch_code" VARCHAR(60),
    "expiry_date" DATE,
    "notes" TEXT,

    CONSTRAINT "goods_receipt_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" UUID NOT NULL,
    "transfer_number" VARCHAR(30) NOT NULL,
    "source_outlet_id" UUID NOT NULL,
    "destination_outlet_id" UUID NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'DRAFT',
    "request_date" DATE NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "dispatched_by_id" UUID,
    "dispatched_at" TIMESTAMPTZ(3),
    "received_by_id" UUID,
    "received_at" TIMESTAMPTZ(3),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfer_items" (
    "id" UUID NOT NULL,
    "stock_transfer_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "unit_snapshot" "MeasurementUnit" NOT NULL,
    "requested_qty" DECIMAL(12,3) NOT NULL,
    "approved_qty" DECIMAL(12,3),
    "dispatched_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "received_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "damaged_qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "unit_cost_snapshot" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "stock_transfer_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfer_status_history" (
    "id" UUID NOT NULL,
    "stock_transfer_id" UUID NOT NULL,
    "from_status" "TransferStatus",
    "to_status" "TransferStatus" NOT NULL,
    "changed_by_id" UUID NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_transfer_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "outlet_id" UUID,
    "action" "AuditAction" NOT NULL,
    "entity_type" VARCHAR(60) NOT NULL,
    "entity_id" UUID,
    "old_values" JSONB,
    "new_values" JSONB,
    "ip_address" VARCHAR(64),
    "user_agent" VARCHAR(255),
    "request_id" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "outlet_id" UUID,
    "type" "NotificationType" NOT NULL,
    "severity" "NotificationSeverity" NOT NULL DEFAULT 'INFO',
    "title" VARCHAR(160) NOT NULL,
    "message" TEXT NOT NULL,
    "entity_type" VARCHAR(60),
    "entity_id" UUID,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE INDEX "idx_permissions_module" ON "permissions"("module");

-- CreateIndex
CREATE UNIQUE INDEX "users_employee_code_key" ON "users"("employee_code");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_role_id" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "idx_users_is_active" ON "users"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_replaced_by_token_id_key" ON "refresh_tokens"("replaced_by_token_id");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user_revoked" ON "refresh_tokens"("user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_family" ON "refresh_tokens"("family_id");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_expires" ON "refresh_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "idx_uoa_outlet_active" ON "user_outlet_assignments"("outlet_id", "is_active");

-- CreateIndex
CREATE INDEX "idx_uoa_user_active" ON "user_outlet_assignments"("user_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_outlet" ON "user_outlet_assignments"("user_id", "outlet_id");

-- CreateIndex
CREATE UNIQUE INDEX "outlets_code_key" ON "outlets"("code");

-- CreateIndex
CREATE INDEX "idx_outlets_zone" ON "outlets"("city_zone");

-- CreateIndex
CREATE INDEX "idx_outlets_active" ON "outlets"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "ingredient_categories_code_key" ON "ingredient_categories"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ingredient_categories_name_key" ON "ingredient_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ingredients_code_key" ON "ingredients"("code");

-- CreateIndex
CREATE INDEX "idx_ingredients_category" ON "ingredients"("category_id");

-- CreateIndex
CREATE INDEX "idx_ingredients_active" ON "ingredients"("is_active");

-- CreateIndex
CREATE INDEX "idx_ingredients_name" ON "ingredients"("name");

-- CreateIndex
CREATE INDEX "idx_ois_ingredient" ON "outlet_ingredient_settings"("ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_outlet_ingredient_setting" ON "outlet_ingredient_settings"("outlet_id", "ingredient_id");

-- CreateIndex
CREATE INDEX "idx_ich_ingredient_effective" ON "ingredient_cost_history"("ingredient_id", "outlet_id", "effective_from" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_code_key" ON "suppliers"("code");

-- CreateIndex
CREATE INDEX "idx_suppliers_active" ON "suppliers"("is_active");

-- CreateIndex
CREATE INDEX "idx_suppliers_name" ON "suppliers"("name");

-- CreateIndex
CREATE INDEX "idx_ing_sup_supplier" ON "ingredient_suppliers"("supplier_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_ingredient_supplier" ON "ingredient_suppliers"("ingredient_id", "supplier_id");

-- CreateIndex
CREATE INDEX "idx_stock_balance_on_hand" ON "outlet_stock_balances"("outlet_id", "on_hand_qty");

-- CreateIndex
CREATE UNIQUE INDEX "uq_stock_balance_outlet_ing" ON "outlet_stock_balances"("outlet_id", "ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "daily_inventory_logs_record_code_key" ON "daily_inventory_logs"("record_code");

-- CreateIndex
CREATE INDEX "idx_daily_inv_outlet_date" ON "daily_inventory_logs"("outlet_id", "log_date" DESC);

-- CreateIndex
CREATE INDEX "idx_daily_inv_ing_date" ON "daily_inventory_logs"("ingredient_id", "log_date" DESC);

-- CreateIndex
CREATE INDEX "idx_daily_inv_status_date" ON "daily_inventory_logs"("status", "log_date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_daily_inv_date_outlet_ing" ON "daily_inventory_logs"("log_date", "outlet_id", "ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_adjustments_adjustment_code_key" ON "stock_adjustments"("adjustment_code");

-- CreateIndex
CREATE INDEX "idx_stock_adj_outlet_date" ON "stock_adjustments"("outlet_id", "adjustment_date" DESC);

-- CreateIndex
CREATE INDEX "idx_stock_adj_ing_date" ON "stock_adjustments"("ingredient_id", "adjustment_date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_movement_code_key" ON "stock_movements"("movement_code");

-- CreateIndex
CREATE INDEX "idx_mov_outlet_ing_time" ON "stock_movements"("outlet_id", "ingredient_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_mov_date_outlet" ON "stock_movements"("movement_date" DESC, "outlet_id");

-- CreateIndex
CREATE INDEX "idx_mov_type" ON "stock_movements"("movement_type");

-- CreateIndex
CREATE INDEX "idx_mov_daily_log" ON "stock_movements"("daily_inventory_log_id");

-- CreateIndex
CREATE INDEX "idx_mov_adjustment" ON "stock_movements"("adjustment_id");

-- CreateIndex
CREATE INDEX "idx_mov_goods_receipt" ON "stock_movements"("goods_receipt_id");

-- CreateIndex
CREATE INDEX "idx_mov_transfer" ON "stock_movements"("stock_transfer_id");

-- CreateIndex
CREATE INDEX "idx_mov_reversal_of" ON "stock_movements"("reversal_of_id");

-- CreateIndex
CREATE UNIQUE INDEX "waste_reasons_code_key" ON "waste_reasons"("code");

-- CreateIndex
CREATE UNIQUE INDEX "food_waste_events_waste_code_key" ON "food_waste_events"("waste_code");

-- CreateIndex
CREATE UNIQUE INDEX "food_waste_events_replaces_waste_event_id_key" ON "food_waste_events"("replaces_waste_event_id");

-- CreateIndex
CREATE INDEX "idx_waste_date_outlet_ing" ON "food_waste_events"("waste_date", "outlet_id", "ingredient_id");

-- CreateIndex
CREATE INDEX "idx_waste_outlet_date" ON "food_waste_events"("outlet_id", "waste_date" DESC);

-- CreateIndex
CREATE INDEX "idx_waste_reason" ON "food_waste_events"("waste_reason_id");

-- CreateIndex
CREATE INDEX "idx_waste_recon_status" ON "food_waste_events"("reconciliation_status");

-- CreateIndex
CREATE INDEX "idx_waste_daily_log" ON "food_waste_events"("daily_inventory_log_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_po_number_key" ON "purchase_orders"("po_number");

-- CreateIndex
CREATE INDEX "idx_po_outlet_status" ON "purchase_orders"("outlet_id", "status");

-- CreateIndex
CREATE INDEX "idx_po_supplier" ON "purchase_orders"("supplier_id");

-- CreateIndex
CREATE INDEX "idx_po_order_date" ON "purchase_orders"("order_date" DESC);

-- CreateIndex
CREATE INDEX "idx_poi_ingredient" ON "purchase_order_items"("ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_po_item_ingredient" ON "purchase_order_items"("purchase_order_id", "ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "goods_receipts_grn_number_key" ON "goods_receipts"("grn_number");

-- CreateIndex
CREATE INDEX "idx_grn_po" ON "goods_receipts"("purchase_order_id");

-- CreateIndex
CREATE INDEX "idx_grn_outlet_date" ON "goods_receipts"("outlet_id", "received_date" DESC);

-- CreateIndex
CREATE INDEX "idx_grni_receipt" ON "goods_receipt_items"("goods_receipt_id");

-- CreateIndex
CREATE INDEX "idx_grni_po_item" ON "goods_receipt_items"("purchase_order_item_id");

-- CreateIndex
CREATE INDEX "idx_grni_ingredient" ON "goods_receipt_items"("ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfers_transfer_number_key" ON "stock_transfers"("transfer_number");

-- CreateIndex
CREATE INDEX "idx_trf_source_status" ON "stock_transfers"("source_outlet_id", "status");

-- CreateIndex
CREATE INDEX "idx_trf_dest_status" ON "stock_transfers"("destination_outlet_id", "status");

-- CreateIndex
CREATE INDEX "idx_trf_request_date" ON "stock_transfers"("request_date" DESC);

-- CreateIndex
CREATE INDEX "idx_trf_item_ingredient" ON "stock_transfer_items"("ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_transfer_item_ing" ON "stock_transfer_items"("stock_transfer_id", "ingredient_id");

-- CreateIndex
CREATE INDEX "idx_trf_hist_transfer_time" ON "stock_transfer_status_history"("stock_transfer_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_audit_entity" ON "audit_logs"("entity_type", "entity_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_outlet_time" ON "audit_logs"("outlet_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_actor_time" ON "audit_logs"("actor_user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_notif_user_unread" ON "notifications"("user_id", "is_read", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_notif_outlet" ON "notifications"("outlet_id");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_replaced_by_token_id_fkey" FOREIGN KEY ("replaced_by_token_id") REFERENCES "refresh_tokens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_outlet_assignments" ADD CONSTRAINT "user_outlet_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_outlet_assignments" ADD CONSTRAINT "user_outlet_assignments_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_outlet_assignments" ADD CONSTRAINT "user_outlet_assignments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "ingredient_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outlet_ingredient_settings" ADD CONSTRAINT "outlet_ingredient_settings_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outlet_ingredient_settings" ADD CONSTRAINT "outlet_ingredient_settings_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outlet_ingredient_settings" ADD CONSTRAINT "outlet_ingredient_settings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_cost_history" ADD CONSTRAINT "ingredient_cost_history_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_cost_history" ADD CONSTRAINT "ingredient_cost_history_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_cost_history" ADD CONSTRAINT "ingredient_cost_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_suppliers" ADD CONSTRAINT "ingredient_suppliers_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_suppliers" ADD CONSTRAINT "ingredient_suppliers_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outlet_stock_balances" ADD CONSTRAINT "outlet_stock_balances_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outlet_stock_balances" ADD CONSTRAINT "outlet_stock_balances_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_inventory_logs" ADD CONSTRAINT "daily_inventory_logs_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_inventory_logs" ADD CONSTRAINT "daily_inventory_logs_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_inventory_logs" ADD CONSTRAINT "daily_inventory_logs_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_inventory_logs" ADD CONSTRAINT "daily_inventory_logs_edit_approved_by_id_fkey" FOREIGN KEY ("edit_approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_daily_inventory_log_id_fkey" FOREIGN KEY ("daily_inventory_log_id") REFERENCES "daily_inventory_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_adjustment_id_fkey" FOREIGN KEY ("adjustment_id") REFERENCES "stock_adjustments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_goods_receipt_id_fkey" FOREIGN KEY ("goods_receipt_id") REFERENCES "goods_receipts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_stock_transfer_id_fkey" FOREIGN KEY ("stock_transfer_id") REFERENCES "stock_transfers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_reversal_of_id_fkey" FOREIGN KEY ("reversal_of_id") REFERENCES "stock_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_waste_events" ADD CONSTRAINT "food_waste_events_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_waste_events" ADD CONSTRAINT "food_waste_events_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_waste_events" ADD CONSTRAINT "food_waste_events_waste_reason_id_fkey" FOREIGN KEY ("waste_reason_id") REFERENCES "waste_reasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_waste_events" ADD CONSTRAINT "food_waste_events_daily_inventory_log_id_fkey" FOREIGN KEY ("daily_inventory_log_id") REFERENCES "daily_inventory_logs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_waste_events" ADD CONSTRAINT "food_waste_events_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_waste_events" ADD CONSTRAINT "food_waste_events_voided_by_id_fkey" FOREIGN KEY ("voided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_waste_events" ADD CONSTRAINT "food_waste_events_replaces_waste_event_id_fkey" FOREIGN KEY ("replaces_waste_event_id") REFERENCES "food_waste_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_received_by_id_fkey" FOREIGN KEY ("received_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_goods_receipt_id_fkey" FOREIGN KEY ("goods_receipt_id") REFERENCES "goods_receipts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_purchase_order_item_id_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "purchase_order_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_source_outlet_id_fkey" FOREIGN KEY ("source_outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_destination_outlet_id_fkey" FOREIGN KEY ("destination_outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_dispatched_by_id_fkey" FOREIGN KEY ("dispatched_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_received_by_id_fkey" FOREIGN KEY ("received_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_stock_transfer_id_fkey" FOREIGN KEY ("stock_transfer_id") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_status_history" ADD CONSTRAINT "stock_transfer_status_history_stock_transfer_id_fkey" FOREIGN KEY ("stock_transfer_id") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_status_history" ADD CONSTRAINT "stock_transfer_status_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- =============================================================================
-- CUSTOM POSTGRESQL CONSTRAINTS, PARTIAL UNIQUE INDEXES & IMMUTABILITY TRIGGERS
-- =============================================================================

-- Master data non-negativity
ALTER TABLE "ingredients"
  ADD CONSTRAINT "chk_ingredients_cost_nonneg" CHECK ("current_unit_cost" >= 0),
  ADD CONSTRAINT "chk_ingredients_reorder_nonneg" CHECK ("default_reorder_level" >= 0),
  ADD CONSTRAINT "chk_ingredients_shelf_life_pos" CHECK ("shelf_life_days" IS NULL OR "shelf_life_days" > 0);

ALTER TABLE "outlet_ingredient_settings"
  ADD CONSTRAINT "chk_ois_reorder_nonneg" CHECK ("reorder_level" >= 0),
  ADD CONSTRAINT "chk_ois_par_ge_reorder" CHECK ("par_level" IS NULL OR "par_level" >= "reorder_level"),
  ADD CONSTRAINT "chk_ois_max_ge_reorder" CHECK ("max_stock_level" IS NULL OR "max_stock_level" >= "reorder_level");

ALTER TABLE "ingredient_cost_history"
  ADD CONSTRAINT "chk_ich_cost_nonneg" CHECK ("unit_cost" >= 0),
  ADD CONSTRAINT "chk_ich_window_valid" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

-- Enforce at most one active global cost and one active outlet override per ingredient
CREATE UNIQUE INDEX "uq_ich_active_global"
  ON "ingredient_cost_history" ("ingredient_id")
  WHERE "outlet_id" IS NULL AND "effective_to" IS NULL;

CREATE UNIQUE INDEX "uq_ich_active_outlet"
  ON "ingredient_cost_history" ("ingredient_id", "outlet_id")
  WHERE "outlet_id" IS NOT NULL AND "effective_to" IS NULL;

ALTER TABLE "suppliers"
  ADD CONSTRAINT "chk_suppliers_terms_nonneg" CHECK ("payment_terms_days" IS NULL OR "payment_terms_days" >= 0),
  ADD CONSTRAINT "chk_suppliers_lead_nonneg" CHECK ("lead_time_days" IS NULL OR "lead_time_days" >= 0);

ALTER TABLE "ingredient_suppliers"
  ADD CONSTRAINT "chk_ing_sup_cost_nonneg" CHECK ("quoted_unit_cost" IS NULL OR "quoted_unit_cost" >= 0),
  ADD CONSTRAINT "chk_ing_sup_moq_pos" CHECK ("min_order_qty" IS NULL OR "min_order_qty" > 0),
  ADD CONSTRAINT "chk_ing_sup_lead_nonneg" CHECK ("lead_time_days" IS NULL OR "lead_time_days" >= 0);

-- Stock balances: strictly prevent negative stock and over-reservation
ALTER TABLE "outlet_stock_balances"
  ADD CONSTRAINT "chk_balance_on_hand_nonneg" CHECK ("on_hand_qty" >= 0),
  ADD CONSTRAINT "chk_balance_reserved_nonneg" CHECK ("reserved_qty" >= 0),
  ADD CONSTRAINT "chk_balance_reserved_le_on_hand" CHECK ("reserved_qty" <= "on_hand_qty");

-- Daily inventory logs
ALTER TABLE "daily_inventory_logs"
  ADD CONSTRAINT "chk_daily_inv_opening_nonneg" CHECK ("opening_stock" >= 0),
  ADD CONSTRAINT "chk_daily_inv_received_nonneg" CHECK ("received_qty" >= 0),
  ADD CONSTRAINT "chk_daily_inv_transfer_in_nonneg" CHECK ("transfer_in_qty" >= 0),
  ADD CONSTRAINT "chk_daily_inv_transfer_out_nonneg" CHECK ("transfer_out_qty" >= 0),
  ADD CONSTRAINT "chk_daily_inv_closing_nonneg" CHECK ("closing_stock" >= 0),
  ADD CONSTRAINT "chk_daily_inv_waste_nonneg" CHECK ("waste_qty" >= 0),
  ADD CONSTRAINT "chk_daily_inv_reorder_nonneg" CHECK ("reorder_level_snapshot" >= 0),
  ADD CONSTRAINT "chk_daily_inv_cost_nonneg" CHECK ("unit_cost_snapshot" >= 0),
  ADD CONSTRAINT "chk_daily_inv_revision_pos" CHECK ("revision" >= 1),
  ADD CONSTRAINT "chk_daily_inv_edit_approval_pair" CHECK (
    ("edit_approved_by_id" IS NULL AND "edit_approved_at" IS NULL) OR
    ("edit_approved_by_id" IS NOT NULL AND "edit_approved_at" IS NOT NULL)
  );

-- Stock adjustments & movements (append-only ledger; no duplicate/separate waste deduction)
ALTER TABLE "stock_adjustments"
  ADD CONSTRAINT "chk_stock_adj_delta_nonzero" CHECK ("quantity_delta" <> 0),
  ADD CONSTRAINT "chk_stock_adj_cost_nonneg" CHECK ("unit_cost_snapshot" >= 0);

ALTER TABLE "stock_movements"
  ADD CONSTRAINT "chk_mov_delta_nonzero" CHECK ("quantity_delta" <> 0),
  ADD CONSTRAINT "chk_mov_cost_nonneg" CHECK ("unit_cost_snapshot" >= 0),
  ADD CONSTRAINT "chk_mov_total_cost_nonneg" CHECK ("total_cost_snapshot" >= 0),
  ADD CONSTRAINT "chk_mov_balance_before_nonneg" CHECK ("balance_before" >= 0),
  ADD CONSTRAINT "chk_mov_balance_after_nonneg" CHECK ("balance_after" >= 0),
  ADD CONSTRAINT "chk_mov_balance_math" CHECK ("balance_after" = "balance_before" + "quantity_delta"),
  ADD CONSTRAINT "chk_mov_max_one_source" CHECK (
    (CASE WHEN "daily_inventory_log_id" IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN "adjustment_id" IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN "goods_receipt_id" IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN "stock_transfer_id" IS NOT NULL THEN 1 ELSE 0 END) <= 1
  );

-- Food waste events
ALTER TABLE "food_waste_events"
  ADD CONSTRAINT "chk_waste_qty_pos" CHECK ("wasted_qty" > 0),
  ADD CONSTRAINT "chk_waste_cost_nonneg" CHECK ("unit_cost_snapshot" >= 0),
  ADD CONSTRAINT "chk_waste_est_cost_nonneg" CHECK ("estimated_cost" >= 0),
  ADD CONSTRAINT "chk_waste_void_reason_req" CHECK (NOT "is_voided" OR ("void_reason" IS NOT NULL AND length(trim("void_reason")) > 0)),
  ADD CONSTRAINT "chk_waste_voided_at_req" CHECK (NOT "is_voided" OR "voided_at" IS NOT NULL);

-- Purchase orders & partial goods receiving (strict V1: no over-receipt)
ALTER TABLE "purchase_orders"
  ADD CONSTRAINT "chk_po_subtotal_nonneg" CHECK ("subtotal_amount" >= 0),
  ADD CONSTRAINT "chk_po_tax_nonneg" CHECK ("tax_amount" >= 0),
  ADD CONSTRAINT "chk_po_total_nonneg" CHECK ("total_amount" >= 0),
  ADD CONSTRAINT "chk_po_expected_ge_order" CHECK ("expected_date" IS NULL OR "expected_date" >= "order_date");

ALTER TABLE "purchase_order_items"
  ADD CONSTRAINT "chk_poi_ordered_pos" CHECK ("ordered_qty" > 0),
  ADD CONSTRAINT "chk_poi_received_nonneg" CHECK ("received_qty" >= 0),
  ADD CONSTRAINT "chk_poi_received_le_ordered" CHECK ("received_qty" <= "ordered_qty"),
  ADD CONSTRAINT "chk_poi_cost_nonneg" CHECK ("unit_cost" >= 0),
  ADD CONSTRAINT "chk_poi_total_nonneg" CHECK ("line_total" >= 0);

ALTER TABLE "goods_receipt_items"
  ADD CONSTRAINT "chk_grni_received_pos" CHECK ("received_qty" > 0),
  ADD CONSTRAINT "chk_grni_rejected_nonneg" CHECK ("rejected_qty" >= 0),
  ADD CONSTRAINT "chk_grni_accepted_nonneg" CHECK ("accepted_qty" >= 0),
  ADD CONSTRAINT "chk_grni_rejected_le_received" CHECK ("rejected_qty" <= "received_qty"),
  ADD CONSTRAINT "chk_grni_accepted_math" CHECK ("accepted_qty" = "received_qty" - "rejected_qty"),
  ADD CONSTRAINT "chk_grni_cost_nonneg" CHECK ("unit_cost_snapshot" >= 0);

-- Inter-outlet transfers & partial dispatch/receipt
ALTER TABLE "stock_transfers"
  ADD CONSTRAINT "chk_trf_distinct_outlets" CHECK ("source_outlet_id" <> "destination_outlet_id");

ALTER TABLE "stock_transfer_items"
  ADD CONSTRAINT "chk_trfi_requested_pos" CHECK ("requested_qty" > 0),
  ADD CONSTRAINT "chk_trfi_approved_nonneg" CHECK ("approved_qty" IS NULL OR "approved_qty" >= 0),
  ADD CONSTRAINT "chk_trfi_dispatched_nonneg" CHECK ("dispatched_qty" >= 0),
  ADD CONSTRAINT "chk_trfi_received_nonneg" CHECK ("received_qty" >= 0),
  ADD CONSTRAINT "chk_trfi_damaged_nonneg" CHECK ("damaged_qty" >= 0),
  ADD CONSTRAINT "chk_trfi_disp_le_approved" CHECK ("dispatched_qty" <= COALESCE("approved_qty", "requested_qty")),
  ADD CONSTRAINT "chk_trfi_recv_plus_dmg_le_disp" CHECK ("received_qty" + "damaged_qty" <= "dispatched_qty"),
  ADD CONSTRAINT "chk_trfi_cost_nonneg" CHECK ("unit_cost_snapshot" >= 0);

-- Immutability triggers for append-only audit and ledger tables
CREATE OR REPLACE FUNCTION "prevent_immutable_table_mutation"()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table "%" is append-only; % operations are not allowed.', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_audit_logs_immutable"
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION "prevent_immutable_table_mutation"();

CREATE TRIGGER "trg_stock_movements_immutable"
  BEFORE UPDATE OR DELETE ON "stock_movements"
  FOR EACH ROW EXECUTE FUNCTION "prevent_immutable_table_mutation"();

CREATE TRIGGER "trg_stock_transfer_status_history_immutable"
  BEFORE UPDATE OR DELETE ON "stock_transfer_status_history"
  FOR EACH ROW EXECUTE FUNCTION "prevent_immutable_table_mutation"();
