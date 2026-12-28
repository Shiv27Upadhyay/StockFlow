# StockFlow — Multi-Outlet Inventory & Operations Management System

StockFlow expands the Task 3 Multi-Outlet Inventory & Food Waste Digital Tracker into a full-stack web application built with **React, Vite, TypeScript, Tailwind CSS, Express, Prisma ORM, and PostgreSQL**.

> **Current Stage:** Initial Project Foundation.  
> Database models, authentication, and business modules (`Daily Stock`, `Food Waste`, `Outlets`, `Ingredients`, `Analytics`, `Audit & Access`) are **not** implemented yet and await schema design approval.

---

## 1. Project Structure

```text
stockflow/
  client/                 # Vite + React + TypeScript + Tailwind CSS v4 frontend
    public/
    src/
      assets/
      components/
        layout/           # AppShell, Sidebar (+ mobile dialog drawer), Topbar
        ui/               # Badge, Card, ChartFrame (Recharts container)
      hooks/              # useHealthCheck
      pages/              # OverviewPage, ModulePlaceholderPage
      services/           # API client (GET /api/health)
      styles/             # Tailwind v4 CSS entry & theme tokens
      types/              # Shared frontend TypeScript interfaces
      utils/              # Navigation config & class helpers
  server/                 # Node.js + Express + TypeScript backend
    src/
      config/             # Environment loader & Prisma client singleton
      controllers/        # Health controller
      middleware/         # 404 & error handler middleware
      routes/             # Express router (/api/health)
      services/
      types/
      utils/
  prisma/                 # Prisma configuration & future migrations
    migrations/
    schema.prisma         # PostgreSQL datasource & generator (models pending)
  scripts/
    import/               # Future workbook import scripts
    seed/                 # Future database seed scripts
  docs/                   # Architecture & schema notes
  .env.example            # Template environment variables (never commit .env)
  .gitignore
  package.json            # Root scripts for running client, server, builds, & checks
  README.md
```

---

## 2. Technology Stack

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Motion (`motion/react`), Recharts, Lucide React
- **Backend:** Node.js, Express 5, TypeScript, CORS, dotenv, tsx
- **Database & ORM:** PostgreSQL, Prisma ORM (`prisma` + `@prisma/client`)

---

## 3. Installation

From `D:\Internship\Task-3-Digital-Tracker\stockflow`:

```bash
npm install
npm --prefix client install
npm --prefix server install
```

---

## 4. Environment Configuration

Copy `.env.example` to `.env` in `stockflow/`:

```bash
cp .env.example .env
```

Update `DATABASE_URL` and server settings as needed:

| Variable | Description | Default |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime environment (`development` / `production`) | `development` |
| `PORT` | Express API server port | `5000` |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:5173` |
| `DATABASE_URL` | PostgreSQL connection string for Prisma | — |
| `VITE_API_BASE_URL` | Optional frontend API base URL override | `http://localhost:5000/api` |

Never commit `.env` or real database credentials.

---

## 5. Running Frontend & Backend

### Development (both servers concurrently)
```bash
npm run dev
```

### Run Individually
- **Backend API (`http://localhost:5000`):**
  ```bash
  npm run dev:server
  ```
  Health check: `GET http://localhost:5000/api/health`

- **Frontend App (`http://localhost:5173`):**
  ```bash
  npm run dev:client
  ```

### Type Checking, Production Build & Prisma Checks
```bash
npm run typecheck
npm run build
npm run prisma:validate
npm run prisma:generate
```
