import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';
import {
  parseExpiryToMs,
  signAuthToken,
  signMfaChallengeToken,
  verifyMfaChallengeToken,
} from '../utils/jwt.js';
import { generateCsrfToken, generateOpaqueToken, hashToken } from '../utils/tokens.js';
import {
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateTotpSecret,
  verifyTotpCode,
} from '../utils/totp.js';
import { sendEmail } from '../utils/email.js';
import { formatSafeUser, loadUserMemberships, SAFE_USER_SELECT } from '../middleware/authMiddleware.js';
import { recordAuditLog } from '../utils/audit.js';

const SALT_ROUNDS = 12;

let googleClient = null;
const getGoogleClient = () => {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError('Google Sign-In is not configured on this server.', 503);
  }
  if (!googleClient) {
    googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);
  }
  return googleClient;
};

export const sanitizeUser = formatSafeUser;

const resolveDefaultContext = (memberships = []) => {
  const activeMembership =
    memberships.find((m) => m.organization.status === 'APPROVED') || memberships[0] || null;
  const activeBranch = activeMembership
    ? activeMembership.branches.find((b) => b.isDefault) || activeMembership.branches[0] || null
    : null;
  return { activeMembership, activeBranch };
};

export const createAuthSession = async ({
  user,
  ipAddress = null,
  userAgent = null,
  mfaVerified = false,
  preferredOrgId = null,
  preferredBranchId = null,
}) => {
  const memberships = await loadUserMemberships(user.id);
  let { activeMembership, activeBranch } = resolveDefaultContext(memberships);

  if (preferredOrgId) {
    const match = memberships.find((m) => m.organizationId === preferredOrgId);
    if (match) {
      activeMembership = match;
      activeBranch =
        (preferredBranchId && match.branches.find((b) => b.id === preferredBranchId)) ||
        match.branches.find((b) => b.isDefault) ||
        match.branches[0] ||
        null;
    }
  }

  const opaqueSecret = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + parseExpiryToMs(env.JWT_EXPIRES_IN));

  const session = await prisma.authSession.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(opaqueSecret),
      activeOrganizationId: activeMembership?.organizationId || null,
      activeBranchId: activeBranch?.id || null,
      mfaVerified,
      ipAddress,
      userAgent: userAgent ? String(userAgent).slice(0, 300) : null,
      expiresAt,
    },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = signAuthToken({
    sub: user.id,
    sid: session.id,
    tv: user.tokenVersion ?? 0,
    role: user.role,
    email: user.email,
  });

  const csrfToken = generateCsrfToken();

  return {
    user: formatSafeUser(user),
    token,
    csrfToken,
    session: {
      id: session.id,
      activeOrganizationId: session.activeOrganizationId,
      activeBranchId: session.activeBranchId,
      mfaVerified: session.mfaVerified,
    },
    memberships,
    activeOrganization: activeMembership?.organization || null,
    activeBranch,
    activeRole: activeMembership?.roleKey || null,
    permissions: activeMembership?.permissions || [],
    mfaSetupRequired: Boolean(user.isPlatformAdmin && !user.mfaEnabled),
  };
};

export const loginUser = async ({ email, password, ipAddress, userAgent }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user || !user.passwordHash) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('This account has been deactivated. Contact your administrator.', 403);
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    await recordAuditLog({
      userId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
      metadata: { reason: 'Invalid password' },
    });
    throw new AppError('Invalid email or password.', 401);
  }

  // Require MFA challenge for Platform Super Admins who have enrolled MFA
  if (user.isPlatformAdmin && user.mfaEnabled) {
    return {
      mfaRequired: true,
      mfaChallengeToken: signMfaChallengeToken(user.id),
      user: {
        email: user.email,
        fullName: user.fullName,
      },
    };
  }

  const authPayload = await createAuthSession({
    user,
    ipAddress,
    userAgent,
    mfaVerified: false,
  });

  await recordAuditLog({
    organizationId: authPayload.activeOrganization?.id || null,
    branchId: authPayload.activeBranch?.id || null,
    userId: user.id,
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
    metadata: { method: 'password', isPlatformAdmin: user.isPlatformAdmin },
  });

  return { mfaRequired: false, ...authPayload };
};

