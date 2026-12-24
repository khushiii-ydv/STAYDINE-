import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { authService } from '../services/authService.js';
import { setUnauthorizedHandler } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [activeOrganization, setActiveOrganization] = useState(null);
  const [activeBranch, setActiveBranch] = useState(null);
  const [activeRole, setActiveRole] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [mfaSetupRequired, setMfaSetupRequired] = useState(false);
  const [loading, setLoading] = useState(true);

  const clearAuthState = useCallback(() => {
    setUser(null);
    setSession(null);
    setMemberships([]);
    setActiveOrganization(null);
    setActiveBranch(null);
    setActiveRole(null);
    setPermissions([]);
    setMfaSetupRequired(false);
  }, []);

  const applyAuthPayload = useCallback((payload) => {
    setUser(payload.user || null);
    setSession(payload.session || null);
    setMemberships(payload.memberships || []);
    setActiveOrganization(payload.activeOrganization || null);
    setActiveBranch(payload.activeBranch || null);
    setActiveRole(payload.activeRole || null);
    setPermissions(payload.permissions || []);
    setMfaSetupRequired(Boolean(payload.mfaSetupRequired));
    return payload.user || null;
  }, []);

  const handleSessionExpired = useCallback(
    (message) => {
      clearAuthState();
      toast.error(message || 'Your session has expired. Please sign in again.');
    },
    [clearAuthState]
  );

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionExpired]);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await authService.getCurrentUser();
      return applyAuthPayload(profile);
    } catch {
      clearAuthState();
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyAuthPayload, clearAuthState]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (credentials) => {
      const result = await authService.login(credentials);
      if (result.mfaRequired) {
        return result;
      }
      applyAuthPayload(result);
      return result;
    },
    [applyAuthPayload]
  );

  const googleLogin = useCallback(
    async (idToken) => {
      const result = await authService.googleLogin(idToken);
      if (result.mfaRequired) {
        return result;
      }
      applyAuthPayload(result);
      return result;
    },
    [applyAuthPayload]
  );

  const completeMfaChallenge = useCallback(
    async ({ mfaChallengeToken, code }) => {
      const result = await authService.completeMfaChallenge({ mfaChallengeToken, code });
      applyAuthPayload(result);
      return result;
    },
    [applyAuthPayload]
  );

  const switchContext = useCallback(async (payload) => {
    const context = await authService.switchContext(payload);
    setActiveOrganization(context.activeOrganization || null);
    setActiveBranch(context.activeBranch || null);
    setActiveRole(context.activeRole || null);
    setPermissions(context.permissions || []);
    return context;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const hasRole = useCallback(
    (allowedRoles) => {
      if (!user) return false;
      if (user.isPlatformAdmin) return true;
      if (!allowedRoles || allowedRoles.length === 0) return true;
      return allowedRoles.includes(user.role);
    },
    [user]
  );

  const hasPermission = useCallback(
    (permissionKeyOrList) => {
      if (!user) return false;
      if (user.isPlatformAdmin || activeRole?.key === 'BUSINESS_OWNER') return true;
      if (!permissionKeyOrList) return true;
      if (Array.isArray(permissionKeyOrList)) {
        if (permissionKeyOrList.length === 0) return true;
        return permissionKeyOrList.some((perm) => permissions.includes(perm));
      }
      return permissions.includes(permissionKeyOrList);
    },
    [user, activeRole, permissions]
  );

  const value = useMemo(
    () => ({
      user,
      session,
      memberships,
      activeOrganization,
      activeBranch,
      activeRole,
      permissions,
      mfaSetupRequired,
      loading,
      isAuthenticated: Boolean(user),
      login,
      googleLogin,
      completeMfaChallenge,
      switchContext,
      logout,
      hasRole,
      hasPermission,
      refreshUser,
    }),
    [
      user,
      session,
      memberships,
      activeOrganization,
      activeBranch,
      activeRole,
      permissions,
      mfaSetupRequired,
      loading,
      login,
      googleLogin,
      completeMfaChallenge,
      switchContext,
      logout,
      hasRole,
      hasPermission,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
