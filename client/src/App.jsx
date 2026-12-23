import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/common/ProtectedRoute.jsx';
import { DashboardLayout } from './layouts/DashboardLayout.jsx';
import { Login } from './pages/auth/Login.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { ModulePlaceholder } from './pages/ModulePlaceholder.jsx';
import { NotFound } from './pages/NotFound.jsx';
import { ADMIN_ONLY, ALL_ROLES, MANAGEMENT_ROLES, RESTAURANT_ROLES } from './utils/roles.js';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            element={
              <ProtectedRoute allowedRoles={ALL_ROLES}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Phase 3: Restaurant Operations */}
            <Route
              path="/restaurant/tables"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <ModulePlaceholder
                    title="Restaurant Tables"
                    phase="Phase 3"
                    description="Visual floor map (T1–T15), live table status controls, reservations, and dining session management will be built in Phase 3."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant/orders"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <ModulePlaceholder
                    title="Order Management"
                    phase="Phase 3"
                    description="Multi-order dining sessions, category browsing, search, quantity adjustments, kitchen instructions, and price snapshots will be built in Phase 3."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant/kitchen"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <ModulePlaceholder
                    title="Kitchen Display System"
                    phase="Phase 3"
                    description="Real-time Kitchen Order Tickets (KOT) with Pending, Preparing, Ready, Served, and Cancelled workflows powered by Socket.IO will be built in Phase 3."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant/menu"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <ModulePlaceholder
                    title="Menu Management"
                    phase="Phase 3"
                    description="Admin management for menu categories, food items, pricing, availability toggles, and stock control will be built in Phase 3."
                  />
                </ProtectedRoute>
              }
            />

            {/* Phase 4: Restaurant Billing */}
            <Route
              path="/billing/restaurant"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <ModulePlaceholder
                    title="Restaurant Billing"
                    phase="Phase 4"
                    description="Configurable GST calculation, discounts, payment settlement, PDF invoice downloads, and automatic Needs Cleaning table transitions will be built in Phase 4."
                  />
                </ProtectedRoute>
              }
            />

            {/* Phase 5 & 6: Lodging Operations */}
            <Route
              path="/rooms"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <ModulePlaceholder
                    title="Rooms Management"
                    phase="Phase 5"
                    description="Visual room grid grouped by floor and category (Standard, Deluxe, Suite) with status filtering and room configuration will be built in Phase 5."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <ModulePlaceholder
                    title="Booking Management"
                    phase="Phase 5"
                    description="Conflict-free room bookings, walk-in support, availability checks, and check-in/check-out scheduling will be built in Phase 5 & Phase 6."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guests"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <ModulePlaceholder
                    title="Guest Directory"
                    phase="Phase 5"
                    description="Guest registration, search, profile management, and complete booking and stay history will be built in Phase 5."
                  />
                </ProtectedRoute>
              }
            />

            {/* Phase 4 & 6: Centralized Billing */}
            <Route
              path="/billing"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <ModulePlaceholder
                    title="Billing & Invoices"
                    phase="Phase 4 & Phase 6"
                    description="Consolidated restaurant, lodging, and room-service invoicing, payment history, partial settlements, and PDF exports."
                  />
                </ProtectedRoute>
              }
            />

            {/* Phase 7: Analytics & Reports */}
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <ModulePlaceholder
                    title="Reports & Analytics"
                    phase="Phase 7"
                    description="Database-backed Recharts reports separating dine-in, room-service, and lodging revenue with occupancy and booking trends."
                  />
                </ProtectedRoute>
              }
            />

            {/* Admin Modules */}
            <Route
              path="/admin/staff"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <ModulePlaceholder
                    title="Staff Management"
                    phase="Phase 8"
                    description="Create and manage staff accounts, roles, and active status."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <ModulePlaceholder
                    title="System Settings"
                    phase="Phase 4 & Phase 8"
                    description="Configure taxes (GST), discounts, business details, and invoice numbering."
                  />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
