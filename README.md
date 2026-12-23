# StayDine – Restaurant & Lodging Management System

StayDine is a complete, full-stack hospitality management platform designed for hotels, restaurants, and boutique resorts offering both dining and lodging services. Built with a **Warm Ivory + Terracotta** boutique design system, it unifies table management, kitchen operations (KOT/KDS), room inventory, conflict-free bookings, guest stays, room-service billing, consolidated invoicing, PDF receipts, and real-time analytics under strict role-based access control.

---

## 1. Key Features

### Restaurant Operations
- **Visual Floor Map (T1–T15+)**: Live table statuses (`Available`, `Occupied`, `Reserved`, `Needs Cleaning`), seating sections, reservation workflows, and Admin layout configuration.
- **Dining Sessions & Orders**: Multi-order dining sessions, category & veg filtering, search, kitchen instructions, unsent-item edits/removals, and immutable item-price snapshots.
- **Kitchen Display System (KDS)**: Real-time Kitchen Order Tickets (KOT) over Socket.IO with `Pending → Preparing → Ready → Served / Cancelled` progression, elapsed timers, and idempotency protection.
- **Menu Management**: Admin CRUD for categories and dishes, stock toggles (`In Stock` / `Out of Stock`), blocking unavailable items from new orders, and safe soft-deactivation to preserve historical bills.
- **Restaurant Billing**: Configurable GST/tax rates, role-restricted discounts, Cash/Card/UPI/Other payments, jsPDF downloads, print support, and automatic `DiningSession → CLOSED` + `Table → NEEDS_CLEANING` transition on full payment.

### Hotel & Lodging Operations
- **Visual Room Grid**: Rooms grouped by Floor or Category (`Standard`, `Deluxe`, `Suite`) with statuses (`Vacant`, `Occupied`, `Reserved`, `Housekeeping`, `Maintenance`).
- **Guest Directory**: Registration, search, booking & stay history, and privacy-first masked ID proof numbers in list views.
- **Concurrency-Safe Bookings**: Half-open date range overlap checks (`[checkInDate, checkOutDate)`) allowing same-day checkout/check-in, capacity & maintenance validation, and PostgreSQL `Serializable` transactions with conflict retry.
- **Guest Check-In & Room Service**: Walk-in or confirmed-booking check-ins with locked nightly tariff snapshots; room-service orders linked strictly to the exact active `GuestStay` ID with automatic KOT dispatch.
- **Consolidated Check-Out**: One unified folio combining lodging nights, room-service orders, and extra room charges (`Laundry`, `Minibar`, `Spa`, `Transport`, etc.), split payment support, unresolved KOT guards (with manager override), and automatic `Room → HOUSEKEEPING` transition.

### Analytics & Administration
- **Centralized Dashboard**: Real database-backed KPIs refreshed live via Socket.IO plus 14-day stacked revenue and trend charts.
- **Reports & Analytics**: Date-filtered Revenue, Occupancy, Bookings, and Top-Selling Orders reports using `Recharts`.
- **No Double-Counting Accounting**: `DINE_IN`, `ROOM_SERVICE`, `LODGING`, and `OTHER` revenue are derived strictly from `InvoiceItem.revenueCategory`, keeping consolidated billing accurate and separate from cashflow collections.
- **Staff Management & Audit Logs**: Admin staff CRUD, role assignment, password resets, deactivation protection, and audit logging across auth, operational, and financial events.

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, JavaScript (ES6+), Tailwind CSS 3, React Router DOM 7, Axios, React Hook Form, Zod, Lucide React, Recharts, Sonner, jsPDF, Socket.IO Client |
| **Backend** | Node.js, Express 4 (ESM), JWT (`staydine_token` HTTP-only cookie + Bearer fallback), `bcryptjs`, Zod, Socket.IO, Helmet, CORS, Morgan, Express Rate Limit |
| **Database** | PostgreSQL, Prisma ORM 6, Prisma Migrate, `Decimal` monetary types |

