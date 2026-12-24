import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  getClearCsrfCookieOptions,
  getCsrfCookieOptions,
} from '../utils/jwt.js';
import {
  changePassword as changePasswordService,
  forgotPassword as forgotPasswordService,
  getCurrentAuthProfile,
  listUserSessions,
  loginUser,
  loginWithGoogle as loginWithGoogleService,
  logoutAllSessions,
  logoutUser,
  resendVerificationEmail,
  resetPassword as resetPasswordService,
  revokeUserSession,
  setupMfa as setupMfaService,
  switchUserContext,
  verifyAndEnableMfa,
  verifyEmailToken,
  verifyMfaChallenge,
} from '../services/authService.js';

const setSessionCookies = (res, token, csrfToken) => {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
};

const clearSessionCookies = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
  res.clearCookie(CSRF_COOKIE_NAME, getClearCsrfCookieOptions());
};

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await loginUser({
    email,
    password,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.headers['user-agent'] || null,
  });

  if (result.mfaRequired) {
    return sendSuccess(res, {
      message: 'MFA verification required',
      data: result,
    });
  }

  setSessionCookies(res, result.token, result.csrfToken);

  return sendSuccess(res, {
    message: 'Signed in successfully',
    data: {
      user: result.user,
      session: result.session,
      memberships: result.memberships,
      activeOrganization: result.activeOrganization,
      activeBranch: result.activeBranch,
      activeRole: result.activeRole,
      permissions: result.permissions,
      mfaSetupRequired: result.mfaSetupRequired,
    },
  });
});

export const googleLogin = asyncHandler(async (req, res) => {
  const result = await loginWithGoogleService({
    idToken: req.body.idToken,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.headers['user-agent'] || null,
  });

  if (result.mfaRequired) {
    return sendSuccess(res, {
      message: 'MFA verification required',
      data: result,
    });
  }

  setSessionCookies(res, result.token, result.csrfToken);

  return sendSuccess(res, {
    message: 'Signed in with Google',
    data: {
      user: result.user,
      session: result.session,
      memberships: result.memberships,
      activeOrganization: result.activeOrganization,
      activeBranch: result.activeBranch,
      activeRole: result.activeRole,
      permissions: result.permissions,
      mfaSetupRequired: result.mfaSetupRequired,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  await logoutUser({
    userId: req.user?.id,
    sessionId: req.session?.id,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
  });

  clearSessionCookies(res);

  return sendSuccess(res, {
    message: 'Signed out successfully',
  });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await logoutAllSessions({
    userId: req.user.id,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
  });
  clearSessionCookies(res);
  return sendSuccess(res, { message: 'All active sessions have been signed out.' });
});

export const me = asyncHandler(async (req, res) => {
  const profile = await getCurrentAuthProfile(req);
  return sendSuccess(res, {
    message: 'Current user profile fetched',
    data: profile,
  });
});

export const switchContext = asyncHandler(async (req, res) => {
  const context = await switchUserContext({
    req,
    organizationId: req.body.organizationId,
    branchId: req.body.branchId,
  });
  return sendSuccess(res, {
    message: 'Active workspace switched',
    data: context,
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const result = await verifyEmailToken(req.body.token, req.ip);
  return sendSuccess(res, {
    message: 'Email verified successfully. You can now sign in.',
    data: result,
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  await resendVerificationEmail(req.body.email);
  return sendSuccess(res, {
    message: 'If that account requires verification, a new link has been sent.',
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await forgotPasswordService(req.body.email, req.ip);
  return sendSuccess(res, {
    message: 'If an account with that email exists, a password reset link has been sent.',
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await resetPasswordService({
    token: req.body.token,
    newPassword: req.body.newPassword,
    ipAddress: req.ip,
  });
  clearSessionCookies(res);
  return sendSuccess(res, {
    message: 'Password reset successfully. Please sign in with your new password.',
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  await changePasswordService({
    userId: req.user.id,
    currentSessionId: req.session?.id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    message: 'Password changed successfully. Other active sessions were signed out.',
  });
});

export const getSessions = asyncHandler(async (req, res) => {
  const sessions = await listUserSessions(req.user.id, req.session?.id);
  return sendSuccess(res, { message: 'Active sessions fetched', data: { sessions } });
});

export const revokeSession = asyncHandler(async (req, res) => {
  await revokeUserSession({ userId: req.user.id, sessionId: req.params.sessionId });
  return sendSuccess(res, { message: 'Session revoked' });
});

export const setupMfa = asyncHandler(async (req, res) => {
  const data = await setupMfaService(req.user.id);
  return sendSuccess(res, { message: 'MFA setup initialized', data });
});

export const verifyMfaSetup = asyncHandler(async (req, res) => {
  await verifyAndEnableMfa({
    userId: req.user.id,
    sessionId: req.session?.id,
    code: req.body.code,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { message: 'Two-factor authentication enabled' });
});

export const mfaChallenge = asyncHandler(async (req, res) => {
  const result = await verifyMfaChallenge({
    mfaChallengeToken: req.body.mfaChallengeToken,
    code: req.body.code,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.headers['user-agent'] || null,
  });

  setSessionCookies(res, result.token, result.csrfToken);

  return sendSuccess(res, {
    message: 'MFA verified. Signed in successfully.',
    data: {
      user: result.user,
      session: result.session,
      memberships: result.memberships,
      activeOrganization: result.activeOrganization,
      activeBranch: result.activeBranch,
      activeRole: result.activeRole,
      permissions: result.permissions,
      mfaSetupRequired: result.mfaSetupRequired,
    },
  });
});
