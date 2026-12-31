# StockFlow — Multi-Outlet Inventory & Operations Management System

StockFlow is a full-stack web application that expands the Task 3 Multi-Outlet Inventory & Food Waste Digital Tracker into a structured, role-based operations platform built with **React, Vite, TypeScript, Tailwind CSS, Express, Prisma ORM, and PostgreSQL**.

It addresses the operational challenges of managing stock across multiple cloud-kitchen outlets by centralizing master data, enforcing consistent daily inventory calculations, reconciling food waste without double deductions, surfacing real-time stock alerts and analytics, and maintaining an immutable audit trail.

---

## Key Features

- **Authentication & RBAC:** Email/password login with short-lived JWT access tokens, rotating `HttpOnly` refresh cookies, session revocation, logout across all devices, and server-side permission and outlet-scope enforcement.
- **Outlet Management (`/outlets`):** Registry for cloud-kitchen outlets with code, name, city/zone, manager contact, address, timezone, search, status filters, pagination, and Central Admin soft activation/deactivation.
- **Ingredients & Categories (`/ingredients`):** Standardized ingredient catalogue with strict measurement-unit governance (`KG`, `G`, `L`, `ML`, `PCS`, `PACK`), INR reference costs, default reorder levels, shelf life, category management modal, duplicate prevention, and active/inactive lifecycle controls.
- **Daily Inventory Management (`/daily-stock`):** Daily opening stock, received quantity, total usage, waste reconciliation, and closing stock tracking with automatic carryover lookup (`GET /api/inventory/carryover`), live calculation preview, transactional `OutletStockBalance` updates, append-only `StockMovement` ledger entries, and the 24-hour edit policy.
- **Food Waste Management (`/food-waste`):** Waste event logging with standardized reasons, active cost-history snapshots, daily inventory reconciliation without double deduction, over-waste protection, voiding with mandatory reason, and summary breakdowns by reason, ingredient, and outlet.
- **Dashboard & Analytics (`/analytics`):** Live PostgreSQL-driven KPI cards (active outlets, active ingredients, inventory value, low-stock count, out-of-stock count, estimated waste cost), Recharts visualizations (consumption vs. waste trend, waste cost trend, waste by reason, outlet comparison), stock alerts panel, and tabbed recent activity feed.
- **Audit Logs (`/governance`):** Read-only, immutable audit trail with summary counts, filters (action, outlet, date range, search), pagination, metadata inspection, and side-by-side before/after JSON diffs with automatic redaction of sensitive keys.
- **User Management (`/governance`):** Central Admin user provisioning, profile updates, role assignment, multi-outlet assignment (with primary outlet), activate/deactivate controls with immediate refresh-token revocation, and protections against self-deactivation, self-demotion, and last-admin lockout.

---

## User Roles & Permissions

Roles and permissions are defined in PostgreSQL (`roles`, `permissions`, `role_permissions`) and enforced on every protected backend route.

| Role Code | Scope | Key Access Boundaries |
| :--- | :--- | :--- |
| `CENTRAL_ADMIN` | Global (all outlets) | Holds all system permissions, including outlet management (`outlets:manage`), ingredient & category management (`ingredients:manage`), overriding the 24-hour daily log edit lock (`inventory:approve_edit`), viewing all audit logs (`audit:read`), and administering users (`users:manage`). |
| `OUTLET_MANAGER` | Assigned outlets only | Can view outlets, ingredients, and analytics; create/edit daily inventory logs (within 24 hours when unlocked); log, edit, and void food waste events (`waste:void`); view audit logs for assigned outlets (`audit:read`); and create adjustments, POs, and transfer requests as permissions allow. Cannot manage outlets, ingredients, or users. |
| `KITCHEN_STAFF` | Assigned outlets only | Can view outlets, ingredients, and daily inventory; record and edit recent (`<= 24h`) daily inventory logs (`inventory:write`); and log/update food waste events (`waste:create`). Cannot void waste events, view audit logs, or manage master data/users. |

---

## Technology Stack

- **Frontend:** React 19, Vite 8, TypeScript 5.8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Motion (`motion/react`), Recharts, Lucide React
- **Backend:** Node.js, Express 5, TypeScript 5.8, CORS, `cookie-parser`, `dotenv`, `express-rate-limit`, `tsx`
- **Database & ORM:** PostgreSQL, Prisma ORM 6 (`prisma` + `@prisma/client`)
- **Authentication & Validation:** `jsonwebtoken` (HS256 access tokens), Node.js `crypto` (`scrypt` password hashing + SHA-256 hashed rotating refresh tokens), Zod v4

---

## Project Architecture

StockFlow uses a decoupled client/server layout where the React SPA communicates with the Express REST API over JSON (with `Authorization: Bearer <token>` and `HttpOnly` refresh cookies). The Express service layer validates requests with Zod, enforces RBAC and outlet scoping, and executes multi-step stock and audit writes inside Prisma PostgreSQL transactions.