---

## 3. Architecture & Folder Structure

```text
├── client/
│   ├── src/
│   │   ├── components/common/   # Navbar, Sidebar, Loader, Modal, ConfirmDialog, StatusBadge, ProtectedRoute
│   │   ├── context/             # AuthContext
│   │   ├── hooks/               # useSocket
│   │   ├── layouts/             # DashboardLayout
│   │   ├── pages/
│   │   │   ├── auth/            # Login
│   │   │   ├── restaurant/      # Tables, TableDetails, MenuManagement, OrderManagement, KitchenDisplay
│   │   │   ├── rooms/           # RoomGrid, RoomDetails, BookingManagement, CheckIn, RoomService, CheckOut
│   │   │   ├── guests/          # GuestList, GuestDetails
│   │   │   ├── billing/         # RestaurantBilling, InvoiceList, InvoiceDetails, PaymentHistory
│   │   │   ├── reports/         # Reports (Recharts)
│   │   │   ├── admin/           # StaffManagement, RoomConfiguration, TableConfiguration, Settings
│   │   │   ├── Dashboard.jsx
│   │   │   └── NotFound.jsx
│   │   ├── services/            # Axios API service modules
│   │   ├── utils/               # formatCurrency, dateUtils, generateInvoicePdf, roles, navigation
│   │   ├── App.jsx
│   │   ├── index.css            # Warm Ivory + Terracotta CSS variables & Tailwind utilities
│   │   └── main.jsx
│   └── .env.example
└── server/
    ├── prisma/
    │   ├── schema.prisma        # 22 normalized relational models + enums
    │   ├── seed.js              # Admin, staff, tables T1–T15, 10 rooms, menu, taxes, settings
    │   └── sql/constraints.sql  # Partial unique indexes + btree_gist booking exclusion constraint
    ├── src/
    │   ├── config/              # env, database (Prisma), socket (Socket.IO)
    │   ├── controllers/         # HTTP request/response controllers
    │   ├── services/            # Reusable transactional business logic
    │   ├── routes/              # Modular Express REST routes
    │   ├── middleware/          # auth, role (RBAC), validate (Zod), error handling
    │   ├── validators/          # Zod schemas
    │   ├── utils/               # money (Decimal), calculateTax, dateRange, jwt, audit, number generators
    │   ├── app.js
    │   └── server.js
    └── .env.example
```

---

## 4. Database Design Overview

Core Prisma models (`server/prisma/schema.prisma`):
- **Auth & Audit**: `User`, `AuditLog`, `AppSetting`
- **Restaurant**: `RestaurantTable`, `TableReservation`, `DiningSession`, `MenuCategory`, `MenuItem`, `RestaurantOrder`, `OrderItem`, `KitchenOrderTicket`, `KitchenOrderTicketItem`
- **Lodging**: `Room`, `Guest`, `Booking`, `GuestStay`, `RoomCharge`
- **Billing & Config**: `Invoice`, `InvoiceItem`, `Payment`, `TaxConfiguration`, `Discount`

All monetary fields use `@db.Decimal`. Snapshot columns preserve historical menu item names/prices (`OrderItem`, `InvoiceItem`), nightly room rates (`GuestStay`), and tax rates (`Invoice`).

---

## 5. Setup & Local Installation

### Prerequisites
- Node.js v20+ (tested on v22)
- PostgreSQL 14+ (tested with PostgreSQL 18)

### 1. Configure Environment Variables

