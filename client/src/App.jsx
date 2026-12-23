import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/common/ProtectedRoute.jsx';
import { DashboardLayout } from './layouts/DashboardLayout.jsx';
import { Login } from './pages/auth/Login.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Tables } from './pages/restaurant/Tables.jsx';
import { TableDetails } from './pages/restaurant/TableDetails.jsx';
import { MenuManagement } from './pages/restaurant/MenuManagement.jsx';
import { OrderManagement } from './pages/restaurant/OrderManagement.jsx';
import { KitchenDisplay } from './pages/restaurant/KitchenDisplay.jsx';
import { TableConfiguration } from './pages/admin/TableConfiguration.jsx';
import { Settings } from './pages/admin/Settings.jsx';
import { RestaurantBilling } from './pages/billing/RestaurantBilling.jsx';
import { InvoiceList } from './pages/billing/InvoiceList.jsx';
import { InvoiceDetails } from './pages/billing/InvoiceDetails.jsx';
import { PaymentHistory } from './pages/billing/PaymentHistory.jsx';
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
                  <Tables />
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant/tables/:id"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <TableDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant/orders"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <OrderManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant/kitchen"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <KitchenDisplay />
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant/menu"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <MenuManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/tables"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <TableConfiguration />
                </ProtectedRoute>
              }
            />

            {/* Phase 4: Restaurant Billing */}
            <Route
              path="/billing/restaurant"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <RestaurantBilling />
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
                  <InvoiceList />
                </ProtectedRoute>
              }
            />
            <Route
              path="/billing/invoices/:id"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <InvoiceDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/billing/payments"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <PaymentHistory />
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
                  <Settings />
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
