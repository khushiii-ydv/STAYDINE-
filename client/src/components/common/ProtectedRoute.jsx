import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Loader } from './Loader.jsx';
import { formatRoleLabel } from '../../utils/roles.js';

export function ProtectedRoute({
  allowedRoles,
  requiredPermissions,
  allowPendingOrg = false,
  requirePlatformAdmin = false,
  children,
}) {
  const {
    user,
    activeOrganization,
    activeRole,
    loading,
    isAuthenticated,
    hasRole,
    hasPermission,
  } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loader fullScreen label="Verifying your StayDine session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requirePlatformAdmin && !user.isPlatformAdmin) {
    return (
      <div className="mx-auto max-w-lg py-16 px-4 text-center">
        <div className="sd-card p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta-soft text-status-occupied">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl text-espresso mb-2">Platform Admin Only</h2>
          <p className="text-sm text-espresso-muted leading-relaxed mb-6">
            This area is restricted to authorized StayDine Platform Super Administrators.
          </p>
          <Link to="/dashboard" className="sd-btn-primary">
            <ArrowLeft className="h-4 w-4" />
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (
    !requirePlatformAdmin &&
    !allowPendingOrg &&
    !user.isPlatformAdmin &&
    (!activeOrganization || activeOrganization.status !== 'APPROVED')
  ) {
    return <Navigate to="/registration-status" replace />;
  }

  const deniedByPermission = requiredPermissions?.length
    ? !hasPermission(requiredPermissions)
    : false;
  const deniedByRole = !requiredPermissions?.length && allowedRoles ? !hasRole(allowedRoles) : false;

  if (deniedByPermission || deniedByRole) {
    return (
      <div className="mx-auto max-w-lg py-16 px-4 text-center">
        <div className="sd-card p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta-soft text-status-occupied">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl text-espresso mb-2">Access Restricted</h2>
          <p className="text-sm text-espresso-muted leading-relaxed mb-6">
            Your current role ({formatRoleLabel(activeRole, user.role)}) does not have permission
            to open this module. Contact your Business Owner or Manager if you need access.
          </p>
          <Link to="/dashboard" className="sd-btn-primary">
            <ArrowLeft className="h-4 w-4" />
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
