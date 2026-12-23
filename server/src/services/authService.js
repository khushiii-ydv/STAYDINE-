import bcrypt from 'bcryptjs';
import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { signAuthToken } from '../utils/jwt.js';
import { SAFE_USER_SELECT } from '../middleware/authMiddleware.js';

export const sanitizeUser = (user) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const writeAuditLog = async ({ userId, action, entityId, ipAddress, metadata }) => {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userId || null,
        action,
        entityType: 'User',
        entityId: entityId || null,
        ipAddress: ipAddress || null,
        metadata: metadata || undefined,
      },
    });
  } catch (error) {
    console.warn('[audit] Failed to record auth audit log:', error.message);
  }
};

export const loginUser = async ({ email, password, ipAddress }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('This staff account has been deactivated. Contact an administrator.', 403);
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signAuthToken({
    sub: user.id,
    role: user.role,
    email: user.email,
  });

  await writeAuditLog({
    userId: user.id,
    action: 'AUTH_LOGIN',
    entityId: user.id,
    ipAddress,
    metadata: { role: user.role },
  });

  return {
    user: sanitizeUser(user),
    token,
  };
};

export const logoutUser = async ({ userId, ipAddress }) => {
  if (!userId) return;
  await writeAuditLog({
    userId,
    action: 'AUTH_LOGOUT',
    entityId: userId,
    ipAddress,
  });
};

export const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT,
  });

  if (!user || !user.isActive) {
    throw new AppError('Account not found or inactive.', 404);
  }

  return user;
};
