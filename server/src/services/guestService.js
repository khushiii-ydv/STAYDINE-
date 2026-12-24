import { prisma } from '../config/database.js';
import { getBranchWhere } from '../middleware/permissionMiddleware.js';
import { AppError } from '../utils/apiResponse.js';
import { maskIdProof } from '../utils/dateRange.js';
import { recordAuditLog } from '../utils/audit.js';

const formatGuestListRow = (guest) => ({
  id: guest.id,
  fullName: guest.fullName,
  phone: guest.phone,
  email: guest.email,
  idProofType: guest.idProofType,
  idProofMasked: maskIdProof(guest.idProofNumber),
  address: guest.address,
  createdAt: guest.createdAt,
  updatedAt: guest.updatedAt,
  _count: guest._count,
});

export const listGuests = async (scope, { search, page = 1, limit = 25 } = {}) => {
  const where = { organizationId: scope.organizationId };
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { fullName: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const skip = (safePage - 1) * safeLimit;

  const [guests, total] = await Promise.all([
    prisma.guest.findMany({
      where,
      include: {
        _count: {
          select: { bookings: true, stays: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: safeLimit,
    }),
    prisma.guest.count({ where }),
  ]);

  return {
    guests: guests.map(formatGuestListRow),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
};

export const getGuestById = async (scope, id) => {
  const branchWhere = getBranchWhere(scope);
  const guest = await prisma.guest.findFirst({
    where: { id, organizationId: scope.organizationId },
    include: {
      bookings: {
        where: branchWhere,
        include: {
          room: { select: { id: true, roomNumber: true, floor: true, category: true } },
        },
        orderBy: { checkInDate: 'desc' },
      },
      stays: {
        where: branchWhere,
        include: {
          room: { select: { id: true, roomNumber: true, floor: true, category: true } },
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              status: true,
              totalAmount: true,
              balanceAmount: true,
            },
          },
        },
        orderBy: { checkInAt: 'desc' },
      },
    },
  });

  if (!guest) {
    throw new AppError('Guest profile not found.', 404);
  }

  const canViewFullId =
    scope.roleKey === 'BUSINESS_OWNER' ||
    scope.permissions?.has('guests.manage') ||
    scope.permissions?.has('guests.view');

  return {
    ...guest,
    idProofMasked: maskIdProof(guest.idProofNumber),
    idProofNumber: canViewFullId ? guest.idProofNumber : maskIdProof(guest.idProofNumber),
  };
};

export const createGuest = async (scope, data) => {
  const normalizedIdNumber = data.idProofNumber.trim().toUpperCase();

  const existing = await prisma.guest.findUnique({
    where: {
      organizationId_idProofType_idProofNumber: {
        organizationId: scope.organizationId,
        idProofType: data.idProofType,
        idProofNumber: normalizedIdNumber,
      },
    },
  });

  if (existing) {
    throw new AppError('A guest with this ID proof type and number is already registered.', 409);
  }

  const guest = await prisma.guest.create({
    data: {
      organizationId: scope.organizationId,
      fullName: data.fullName,
      phone: data.phone,
      email: data.email ? data.email.trim().toLowerCase() : null,
      idProofType: data.idProofType,
      idProofNumber: normalizedIdNumber,
      address: data.address || null,
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'GUEST_CREATED',
    entityType: 'Guest',
    entityId: guest.id,
    metadata: { fullName: guest.fullName, idProofType: guest.idProofType },
    ipAddress: scope.ipAddress,
  });

  return {
    ...guest,
    idProofMasked: maskIdProof(guest.idProofNumber),
  };
};

export const updateGuest = async (scope, id, data) => {
  const existing = await prisma.guest.findFirst({
    where: { id, organizationId: scope.organizationId },
  });
  if (!existing) {
    throw new AppError('Guest not found.', 404);
  }

  const updated = await prisma.guest.update({
    where: { id },
    data: {
      ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.email !== undefined
        ? { email: data.email ? data.email.trim().toLowerCase() : null }
        : {}),
      ...(data.idProofType !== undefined ? { idProofType: data.idProofType } : {}),
      ...(data.idProofNumber !== undefined
        ? { idProofNumber: data.idProofNumber.trim().toUpperCase() }
        : {}),
      ...(data.address !== undefined ? { address: data.address || null } : {}),
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    userId: scope.userId,
    action: 'GUEST_UPDATED',
    entityType: 'Guest',
    entityId: id,
    metadata: { fullName: updated.fullName },
    ipAddress: scope.ipAddress,
  });

  return {
    ...updated,
    idProofMasked: maskIdProof(updated.idProofNumber),
  };
};