export const loginWithGoogle = async ({ idToken, ipAddress, userAgent }) => {
  const client = getGoogleClient();

  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
  } catch {
    throw new AppError('Google sign-in token is invalid or expired.', 401);
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new AppError('Google account payload is missing required identity fields.', 401);
  }

  if (!payload.email_verified) {
    throw new AppError('Your Google email address must be verified before signing in.', 403);
  }

  // Explicit issuer check
  if (payload.iss !== 'accounts.google.com' && payload.iss !== 'https://accounts.google.com') {
    throw new AppError('Invalid Google token issuer.', 401);
  }

  const email = payload.email.trim().toLowerCase();
  const googleId = payload.sub;

  let user = await prisma.user.findUnique({ where: { googleId } });

  if (!user) {
    const existingByEmail = await prisma.user.findUnique({ where: { email } });
    if (!existingByEmail) {
      // Security rule: Google authentication alone never grants organization membership.
      // Reject unknown emails unless registered as a business owner or invited as staff.
      throw new AppError(
        'No StayDine account is linked to this Google email. Register your business or accept a staff invitation first.',
        403
      );
    }

    if (!existingByEmail.isActive) {
      throw new AppError('This account has been deactivated.', 403);
    }

    // Securely link Google identity only to an existing user with matching verified email
    user = await prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        googleId,
        emailVerified: true,
        emailVerifiedAt: existingByEmail.emailVerifiedAt || new Date(),
        avatarUrl: existingByEmail.avatarUrl || payload.picture || null,
      },
    });
  }

  if (!user.isActive) {
    throw new AppError('This account has been deactivated.', 403);
  }

  if (user.isPlatformAdmin && user.mfaEnabled) {
    return {
      mfaRequired: true,
      mfaChallengeToken: signMfaChallengeToken(user.id),
      user: { email: user.email, fullName: user.fullName },
    };
  }

  const authPayload = await createAuthSession({
    user,
    ipAddress,
    userAgent,
    mfaVerified: false,
  });

  await recordAuditLog({
    organizationId: authPayload.activeOrganization?.id || null,
    branchId: authPayload.activeBranch?.id || null,
    userId: user.id,
    action: 'AUTH_LOGIN_GOOGLE',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
  });

  return { mfaRequired: false, ...authPayload };
};

export const logoutUser = async ({ userId, sessionId, ipAddress }) => {
  if (sessionId) {
    await prisma.authSession
      .update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }

  if (userId) {
    await recordAuditLog({
      userId,
      action: 'AUTH_LOGOUT',
      entityType: 'User',
      entityId: userId,
      ipAddress,
    });
  }
};

export const logoutAllSessions = async ({ userId, ipAddress }) => {
  await prisma.$transaction([
    prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    }),
  ]);

  await recordAuditLog({
    userId,
    action: 'AUTH_LOGOUT_ALL',
    entityType: 'User',
    entityId: userId,
    ipAddress,
  });
};

export const getCurrentAuthProfile = async (req) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: SAFE_USER_SELECT,
  });

  if (!user || !user.isActive) {
    throw new AppError('Account not found or inactive.', 404);
  }

  const memberships = await loadUserMemberships(user.id);
  const activeMembership =
    (req.session?.activeOrganizationId
      ? memberships.find((m) => m.organizationId === req.session.activeOrganizationId)
      : null) ||
    memberships.find((m) => m.organization.status === 'APPROVED') ||
    memberships[0] ||
    null;

  const activeBranch = activeMembership
    ? (req.session?.activeBranchId
        ? activeMembership.branches.find((b) => b.id === req.session.activeBranchId)
        : null) ||
      activeMembership.branches.find((b) => b.isDefault) ||
      activeMembership.branches[0] ||
      null
    : null;

  return {
    user: formatSafeUser(user),
    session: req.session
      ? {
          id: req.session.id,
          activeOrganizationId: activeMembership?.organizationId || null,
          activeBranchId: activeBranch?.id || null,
          mfaVerified: Boolean(req.session.mfaVerified),
        }
      : null,
    memberships,
    activeOrganization: activeMembership?.organization || null,
    activeBranch,
    activeRole: activeMembership?.roleKey || null,
    permissions: activeMembership?.permissions || [],
    mfaSetupRequired: Boolean(user.isPlatformAdmin && !user.mfaEnabled),
  };
};

