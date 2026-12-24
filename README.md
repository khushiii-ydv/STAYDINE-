# StayDine – Multi-Tenant Restaurant & Lodging Management SaaS

StayDine is a full-stack, **multi-tenant hospitality SaaS platform** designed for independent hotels, restaurants, and boutique resorts. Businesses can register online, await Platform Super Admin approval, manage multiple branches, invite employees with granular role-based permissions, and run complete restaurant dining, kitchen display (KOT/KDS), room inventory, booking, guest stay, room-service, billing, PDF invoicing, and analytics operations with strict tenant data isolation.

Built with the **Warm Ivory + Terracotta** boutique hospitality design system.

---

## 1. Key Features

### Multi-Tenant SaaS & Security
- **Organization & Branch Isolation**: Every operational record is strictly scoped to `organizationId` (and `branchId` for branch-owned resources). Tenant IDs are always derived from the verified server session, never from request payloads.
- **Public Business Onboarding**: Self-service **Register Your Business** flow (`/register-business`) creates a `PENDING` organization, provisions default branch, tax configurations, app settings, and a 14-day `FREE_TRIAL` subscription, then awaits Platform Super Admin approval (`/registration-status`).
- **Platform Super Admin Console (`/platform`)**: Separate dashboard for platform-wide overview metrics, manual business onboarding, approve/reject/suspend/reactivate workflows, platform user management, subscription plan management (`FREE_TRIAL`, `BASIC`, `PROFESSIONAL`, `ENTERPRISE`), and audit logs.
- **Modern Authentication**:
  - Revocable server-side sessions (`AuthSession`) backed by `staydine_token` HTTP-only cookies (plus Bearer fallback for API clients).
  - Double-submit CSRF protection (`X-CSRF-Token` / `staydine_csrf`) on cookie-authenticated mutations.
  - Email verification, forgot/reset password, and change password flows (bcrypt password hashing + `tokenVersion` rotation).
  - Optional Google OAuth 2.0 / OpenID Connect login (`GOOGLE_CLIENT_ID`).
  - Optional RFC 6238 TOTP Multi-Factor Authentication (MFA) with AES-256-GCM encrypted secrets (enforced unconditionally for Platform Super Admins in production).
- **Staff Invitations & Branch Management**: Multi-branch support (with plan limits), secure SHA-256 hashed single-use time-limited invitation tokens, resend/revoke controls, and branch-level staff assignment.
- **Granular RBAC**: 6 tenant roles (`BUSINESS_OWNER`, `BUSINESS_MANAGER`, `RECEPTIONIST`, `WAITER`, `KITCHEN_STAFF`, `CASHIER`) + `Platform Super Admin`, mapped across 35 permissions enforced on both backend routes and frontend navigation/guards.
- **Tenant-Scoped Socket.IO**: Authenticated WebSocket connections join only authorized `org:<id>` and `org:<id>:branch:<branchId>` rooms. Events fail closed if unscoped.
- **Defense-in-Depth PostgreSQL RLS SQL**: Optional Row-Level Security policy script at `server/prisma/sql/rls.sql` for production non-owner DB roles.

### Restaurant Operations
- **Visual Floor Map (T1–T15+)**: Live table statuses (`Available`, `Occupied`, `Reserved`, `Needs Cleaning`), seating sections, reservation workflows, and layout configuration.
- **Dining Sessions & Orders**: Multi-order dining sessions, category & veg filtering, search, kitchen instructions, unsent-item edits/removals, idempotency protection, and immutable item-price snapshots.
- **Kitchen Display System (KDS)**: Real-time Kitchen Order Tickets (KOT) over Socket.IO with `Pending → Preparing → Ready → Served / Cancelled` progression and elapsed timers.
- **Menu Management**: Category and dish CRUD, stock toggles (`In Stock` / `Out of Stock`), blocking unavailable items from orders, and safe soft-deactivation to preserve historical bills.
- **Restaurant Billing**: Configurable GST/tax rates, permission-controlled discounts, Cash/Card/UPI/Other payments, jsPDF invoice downloads, print support, and automatic `DiningSession → CLOSED` + `Table → NEEDS_CLEANING` transition on full settlement.

