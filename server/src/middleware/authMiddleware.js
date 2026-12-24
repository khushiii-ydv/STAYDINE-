import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  getClearCookieOptions,
  getClearCsrfCookieOptions,
  verifyAuthToken,
} from '../utils/jwt.js';

export const SAFE_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  isPlatformAdmin: true,
  emailVerified: true,
  emailVerifiedAt: true,
  avatarUrl: true,
  googleId: true,
  mfaEnabled: true,
  tokenVersion: true,
  lastLoginAt: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

export const formatSafeUser = (user) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isPlatformAdmin: Boolean(user.isPlatformAdmin),
  emailVerified: Boolean(user.emailVerified),
  emailVerifiedAt: user.emailVerifiedAt || null,
  avatarUrl: user.avatarUrl || null,
  googleLinked: Boolean(user.googleId),
  mfaEnabled: Boolean(user.mfaEnabled),
  lastLoginAt: user.lastLoginAt || null,
  isActive: Boolean(user.isActive),
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const loadUserMemberships = async (userId) => {
  const memberships = await prisma.membership.findMany({
    where: { userId, isActive: true },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          businessType: true,
          status: true,
          isActive: true,
          branches: {
            where: { isActive: true },
            select: {
              id: true,
              name: true,
              code: true,
              isDefault: true,
              isActive: true,
            },
            orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
          },
        },
      },
      role: {
        include: {
          permissions: {
            include: {
              permission: { select: { key: true } },
            },
          },
        },
      },
      branches: {
        include: {
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
              isDefault: true,
              isActive: true,
            },
          },
        },
      },
    },
    orderBy: { joinedAt: 'asc' },
  });

  return memberships.map((m) => {
    const allowedBranches = m.allBranches
      ? m.organization.branches
      : m.branches.map((mb) => mb.branch).filter((b) => b && b.isActive);

    return {
      id: m.id,
      organizationId: m.organizationId,
      organization: {
        id: m.organization.id,
        name: m.organization.name,
        slug: m.organization.slug,
        businessType: m.organization.businessType,
        status: m.organization.status,
        isActive: m.organization.isActive,
      },
      roleKey: m.role.key,
      roleName: m.role.name,
      allBranches: m.allBranches,
      branches: allowedBranches,
      permissions: m.role.permissions.map((rp) => rp.permission.key),
    };
  });
};

const clearAuthCookies = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
  res.clearCookie(CSRF_COOKIE_NAME, getClearCsrfCookieOptions());
};

const extractToken = (req) => {
  if (req.cookies?.[AUTH_COOKIE_NAME]) {
    return { token: req.cookies[AUTH_COOKIE_NAME], fromCookie: true };
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), fromCookie: false };
  }

  return { token: null, fromCookie: false };
};

export const authenticate = async (req, res, next) => {
  try {
    const { token, fromCookie } = extractToken(req);

    if (!token) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch (error) {
      clearAuthCookies(res);
      if (error.name === 'TokenExpiredError') {
        throw new AppError('Your session has expired. Please sign in again.', 401);
      }
      throw new AppError('Invalid authentication session. Please sign in again.', 401);
    }

    if (!decoded?.sub || decoded?.purpose === 'mfa_challenge') {
      clearAuthCookies(res);
      throw new AppError('Invalid authentication payload.', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: SAFE_USER_SELECT,
    });

    if (!user || !user.isActive) {
      clearAuthCookies(res);
      throw new AppError('Account is inactive or no longer exists.', 401);
    }

    if (typeof decoded.tv === 'number' && decoded.tv !== user.tokenVersion) {
      clearAuthCookies(res);
      throw new AppError('Your session has been revoked. Please sign in again.', 401);
    }

    let session = null;
    if (decoded.sid) {
      session = await prisma.authSession.findUnique({
        where: { id: decoded.sid },
        select: {
          id: true,
          userId: true,
          activeOrganizationId: true,
          activeBranchId: true,
          mfaVerified: true,
          expiresAt: true,
          revokedAt: true,
        },
      });

      if (
        !session ||
        session.userId !== user.id ||
        session.revokedAt ||
        session.expiresAt < new Date()
      ) {
        clearAuthCookies(res);
        throw new AppError('Your session has expired or was signed out. Please sign in again.', 401);
      }

      // Throttled touch of lastUsedAt (non-blocking)
      prisma.authSession
        .update({
          where: { id: session.id },
          data: { lastUsedAt: new Date() },
        })
        .catch(() => {});
    }

    const memberships = await loadUserMemberships(user.id);
    const activeMembership =
      (session?.activeOrganizationId
        ? memberships.find((m) => m.organizationId === session.activeOrganizationId)
        : null) ||
      memberships.find((m) => m.organization.status === 'APPROVED') ||
      memberships[0] ||
      null;

    const activeBranch = activeMembership
      ? (session?.activeBranchId
          ? activeMembership.branches.find((b) => b.id === session.activeBranchId)
          : null) ||
        activeMembership.branches.find((b) => b.isDefault) ||
        activeMembership.branches[0] ||
        null
      : null;

    req.authFromCookie = fromCookie;
    req.user = formatSafeUser(user);
    req.session = session;
    req.memberships = memberships;
    req.activeMembership = activeMembership;
    req.activeOrganization = activeMembership?.organization || null;
    req.activeBranch = activeBranch;
    req.permissions = new Set(activeMembership?.permissions || []);

    return next();
  } catch (error) {
    return next(error);
  }
};

export const optionalAuthenticate = async (req, _res, next) => {
  try {
    const { token } = extractToken(req);
    if (!token) return next();

    const decoded = verifyAuthToken(token);
    if (!decoded?.sub || decoded?.purpose === 'mfa_challenge') return next();

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: SAFE_USER_SELECT,
    });

    if (user?.isActive) {
      req.user = formatSafeUser(user);
      if (decoded.sid) {
        req.session = await prisma.authSession.findUnique({
          where: { id: decoded.sid },
          select: { id: true, userId: true, activeOrganizationId: true, activeBranchId: true },
        });
      }
    }
  } catch {
    // Ignore invalid/expired token for optional auth (e.g. logout)
  }
  return next();
};
