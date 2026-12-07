# Kuncika Back Office (`kuncika-admin`)

Staff-facing back office and management dashboard for the Kuncika car-rental platform. Built with **React 19**, **TypeScript**, **Vite**, and plain CSS — designed around the **Corporate Functional** design system in [`DESIGN.md`](DESIGN.md).

> **Related repositories**
> - **Backend API:** [`kuncika-api`](https://github.com/Razzaq44/kuncika-api) (Go + Gin + PostgreSQL)
> - **Customer Storefront:** [`kuncika`](https://github.com/Razzaq44/kuncika) (Next.js + TypeScript)

---

## Features

| Area | Permission | Capabilities |
|---|---|---|
| **Today & Work due** | `car.read`, `booking.read` | Daily fleet snapshot, due pickups/returns, and overdue follow-ups |
| **Bookings** | `booking.read`, `booking.pickup`, `booking.return`, `booking.complete`, `booking.cancel`, `refund.override` | Search, status & date-range filters, pickup handover (odometer, fuel, signed note photo, non-member deposit), return handover (late fee + driver overtime fee past `23:59`, deposit settlement), driver reassignment, cancellation, and manual refunds |
| **Cars** | `car.read`, `car.write` | Fleet catalog with separate **Self-drive (`24h`)** and **With-driver (`until 23:59`)** daily rates, photo uploads, maintenance blocks, active toggle, and bulk delete |
| **Drivers** | `driver.read`, `driver.write` | Driver profiles, private KTP & SIM document uploads/viewer, completeness checks, leave blocks, active toggle, and bulk delete |
| **Members** | `member.read`, `member.manage` | Membership application review (`submitted` → `survey` → `verification` → `active` / `rejected` / `revoked`) with full-size document inspection |
| **Promotions** | `promotion.manage`, `voucher.manage` | Automatic discounts, flash sales, voucher codes, car/category scoping, and `16:5` storefront promo banners with live preview |
| **Commission** | `commission.read`, `commission.bill` | Unbilled preview, monthly commission tiles, and statement lifecycle (`issued`, `paid` with reference, `void`) |
| **Reports** | `report.revenue.read`, `report.fleet.read`, `commission.read` | **Sales**, **Daily/Weekly/Monthly**, **Cars utilization**, **Drivers & Deposits**, and **Settlement** (partner payouts + per-booking expandable detail), all with sticky headers, hidden scrollbars, and **CSV export** |
| **Settings** | `settings.manage`, `appearance.manage`, `permission.manage` | Dynamic settings form (General, Booking, Refunds, Commission & MDR rates, Email), **Appearance** (5-color palette editor with live storefront preview & WCAG contrast checks), **Permissions** (role matrix + audit log), and **Staff** (list & create `admin` / `management` / `superadmin` accounts) |

---

## Quick Start

### Prerequisites
- **Node.js 22+**
- Running [`kuncika-api`](https://github.com/Razzaq44/kuncika-api) on `http://localhost:8080`

### Run locally

```bash
npm install
npm run dev        # http://localhost:5174 (proxies /api to API_URL)
```

Create a staff account from the `go-rent/api` directory if you do not have one yet (or via **Settings -> Staff** as a `superadmin`):

```bash
go run ./cmd/createuser -email admin@example.com -name "Admin" -role admin
```

### Deployment (Vercel)

- Configured as a Vite SPA via [`vercel.json`](vercel.json).
- Set `VITE_API_URL` (e.g. `https://kuncika-api.vercel.app`, without `/api/v1` or trailing slash) in Vercel Environment Variables, and add the admin origin to `CORS_ALLOWED_ORIGINS` on the API.

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server on port `5174` (override proxy target with `API_URL`) |
| `npm run build` | Type-check (`tsc --noEmit`) and build production bundle |
| `npm test` | Run Vitest + Testing Library unit & view tests |
| `npm run typecheck` | Run TypeScript type checking only |
| `npm run api:types` | Regenerate `src/api/schema.d.ts` from `../go-rent/api/docs/openapi.yaml` (or `OPENAPI_PATH`) |

---

## Project Structure

```text
src/
  api/          API client, session handling, queries, and generated OpenAPI types
  auth/         AuthContext and permission guards
  components/   Shared UI (Shell, RowMenu, SelectionBar, DateRange, BookingActions, dialogs)
  lib/          Formatters, palette/contrast engine, status helpers, hooks
  styles/       tokens.css, base.css, components.css (plain CSS, no Tailwind)
  views/        Page views (Today, Work, Bookings, Cars, Drivers, Members, Promotions, Reports, Settings)
```

- **API contract:** `.api-version` pins the `go-rent` commit/tag that `src/api/schema.d.ts` was generated from.
- **Design system:** See [`DESIGN.md`](DESIGN.md) for color tokens, typography, table behavior, and layout decisions.