```text
stockflow/
  client/                      # React + Vite + TypeScript frontend
    src/
      components/
        auth/                  # ProtectedRoute
        governance/            # AuditLogsPanel, AuditDetailModal, UserManagementPanel, UserFormModal
        ingredients/           # IngredientFormModal, CategoryManagementModal
        inventory/             # InventoryFormModal
        layout/                # AppShell, Sidebar, Topbar
        outlets/               # OutletFormModal
        ui/                    # Badge, Card, ChartFrame
        waste/                 # WasteFormModal
      context/                 # AuthContext
      hooks/                   # useAuth, useHealthCheck
      pages/                   # OverviewPage, LoginPage, UnauthorizedPage, OutletsPage,
                               # IngredientsPage, DailyInventoryPage, FoodWastePage,
                               # AnalyticsPage, GovernancePage, ModulePlaceholderPage
      services/                # Typed API client with automatic 401 refresh deduplication
      styles/                  # Tailwind v4 entry styles
      types/                   # Shared frontend TypeScript interfaces
      utils/                   # Navigation config & class helpers
  server/                      # Express 5 + TypeScript backend
    src/
      config/                  # Env loader & Prisma client singleton
      controllers/             # Request parsing (Zod) & HTTP response handlers
      middleware/              # Auth/RBAC, rate limiting, 404 & error handlers
      routes/                  # Express routers mounted under /api
      services/                # Transactional business logic & DB queries
      types/                   # Backend TypeScript interfaces
      utils/                   # AppError, password hashing, JWT tokens, Zod helpers
  prisma/
    migrations/                # SQL migrations including CHECK constraints & immutability triggers
    schema.prisma              # Full PostgreSQL schema (UUID PKs, Decimal precision, enums)
  scripts/
    prisma-env.mjs             # Loads .env.local/.env before invoking Prisma CLI
    seed/                      # Idempotent baseline seed data & script
  docs/                        # ER diagram and database business rules
  .env.example                 # Environment variable template (never commit real secrets)
  package.json                 # Root workspace scripts
```

---

## Database Overview

The PostgreSQL schema (`prisma/schema.prisma`) uses UUID v4 primary keys, `Decimal(12, 2)` / `Decimal(14, 2)` for INR amounts, `Decimal(12, 3)` for quantities, `@db.Date` for business days, and `@db.Timestamptz(3)` for UTC timestamps.

Core implemented entities include:
- **Identity & RBAC:** `Role`, `Permission`, `RolePermission`, `User`, `RefreshToken`, `UserOutletAssignment`
- **Master Data & Costing:** `Outlet`, `IngredientCategory`, `Ingredient`, `OutletIngredientSetting`, `IngredientCostHistory`
- **Inventory & Ledger:** `OutletStockBalance`, `DailyInventoryLog`, `StockMovement` (append-only)
- **Waste Tracking:** `WasteReason`, `FoodWasteEvent`
- **Audit:** `AuditLog` (append-only)

The schema also defines models for future modules (`Supplier`, `IngredientSupplier`, `StockAdjustment`, `PurchaseOrder`, `PurchaseOrderItem`, `GoodsReceipt`, `GoodsReceiptItem`, `StockTransfer`, `StockTransferItem`, `StockTransferStatusHistory`, `Notification`).

### Inventory & Waste Calculation Rules (Excel Parity)

Waste is **part of total stock usage**, never an additional stock deduction:

```text
totalAvailableQty    = openingStock + receivedQty + transferInQty - transferOutQty + adjustmentQty
totalUsedQty         = totalAvailableQty - closingStock
wasteQty             = SUM(non-voided FoodWasteEvent.wastedQty) for (date, outlet, ingredient)
normalConsumptionQty = totalUsedQty - wasteQty
```

- Recording, updating, or voiding a `FoodWasteEvent` never modifies `OutletStockBalance` and never creates a `StockMovement`.
- `DailyInventoryLog.status` precedence: `CHECK_CLOSING_GT_AVAIL` → `CHECK_WASTE_GT_USED` → `LOW_STOCK` (`closingStock <= effectiveReorderLevel`) → `OK`.
- Effective reorder level: `COALESCE(OutletIngredientSetting.reorderLevel, Ingredient.defaultReorderLevel)`.
- PostgreSQL `CHECK` constraints enforce non-negative stock balances, `balance_after = balance_before + quantity_delta`, positive waste quantities, and void reason requirements.
- PostgreSQL triggers block `UPDATE` and `DELETE` on `audit_logs`, `stock_movements`, and `stock_transfer_status_history`.

---

## Installation and Setup

### Prerequisites
- Node.js (with `npm`)
- PostgreSQL database (local or hosted, e.g., Neon)

### 1. Install Dependencies
From `D:\Internship\Task-3-Digital-Tracker\stockflow`:

```bash
npm install
npm --prefix client install
npm --prefix server install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` (or `.env`) in `stockflow/` and supply local values:

```bash
cp .env.example .env.local
```