export const switchUserContext = async ({ req, organizationId, branchId }) => {
  const targetOrgId = organizationId || req.activeOrganization?.id;
  const membership = req.memberships.find((m) => m.organizationId === targetOrgId);

  if (!membership) {
    throw new AppError('You do not belong to the requested organization.', 403);
  }

  let targetBranch = null;
  if (branchId) {
    targetBranch = membership.branches.find((b) => b.id === branchId);
    if (!targetBranch) {
      throw new AppError('You do not have access to the requested branch.', 403);
    }
  } else {
    targetBranch =
      membership.branches.find((b) => b.isDefault) || membership.branches[0] || null;
  }

  if (req.session?.id) {
    await prisma.authSession.update({
      where: { id: req.session.id },
      data: {
        activeOrganizationId: membership.organizationId,
        activeBranchId: targetBranch?.id || null,
      },
    });
  }

  return {
    activeOrganization: membership.organization,
    activeBranch: targetBranch,
    activeRole: membership.roleKey,
    permissions: membership.permissions,
  };
};

export const createAndSendVerificationToken = async ({ user, type, ttlMinutes = 60 }) => {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  await prisma.verificationToken.updateMany({
    where: { userId: user.id, type, usedAt: null },
    data: { usedAt: new Date() },
  });

  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      type,
      tokenHash,
      expiresAt,
    },
  });

  const actionPath =
    type === 'EMAIL_VERIFICATION' ? '/verify-email' : '/reset-password';
  const actionUrl = `${env.CLIENT_URL}${actionPath}?token=${encodeURIComponent(rawToken)}`;

  const subject =
    type === 'EMAIL_VERIFICATION'
      ? 'Verify your StayDine email address'
      : 'Reset your StayDine password';

  const text =
    type === 'EMAIL_VERIFICATION'
      ? `Hello ${user.fullName}, please verify your StayDine email address by opening: ${actionUrl} (expires in ${ttlMinutes} minutes).`
      : `Hello ${user.fullName}, reset your StayDine password using this link: ${actionUrl} (expires in ${ttlMinutes} minutes). If you did not request this, you can safely ignore this email.`;

  await sendEmail({
    to: user.email,
    subject,
    text,
    devActionUrl: actionUrl,
  });

  return { expiresAt };
};

export const verifyEmailToken = async (rawToken, ipAddress) => {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !record ||
    record.type !== 'EMAIL_VERIFICATION' ||
    record.usedAt ||
    record.expiresAt < new Date()
  ) {
    throw new AppError('This verification link is invalid or has expired.', 400);
  }

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: {
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
    }),
  ]);

  await recordAuditLog({
    userId: record.userId,
    action: 'AUTH_EMAIL_VERIFIED',
    entityType: 'User',
    entityId: record.userId,
    ipAddress,
  });

  return { email: record.user.email };
};

export const resendVerificationEmail = async (email) => {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive || user.emailVerified) {
    return; // Generic no-op prevents email enumeration
  }
  await createAndSendVerificationToken({ user, type: 'EMAIL_VERIFICATION', ttlMinutes: 60 * 24 });
};