### Hotel & Lodging Operations
- **Visual Room Grid**: Rooms grouped by Floor or Category (`Standard`, `Deluxe`, `Suite`) with statuses (`Vacant`, `Occupied`, `Reserved`, `Housekeeping`, `Maintenance`).
- **Guest Directory**: Registration, search, booking & stay history, tenant-scoped ID proof uniqueness, and masked ID numbers in list views.
- **Concurrency-Safe Bookings**: Half-open date range overlap checks (`[checkInDate, checkOutDate)`) allowing same-day checkout/check-in, capacity & maintenance validation, and PostgreSQL `Serializable` transactions with conflict retry.
- **Guest Check-In & Room Service**: Walk-in or confirmed-booking check-ins with locked nightly tariff snapshots; room-service orders linked strictly to the exact active `GuestStay` ID with automatic KOT dispatch.
- **Consolidated Check-Out**: Unified folio combining lodging nights, room-service orders, and extra room charges (`Laundry`, `Minibar`, `Spa`, `Transport`, etc.), split payment support, unresolved KOT guards (with manager override), and automatic `Room → HOUSEKEEPING` transition.

### Analytics & Accounting
- **Centralized Dashboard & Reports**: Real database-backed KPIs refreshed live via Socket.IO plus date-filtered Revenue, Occupancy, Bookings, and Top-Selling Orders charts (`Recharts`).
- **No Double-Counting Accounting**: `DINE_IN`, `ROOM_SERVICE`, `LODGING`, and `OTHER` revenue are derived strictly from `InvoiceItem.revenueCategory`, separating revenue classification from payment collections.

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, JavaScript (ES6+), Tailwind CSS 3, React Router DOM 7, Axios, React Hook Form, Zod, Lucide React, Recharts, Sonner, jsPDF, Socket.IO Client |
| **Backend** | Node.js, Express 4 (ESM), JWT + `AuthSession`, CSRF double-submit, `bcryptjs`, `google-auth-library`, `nodemailer`, Zod, Socket.IO, Helmet, CORS, Morgan, Express Rate Limit |
| **Database** | PostgreSQL 14+, Prisma ORM 6, Prisma Migrate, `Decimal` monetary types, optional RLS SQL |

---

## 3. Architecture & Folder Structure

```text
├── dev.js                       # Convenience launcher for server + client on Windows/Unix
├── client/
│   ├── src/
│   │   ├── components/common/   # Navbar (org/branch switcher), Sidebar, Loader, Modal, ConfirmDialog, StatusBadge, ProtectedRoute
│   │   ├── context/             # AuthContext (user, memberships, activeOrg, activeBranch, permissions)
│   │   ├── hooks/               # useSocket (tenant/branch-aware reconnection)
│   │   ├── layouts/             # DashboardLayout, PlatformLayout
│   │   ├── pages/
│   │   │   ├── auth/            # Login, RegisterBusiness, RegistrationStatus, ForgotPassword, ResetPassword, VerifyEmail, AcceptInvitation, SecuritySettings
│   │   │   ├── platform/        # PlatformOverview, PlatformOrganizations, PlatformOrganizationDetails, PlatformUsers, PlatformSubscriptions, PlatformAuditLogs
│   │   │   ├── restaurant/      # Tables, TableDetails, MenuManagement, OrderManagement, KitchenDisplay
│   │   │   ├── rooms/           # RoomGrid, RoomDetails, BookingManagement, CheckIn, RoomService, CheckOut
│   │   │   ├── guests/          # GuestList, GuestDetails
│   │   │   ├── billing/         # RestaurantBilling, InvoiceList, InvoiceDetails, PaymentHistory
│   │   │   ├── reports/         # Reports (Recharts)
│   │   │   ├── admin/           # BranchManagement, StaffManagement, RoomConfiguration, TableConfiguration, Settings
│   │   │   ├── Dashboard.jsx
│   │   │   └── NotFound.jsx
│   │   ├── services/            # Axios API service modules
│   │   ├── utils/               # roles, navigation, formatCurrency, dateUtils, generateInvoicePdf
│   │   ├── App.jsx
│   │   ├── index.css            # Warm Ivory + Terracotta CSS variables & Tailwind utilities
│   │   └── main.jsx
│   └── .env.example
└── server/
    ├── prisma/
    │   ├── schema.prisma        # Multi-tenant relational schema + RBAC + subscriptions + operational models
    │   ├── seed.js              # Default tenant backfill, tables, rooms, menu, taxes, settings
    │   ├── seedRbac.js          # 6 roles, 35 permissions, 4 subscription plans
    │   ├── provisionSuperAdmin.js # CLI-only Platform Super Admin provisioning
    │   └── sql/
    │       ├── constraints.sql  # Partial unique indexes + btree_gist booking exclusion constraint
    │       └── rls.sql          # Optional defense-in-depth PostgreSQL Row-Level Security policies
    ├── scripts/
    │   └── verifyMultiTenant.js # Automated Phase 8 E2E test suite (auth, RBAC, isolation, regressions)
    ├── src/
    │   ├── config/              # env, database (Prisma), socket (tenant-scoped Socket.IO)
    │   ├── controllers/         # HTTP controllers
    │   ├── services/            # Tenant-scoped transactional business logic
    │   ├── routes/              # Modular Express REST routes
    │   ├── middleware/          # auth, csrf, permissionMiddleware, platformAdminMiddleware, validate, error
    │   ├── validators/          # Zod schemas
    │   ├── utils/               # money, calculateTax, dateRange, jwt, tokens, totp, email, audit, number generators
    │   ├── app.js
    │   └── server.js
    └── .env.example
```

