import { prisma } from '../config/database.js';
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

export const listGuests = async ({ search, page = 1, limit = 25 } = {}) => {
  const where = {};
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

export const getGuestById = async (id, role = 'RECEPTIONIST') => {
  const guest = await prisma.guest.findUnique({
    where: { id },
    include: {
      bookings: {
        include: {
          room: { select: { id: true, roomNumber: true, floor: true, category: true } },
        },
        orderBy: { checkInDate: 'desc' },
      },
      stays: {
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

  // Only expose full ID proof number to Admin/Receptionist inside the detail view
  return {
    ...guest,
    idProofMasked: maskIdProof(guest.idProofNumber),
    idProofNumber:
      role === 'ADMIN' || role === 'RECEPTIONIST'
        ? guest.idProofNumber
        : maskIdProof(guest.idProofNumber),
  };
};

export const createGuest = async (data, userId, ipAddress) => {
  const normalizedIdNumber = data.idProofNumber.trim().toUpperCase();

  const existing = await prisma.guest.findUnique({
    where: {
      idProofType_idProofNumber: {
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
      fullName: data.fullName,
      phone: data.phone,
      email: data.email ? data.email.trim().toLowerCase() : null,
      idProofType: data.idProofType,
      idProofNumber: normalizedIdNumber,
      address: data.address || null,
    },
  });

  await recordAuditLog({
    userId,
    action: 'GUEST_CREATED',
    entityType: 'Guest',
    entityId: guest.id,
    metadata: { fullName: guest.fullName, idProofType: guest.idProofType },
    ipAddress,
  });

  return {
    ...guest,
    idProofMasked: maskIdProof(guest.idProofNumber),
  };
};

export const updateGuest = async (id, data, userId, ipAddress) => {
  const existing = await prisma.guest.findUnique({ where: { id } });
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
    userId,
    action: 'GUEST_UPDATED',
    entityType: 'Guest',
    entityId: id,
    metadata: { fullName: updated.fullName },
    ipAddress,
  });

  return {
    ...updated,
    idProofMasked: maskIdProof(updated.idProofNumber),
  };
};