export const forgotPassword = async (email, ipAddress) => {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive) {
    return; // Generic response prevents email enumeration
  }
  await createAndSendVerificationToken({ user, type: 'PASSWORD_RESET', ttlMinutes: 30 });
  await recordAuditLog({
    userId: user.id,
    action: 'AUTH_PASSWORD_RESET_REQUESTED',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
  });
};

export const resetPassword = async ({ token, newPassword, ipAddress }) => {
  const tokenHash = hashToken(token);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (
    !record ||
    record.type !== 'PASSWORD_RESET' ||
    record.usedAt ||
    record.expiresAt < new Date()
  ) {
    throw new AppError('This password reset link is invalid or has expired.', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
    }),
    prisma.authSession.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId: record.userId,
    action: 'AUTH_PASSWORD_RESET_COMPLETED',
    entityType: 'User',
    entityId: record.userId,
    ipAddress,
  });
};

export const changePassword = async ({ userId, currentSessionId, currentPassword, newPassword, ipAddress }) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.passwordHash) {
    throw new AppError('Password login is not configured for this account.', 400);
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError('Current password is incorrect.', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    }),
    prisma.authSession.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId,
    action: 'AUTH_PASSWORD_CHANGED',
    entityType: 'User',
    entityId: userId,
    ipAddress,
  });
};

export const listUserSessions = async (userId, currentSessionId = null) => {
  const sessions = await prisma.authSession.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      ipAddress: true,
      userAgent: true,
      mfaVerified: true,
      lastUsedAt: true,
      createdAt: true,
      expiresAt: true,
    },
    orderBy: { lastUsedAt: 'desc' },
  });

  return sessions.map((s) => ({
    ...s,
    isCurrent: s.id === currentSessionId,
  }));
};

export const revokeUserSession = async ({ userId, sessionId }) => {
  const session = await prisma.authSession.findFirst({
    where: { id: sessionId, userId },
  });
  if (!session) {
    throw new AppError('Session not found.', 404);
  }
  await prisma.authSession.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  });
};

// MFA (TOTP)
export const setupMfa = async (userId) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('User not found.', 404);

  const secret = generateTotpSecret();
  const otpAuthUri = buildOtpAuthUri({ secret, email: user.email, issuer: 'StayDine' });

  await prisma.user.update({
    where: { id: userId },
    data: { mfaSecretEnc: encryptSecret(secret) },
  });

  return { secret, otpAuthUri };
};

export const verifyAndEnableMfa = async ({ userId, sessionId, code, ipAddress }) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.mfaSecretEnc) {
    throw new AppError('Start MFA setup before verifying a code.', 400);
  }

  const secret = decryptSecret(user.mfaSecretEnc);
  if (!verifyTotpCode(secret, code)) {
    throw new AppError('Invalid authenticator code. Please try again.', 400);
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: true },
    }),
    ...(sessionId
      ? [
          prisma.authSession.update({
            where: { id: sessionId },
            data: { mfaVerified: true },
          }),
        ]
      : []),
  ]);

  await recordAuditLog({
    userId,
    action: 'AUTH_MFA_ENABLED',
    entityType: 'User',
    entityId: userId,
    ipAddress,
  });
};

export const verifyMfaChallenge = async ({ mfaChallengeToken, code, ipAddress, userAgent }) => {
  const decoded = verifyMfaChallengeToken(mfaChallengeToken);
  const user = await prisma.user.findUnique({ where: { id: decoded.sub } });

  if (!user || !user.isActive || !user.mfaEnabled || !user.mfaSecretEnc) {
    throw new AppError('Invalid MFA challenge state.', 401);
  }

  const secret = decryptSecret(user.mfaSecretEnc);
  if (!verifyTotpCode(secret, code)) {
    throw new AppError('Invalid 6-digit authenticator code.', 401);
  }

  const authPayload = await createAuthSession({
    user,
    ipAddress,
    userAgent,
    mfaVerified: true,
  });

  await recordAuditLog({
    userId: user.id,
    action: 'AUTH_LOGIN_MFA_VERIFIED',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
  });

  return authPayload;
};
