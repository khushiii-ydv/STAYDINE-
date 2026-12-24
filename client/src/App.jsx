import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/common/ProtectedRoute.jsx';
import { DashboardLayout } from './layouts/DashboardLayout.jsx';
import { PlatformLayout } from './layouts/PlatformLayout.jsx';
import { Login } from './pages/auth/Login.jsx';
import { ForgotPassword } from './pages/auth/ForgotPassword.jsx';
import { ResetPassword } from './pages/auth/ResetPassword.jsx';
import { VerifyEmail } from './pages/auth/VerifyEmail.jsx';
import { SecuritySettings } from './pages/auth/SecuritySettings.jsx';
import { RegisterBusiness } from './pages/auth/RegisterBusiness.jsx';
import { RegistrationStatus } from './pages/auth/RegistrationStatus.jsx';
import { AcceptInvitation } from './pages/auth/AcceptInvitation.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Tables } from './pages/restaurant/Tables.jsx';
import { TableDetails } from './pages/restaurant/TableDetails.jsx';
import { MenuManagement } from './pages/restaurant/MenuManagement.jsx';
import { OrderManagement } from './pages/restaurant/OrderManagement.jsx';
import { KitchenDisplay } from './pages/restaurant/KitchenDisplay.jsx';
import { TableConfiguration } from './pages/admin/TableConfiguration.jsx';
import { RoomConfiguration } from './pages/admin/RoomConfiguration.jsx';
import { StaffManagement } from './pages/admin/StaffManagement.jsx';
import { BranchManagement } from './pages/admin/BranchManagement.jsx';
import { Settings } from './pages/admin/Settings.jsx';
import { RestaurantBilling } from './pages/billing/RestaurantBilling.jsx';
import { InvoiceList } from './pages/billing/InvoiceList.jsx';
import { InvoiceDetails } from './pages/billing/InvoiceDetails.jsx';
import { PaymentHistory } from './pages/billing/PaymentHistory.jsx';
import { RoomGrid } from './pages/rooms/RoomGrid.jsx';
import { RoomDetails } from './pages/rooms/RoomDetails.jsx';
import { CheckIn } from './pages/rooms/CheckIn.jsx';
import { RoomService } from './pages/rooms/RoomService.jsx';
import { CheckOut } from './pages/rooms/CheckOut.jsx';
import { BookingManagement } from './pages/rooms/BookingManagement.jsx';
import { GuestList } from './pages/guests/GuestList.jsx';
import { GuestDetails } from './pages/guests/GuestDetails.jsx';
import { Reports } from './pages/reports/Reports.jsx';
import { PlatformOverview } from './pages/platform/PlatformOverview.jsx';
import { PlatformOrganizations } from './pages/platform/PlatformOrganizations.jsx';
import { PlatformOrganizationDetails } from './pages/platform/PlatformOrganizationDetails.jsx';
import { PlatformUsers } from './pages/platform/PlatformUsers.jsx';
import { PlatformSubscriptions } from './pages/platform/PlatformSubscriptions.jsx';
import { PlatformAuditLogs } from './pages/platform/PlatformAuditLogs.jsx';
import { NotFound } from './pages/NotFound.jsx';
import { ADMIN_ONLY, ALL_ROLES, MANAGEMENT_ROLES, RESTAURANT_ROLES } from './utils/roles.js';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register-business" element={<RegisterBusiness />} />
          <Route
            path="/registration-status"
            element={
              <ProtectedRoute allowPendingOrg>
                <RegistrationStatus />
              </ProtectedRoute>
            }
          />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/accept-invitation" element={<AcceptInvitation />} />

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
                  <RoomGrid />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rooms/check-in"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <CheckIn />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rooms/room-service"
              element={
                <ProtectedRoute allowedRoles={RESTAURANT_ROLES}>
                  <RoomService />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rooms/check-out/:stayId"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <CheckOut />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rooms/:id"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <RoomDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/rooms"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <RoomConfiguration />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <BookingManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guests"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <GuestList />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guests/:id"
              element={
                <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                  <GuestDetails />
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
                  <Reports />
                </ProtectedRoute>
              }
            />

            {/* Admin Modules */}
            <Route
              path="/admin/branches"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <BranchManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/staff"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <StaffManagement />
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
            <Route
              path="/account/security"
              element={
                <ProtectedRoute allowedRoles={ALL_ROLES}>
                  <SecuritySettings />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Platform Super Admin Console (separate layout) */}
          <Route
            path="/platform"
            element={
              <ProtectedRoute requirePlatformAdmin>
                <PlatformLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<PlatformOverview />} />
            <Route path="organizations" element={<PlatformOrganizations />} />
            <Route path="organizations/:id" element={<PlatformOrganizationDetails />} />
            <Route path="users" element={<PlatformUsers />} />
            <Route path="subscriptions" element={<PlatformSubscriptions />} />
            <Route path="audit-logs" element={<PlatformAuditLogs />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