Copy both example files and update the values locally (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

`server/.env`:
```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/staydine?schema=public
JWT_SECRET=use_a_long_random_secret_here
JWT_EXPIRES_IN=8h
PORT=5000
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

`client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

### 2. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 3. Run Prisma Migrations, Hardening Constraints & Seed

```bash
cd server
npx prisma generate
npx prisma migrate dev --name init_staydine
psql "$DATABASE_URL" -f prisma/sql/constraints.sql
npm run prisma:seed
```

### 4. Start Backend & Frontend

```bash
# Terminal 1 – Backend API (http://localhost:5000)
npm run dev:server

# Terminal 2 – Frontend App (http://localhost:5173)
npm run dev:client
```

---

## 6. Default Seeded Roles & Credentials

Override seed passwords in `server/.env` before seeding. Defaults from `server/.env.example`:

| Role | Email | Default Password | Access Scope |
|---|---|---|---|
| **ADMIN** | `admin@staydine.local` | `Admin@123` | Full system access, staff, taxes, menu, room/table config, reports |
| **RECEPTIONIST** | `reception@staydine.local` | `Manager@123` | Dashboard, rooms, bookings, guests, check-in/out, room service, billing, reports (discounts up to 10%) |
| **WAITER** | `waiter@staydine.local` | `Waiter@123` | Dashboard, tables, dining sessions, orders, KDS, room service, restaurant billing (no discounts) |

---

## 7. REST API Overview

| Module | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Staff (Admin) | `GET /api/staff`, `POST /api/staff`, `PUT /api/staff/:id` |
| Tables | `GET /api/tables`, `GET /api/tables/:id`, `POST /api/tables`, `PUT /api/tables/:id`, `PATCH /api/tables/:id/status`, `POST /api/tables/:id/open-session`, `POST /api/tables/:id/reservations`, `PATCH /api/tables/reservations/:reservationId` |
| Menu | `GET/POST/PUT/DELETE /api/menu/categories`, `GET/POST/PUT/DELETE /api/menu`, `PATCH /api/menu/:id/availability` |
| Orders & KOT | `GET/POST/PUT /api/orders`, `PATCH /api/orders/:id/status`, `GET/POST /api/kot`, `PATCH /api/kot/:id/status` |
| Rooms | `GET /api/rooms`, `GET /api/rooms/:id`, `POST /api/rooms`, `PUT /api/rooms/:id`, `PATCH /api/rooms/:id/status` |
| Guests | `GET/POST /api/guests`, `GET/PUT /api/guests/:id` |
| Bookings | `GET /api/bookings/availability`, `GET/POST /api/bookings`, `GET/PUT /api/bookings/:id`, `PATCH /api/bookings/:id/cancel` |
| Stays & Room Service | `GET /api/stays`, `GET /api/stays/:id`, `POST /api/stays/check-in`, `POST /api/stays/:id/check-in`, `POST /api/stays/:id/charges`, `POST /api/stays/:id/check-out`, `POST /api/room-service/orders`, `GET /api/room-service/orders/:stayId` |
| Billing & Invoices | `GET /api/billing/restaurant/sessions`, `GET /api/billing/restaurant/preview/:sessionId`, `POST /api/billing/restaurant/:sessionId`, `GET /api/billing/stay/preview/:stayId`, `POST /api/billing/stay/:stayId`, `GET /api/invoices`, `GET /api/invoices/:id` |
| Payments | `POST /api/payments`, `GET /api/payments`, `GET /api/payments/:id` |
| Settings & Taxes | `GET/POST/PUT /api/settings/taxes`, `GET/PUT /api/settings/app` |
| Dashboard & Reports | `GET /api/dashboard/stats`, `GET /api/dashboard/revenue`, `GET /api/reports/revenue`, `GET /api/reports/orders`, `GET /api/reports/bookings`, `GET /api/reports/occupancy` |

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

## 9. Verification & Deployment Notes

- Build frontend: `npm run build:client`
- Start production API: `cd server && NODE_ENV=production npm start` (also runs `secure: true` cookies over HTTPS)
- Before deploying, set strong `JWT_SECRET`, configure `CLIENT_URL` to your production frontend origin, apply `prisma migrate deploy` + `prisma/sql/constraints.sql`, and seed only initial admin credentials via environment variables.
