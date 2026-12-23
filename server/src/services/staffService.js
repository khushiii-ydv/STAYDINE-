import bcrypt from 'bcryptjs';
import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { SAFE_USER_SELECT } from '../middleware/authMiddleware.js';
import { recordAuditLog } from '../utils/audit.js';

const SALT_ROUNDS = 12;

export const listStaff = async ({ role, search } = {}) => {
  const where = {};
  if (role) where.role = role;
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { fullName: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
    ];
  }

  return prisma.user.findMany({
    where,
    select: SAFE_USER_SELECT,
    orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
  });
};

export const createStaff = async (data, adminUserId, ipAddress) => {
  const existing = await prisma.user.findUnique({
    where: { email: data.email.toLowerCase() },
  });

  if (existing) {
    throw new AppError('A staff account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      fullName: data.fullName,
      email: data.email.toLowerCase(),
      phone: data.phone || null,
      role: data.role,
      passwordHash,
      isActive: true,
    },
    select: SAFE_USER_SELECT,
  });

  await recordAuditLog({
    userId: adminUserId,
    action: 'STAFF_CREATED',
    entityType: 'User',
    entityId: user.id,
    metadata: { email: user.email, role: user.role },
    ipAddress,
  });

  return user;
};

export const updateStaff = async (targetUserId, data, adminUserId, ipAddress) => {
  const existing = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!existing) {
    throw new AppError('Staff account not found.', 404);
  }

  if (targetUserId === adminUserId && data.isActive === false) {
    throw new AppError('You cannot deactivate your own administrator account.', 409);
  }

  if (targetUserId === adminUserId && data.role && data.role !== 'ADMIN') {
    throw new AppError('You cannot remove the Administrator role from your own account.', 409);
  }

  const updateData = {
    ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
    ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
    ...(data.role !== undefined ? { role: data.role } : {}),
    ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
  };

  if (data.password) {
    updateData.passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: updateData,
    select: SAFE_USER_SELECT,
  });

  await recordAuditLog({
    userId: adminUserId,
    action: 'STAFF_UPDATED',
    entityType: 'User',
    entityId: targetUserId,
    metadata: {
      role: updated.role,
      isActive: updated.isActive,
      passwordReset: Boolean(data.password),
    },
    ipAddress,
  });

  return updated;
};