Key variables defined in `.env.example`:
- **Server:** `NODE_ENV`, `PORT`, `CORS_ORIGIN`
- **Database:** `DATABASE_URL` (pooled runtime connection), `DATABASE_URL_UNPOOLED` (direct connection for Prisma migrations)
- **Auth & Cookies:** `JWT_ACCESS_SECRET` (min 32 random chars), `JWT_ACCESS_EXPIRES_IN`, `REFRESH_TOKEN_TTL_DAYS`, `REFRESH_COOKIE_NAME`, `COOKIE_SECURE`, `COOKIE_SAME_SITE`
- **Rate Limiting:** `LOGIN_RATE_LIMIT_WINDOW_MS`, `LOGIN_RATE_LIMIT_MAX`
- **Optional Seed Admin:** `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NAME`, `SEED_ADMIN_PASSWORD`
- **Client:** `VITE_API_BASE_URL`

Never commit `.env`, `.env.local`, or real credentials.

### 3. Database Setup (Prisma)
```bash
npm run prisma:validate
npm run prisma:generate
npm run prisma:migrate:deploy
npm run db:seed
```

To check migration status:
```bash
npm run prisma:migrate:status
```

### 4. Run the Application
Start both API (`http://localhost:5000`) and web client (`http://localhost:5173`) together:
```bash
npm run dev
```

Or run them separately:
```bash
npm run dev:server
npm run dev:client
```

### 5. Typecheck & Production Build
```bash
npm run typecheck
npm run build
```

---

## API Overview

All API routes are mounted under `/api` in `server/src/routes/index.ts`.

| Route Group | Base Path | Purpose |
| :--- | :--- | :--- |
| Health | `/api/health` | Public backend health status endpoint. |
| Authentication | `/api/auth` | Login, refresh token rotation, logout, logout-all, and current user context (`/me`). |
| Outlets | `/api/outlets` | List outlets (scoped by role), create outlets, and update/deactivate outlets (`CENTRAL_ADMIN`). |
| Ingredients & Categories | `/api/ingredients` | List/create/update categories (`/categories`, `/categories/:id`) and paginated ingredients (`/:id`). |
| Daily Inventory | `/api/inventory` | Paginated daily logs, carryover lookup (`/carryover`), outlet+date view (`/outlet/:outletId/date/:logDate`), create, and 24h-guarded update. |
| Food Waste | `/api/waste` | Active waste reasons (`/reasons`), non-voided summary (`/summary`), paginated waste events, create, update, and void (`/:id/void`). |
| Dashboard & Analytics | `/api/dashboard` | Consolidated overview KPIs, daily consumption/waste trends, waste by reason, outlet comparison, stock alerts, and recent activity. |
| Audit Logs | `/api/audit` | Strictly read-only paginated audit logs, summary (`/summary`), and entry detail (`/:id`). |
| User Management | `/api/users` | `CENTRAL_ADMIN`-only role listing (`/roles`), paginated user listing, user creation, profile/role/outlet updates, and status toggles (`/:id/status`). |

---

## Security

- **JWT Access Tokens:** Signed with HS256 using `JWT_ACCESS_SECRET`, verified for issuer/audience, and stored in memory only on the frontend (never in `localStorage` or `sessionStorage`).
- **Rotating Refresh Tokens:** Stored hashed (SHA-256) in PostgreSQL (`refresh_tokens`), delivered via `HttpOnly` cookies scoped to `/api/auth`, rotated on refresh, and revoked immediately on logout or user deactivation.
- **Password Hashing:** Node.js `scrypt` with random 16-byte salts and constant-time comparison (`timingSafeEqual`).
- **RBAC & Outlet Isolation:** Enforced on the backend via `requireAuth`, `requireRole`, `requirePermission`, and `requireOutletAccess`.
- **Admin Lockout Prevention:** Blocks self-deactivation, self-demotion from `CENTRAL_ADMIN`, and deactivating/demoting the last active `CENTRAL_ADMIN`.
- **Audit Protection:** `audit_logs` has no update/delete endpoints and is guarded by a PostgreSQL immutability trigger. Sensitive keys (`password`, `token`, `secret`, `hash`, `authorization`, `cookie`, `credential`) are automatically redacted from displayed diffs.
- **API Hardening:** Express `x-powered-by` header disabled, configured CORS origin with credentials, `1mb` JSON body limit, and login rate limiting.
- **Environment Protection:** `.gitignore` excludes `.env`, `.env.local`, `.env.*` (except `.env.example`), `.neon`, and key/certificate files.

---

## Project Status

All core modules for the StockFlow platform are implemented:

- Authentication & RBAC
- Outlet Management
- Ingredients & Categories Management
- Daily Inventory Management
- Food Waste Management & Reconciliation
- Dashboard & Analytics (with route-level lazy loading for Recharts)
- Immutable Audit Log Viewer
- User Access Management

Additional domain models defined in `prisma/schema.prisma` (Suppliers, Purchase Orders, Goods Receipts, Stock Transfers, Notifications, Stock Adjustments) are reserved for future phases.