---

## 4. Setup & Local Installation

### Prerequisites
- Node.js v20+ (tested on v22)
- PostgreSQL 14+ (tested on PostgreSQL 18)

### 1. Configure Environment Variables

Copy both example files and update values locally (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Key `server/.env` variables:
```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/staydine?schema=public
JWT_SECRET=use_a_long_random_secret_here
JWT_EXPIRES_IN=8h
SESSION_TTL_HOURS=24
PORT=5000
CLIENT_URL=http://localhost:5173
NODE_ENV=development

# Optional Google OAuth 2.0
GOOGLE_CLIENT_ID=

# Recommended in production (32+ chars)
MFA_ENCRYPTION_KEY=

# Optional SMTP (when unset in dev, email links are logged to server console)
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=StayDine <no-reply@staydine.local>
```

`client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=
```

### 2. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 3. Run Migrations, Constraints & Seed

```bash
cd server
node node_modules/prisma/build/index.js generate
node node_modules/prisma/build/index.js migrate deploy
psql "$DATABASE_URL" -f prisma/sql/constraints.sql
npm run prisma:seed
```

### 4. Provision a Platform Super Admin (CLI-Only)

There is no public Super Admin signup. Provision one explicitly via environment variables:

```bash
cd server
SEED_SUPER_ADMIN_EMAIL=superadmin@staydine.local \
SEED_SUPER_ADMIN_PASSWORD="ChangeMe@Strong123!" \
SEED_SUPER_ADMIN_NAME="StayDine Platform Super Admin" \
node prisma/provisionSuperAdmin.js
```

> **Production MFA Policy**: Once signed in, enroll TOTP MFA at `/account/security`. When `NODE_ENV=production`, `/api/platform/*` requires a verified MFA session unconditionally.

### 5. Start Development Servers

```bash
# From repo root (starts both server and client)
npm run dev
```

Or separately:
- Backend API: `http://localhost:5000`
- Frontend App: `http://localhost:5173`

---

## 5. Roles & Permission Matrix

| Role | Scope | Key Capabilities |
|---|---|---|
| **Platform Super Admin** | Platform-wide (`/platform`) | View/approve/reject/suspend/reactivate organizations, manual onboarding, manage subscriptions, platform users, audit logs |
| **BUSINESS_OWNER** | Organization (all branches) | Full control over branches, staff, invitations, settings, taxes, menu, operations, billing, unlimited discounts, reports |
| **BUSINESS_MANAGER** | Assigned branches | Operational management, staff supervision, billing (discounts up to 10%), reports, audit view |
| **RECEPTIONIST** | Assigned branches | Rooms, guests, bookings, check-in/out, room service, billing (discounts up to 10%), reports |
| **WAITER** | Assigned branches | Tables, dining sessions, orders, KOT dispatch, room service, restaurant bills (no discounts) |
| **KITCHEN_STAFF** | Assigned branches | Kitchen Display System queue, menu viewing, KOT status progression |
| **CASHIER** | Assigned branches | Billing, invoices, payment collection/history (discounts up to 10%), reports |

Default seeded tenant accounts (`org_staydine_default` — passwords configurable in `server/.env`):
- `admin@staydine.local` / `Admin@123` (`BUSINESS_OWNER`)
- `reception@staydine.local` / `Manager@123` (`RECEPTIONIST`)
- `waiter@staydine.local` / `Waiter@123` (`WAITER`)

---

## 6. REST API Overview

| Module | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Public Onboarding | `POST /api/public/register-business`, `GET /api/public/registration-status` |
| Auth & Security | `POST /api/auth/login`, `POST /api/auth/google`, `POST /api/auth/mfa/challenge`, `POST /api/auth/logout`, `POST /api/auth/logout-all`, `GET /api/auth/me`, `POST /api/auth/switch-context`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`, `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:sessionId`, `POST /api/auth/mfa/setup`, `POST /api/auth/mfa/verify-setup` |
| Organization & Branches | `GET/PUT /api/organization`, `GET/POST /api/branches`, `PUT /api/branches/:id` |
| Staff & Invitations | `GET /api/staff/roles`, `GET/POST /api/staff`, `PUT /api/staff/:id`, `DELETE /api/staff/:membershipId`, `GET /api/staff/invitations`, `POST /api/staff/invite`, `POST /api/staff/invitations/:id/resend`, `PATCH /api/staff/invitations/:id/revoke`, `GET /api/invitations/preview`, `POST /api/invitations/accept` |
| Platform Super Admin | `GET /api/platform/overview`, `GET /api/platform/organizations`, `POST /api/platform/organizations/manual`, `GET /api/platform/organizations/:id`, `PATCH /api/platform/organizations/:id/(approve\|reject\|suspend\|reactivate)`, `GET /api/platform/users`, `PATCH /api/platform/users/:id/status`, `GET /api/platform/subscriptions`, `PUT /api/platform/subscriptions/:organizationId`, `GET /api/platform/audit-logs` |
| Tables & Dining | `GET/POST /api/tables`, `GET/PUT /api/tables/:id`, `PATCH /api/tables/:id/status`, `POST /api/tables/:id/open-session`, `POST /api/tables/:id/reservations`, `PATCH /api/tables/reservations/:reservationId` |
| Menu | `GET/POST/PUT/DELETE /api/menu/categories`, `GET/POST/PUT/DELETE /api/menu`, `PATCH /api/menu/:id/availability` |
| Orders & KOT | `GET/POST/PUT /api/orders`, `PATCH /api/orders/:id/status`, `GET/POST /api/kot`, `PATCH /api/kot/:id/status` |
| Rooms & Lodging | `GET/POST /api/rooms`, `GET/PUT /api/rooms/:id`, `PATCH /api/rooms/:id/status`, `GET/POST/PUT /api/guests`, `GET /api/bookings/availability`, `GET/POST/PUT /api/bookings`, `PATCH /api/bookings/:id/cancel`, `GET/POST /api/stays`, `POST /api/stays/:id/(check-in\|check-out\|charges)`, `POST /api/room-service/orders`, `GET /api/room-service/orders/:stayId` |
| Billing & Payments | `GET /api/billing/restaurant/sessions`, `GET /api/billing/restaurant/preview/:sessionId`, `POST /api/billing/restaurant/:sessionId`, `GET /api/billing/stay/preview/:stayId`, `POST /api/billing/stay/:stayId`, `GET /api/invoices`, `GET /api/invoices/:id`, `POST/GET /api/payments`, `GET /api/payments/:id` |
| Settings & Reports | `GET/POST/PUT /api/settings/taxes`, `GET/PUT /api/settings/app`, `GET /api/dashboard/stats`, `GET /api/dashboard/revenue`, `GET /api/reports/(revenue\|orders\|bookings\|occupancy)` |

---

## 7. Automated Testing & Verification

Run the comprehensive self-cleaning multi-tenant E2E verification suite (tests registration, email verification, password reset, MFA, Google OAuth guard, invitations, subscription branch cap & upgrade, RBAC across all 7 roles, cross-tenant & branch isolation, Socket.IO isolation, full restaurant & hotel regression workflows, non-double-counting revenue reports, and database baseline cleanup):

```bash
cd server
node scripts/verifyMultiTenant.js
```

Build the frontend production bundle:

```bash
cd client
node node_modules/vite/bin/vite.js build
```

---

## 8. Design System – Warm Ivory + Terracotta

| Token | Hex | Purpose |
|---|---|---|
| Warm Ivory | `#FFFBF5` | Main application background |
| Terracotta | `#C66B4E` (`#A9533B` hover) | Primary actions, active navigation, CTAs |
| Espresso Brown | `#49352B` | Sidebar, headings, primary text |
| Warm Beige | `#EADFD2` | Cards, filter panels, secondary surfaces |
| Sage Green | `#527A62` | Success states, available/vacant/paid indicators |

---

## 9. Deployment Checklist

- Set strong, unique `JWT_SECRET` and `MFA_ENCRYPTION_KEY`.
- Set `NODE_ENV=production` (enables `Secure` HTTP-only cookies and mandatory Super Admin MFA).
- Configure `CLIENT_URL`, `SMTP_*`, and optionally `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID`.
- Run `prisma migrate deploy` and apply `prisma/sql/constraints.sql`.
- Optionally create a dedicated non-owner DB role and apply `prisma/sql/rls.sql` after configuring `app.current_org_id` per transaction.
- Provision your Platform Super Admin with `node server/prisma/provisionSuperAdmin.js` and enroll TOTP MFA immediately.
