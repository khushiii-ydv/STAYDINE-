import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { getBranchWhere, requireBranchIdForWrite } from '../middleware/permissionMiddleware.js';
import { AppError } from '../utils/apiResponse.js';
import { roundMoney } from '../utils/money.js';
import { recordAuditLog } from '../utils/audit.js';

export const listRooms = async (scope, { floor, category, status, includeInactive = false } = {}) => {
  const where = { ...getBranchWhere(scope) };
  if (!includeInactive) where.isActive = true;
  if (floor !== undefined && floor !== '') where.floor = Number(floor);
  if (category) where.category = category;
  if (status) where.status = status;

  const rooms = await prisma.room.findMany({
    where,
    include: {
      stays: {
        where: { status: 'ACTIVE' },
        take: 1,
        include: {
          guest: { select: { id: true, fullName: true, phone: true } },
        },
      },
      bookings: {
        where: { status: { in: ['PENDING', 'CONFIRMED'] } },
        orderBy: { checkInDate: 'asc' },
        take: 2,
        include: {
          guest: { select: { id: true, fullName: true, phone: true } },
        },
      },
    },
    orderBy: [{ floor: 'asc' }, { roomNumber: 'asc' }],
  });

  rooms.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));

  return rooms.map((room) => ({
    ...room,
    activeStay: room.stays?.[0] || null,
    upcomingBookings: room.bookings || [],
    stays: undefined,
    bookings: undefined,
  }));
};

export const getRoomById = async (scope, id) => {
  const room = await prisma.room.findFirst({
    where: { id, ...getBranchWhere(scope) },
    include: {
      stays: {
        where: { status: 'ACTIVE' },
        take: 1,
        include: {
          guest: { select: { id: true, fullName: true, phone: true, email: true } },
          checkedInBy: { select: { id: true, fullName: true } },
          roomServiceOrders: {
            where: { status: { not: 'CANCELLED' } },
            select: { id: true, orderNumber: true, status: true, subtotal: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
          },
          roomCharges: { orderBy: { createdAt: 'desc' } },
        },
      },
      bookings: {
        where: { status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] } },
        orderBy: { checkInDate: 'asc' },
        take: 10,
        include: {
          guest: { select: { id: true, fullName: true, phone: true } },
        },
      },
    },
  });

  if (!room) {
    throw new AppError('Room not found.', 404);
  }

  return {
    ...room,
    activeStay: room.stays?.[0] || null,
    upcomingBookings: room.bookings || [],
    stays: undefined,
    bookings: undefined,
  };
};

export const createRoom = async (scope, data) => {
  const branchId = requireBranchIdForWrite(scope);

  const room = await prisma.room.create({
    data: {
      organizationId: scope.organizationId,
      branchId,
      roomNumber: data.roomNumber.toUpperCase(),
      floor: data.floor,
      category: data.category,
      capacity: data.capacity,
      nightlyTariff: roundMoney(data.nightlyTariff),
      description: data.description || null,
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    branchId,
    userId: scope.userId,
    action: 'ROOM_CREATED',
    entityType: 'Room',
    entityId: room.id,
    metadata: {
      roomNumber: room.roomNumber,
      floor: room.floor,
      category: room.category,
      nightlyTariff: room.nightlyTariff.toString(),
    },
    ipAddress: scope.ipAddress,
  });

  emitEvent(
    'room:updated',
    { roomId: room.id, status: room.status },
    { organizationId: scope.organizationId, branchId }
  );
  return room;
};

export const updateRoom = async (scope, id, data) => {
  const existing = await prisma.room.findFirst({
    where: { id, ...getBranchWhere(scope) },
    include: { stays: { where: { status: 'ACTIVE' }, take: 1 } },
  });

  if (!existing) {
    throw new AppError('Room not found.', 404);
  }

  if (data.isActive === false && existing.stays.length > 0) {
    throw new AppError('Cannot deactivate a room with an active guest stay.', 409);
  }

  const updated = await prisma.room.update({
    where: { id },
    data: {
      ...(data.roomNumber !== undefined ? { roomNumber: data.roomNumber.toUpperCase() } : {}),
      ...(data.floor !== undefined ? { floor: data.floor } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.capacity !== undefined ? { capacity: data.capacity } : {}),
      ...(data.nightlyTariff !== undefined
        ? { nightlyTariff: roundMoney(data.nightlyTariff) }
        : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    branchId: existing.branchId,
    userId: scope.userId,
    action: 'ROOM_UPDATED',
    entityType: 'Room',
    entityId: id,
    metadata: data,
    ipAddress: scope.ipAddress,
  });

  emitEvent(
    'room:updated',
    { roomId: id, status: updated.status },
    { organizationId: scope.organizationId, branchId: existing.branchId }
  );
  return updated;
};

export const updateRoomStatus = async (scope, id, nextStatus) => {
  const existing = await prisma.room.findFirst({
    where: { id, ...getBranchWhere(scope) },
    include: { stays: { where: { status: 'ACTIVE' }, take: 1 } },
  });

  if (!existing) {
    throw new AppError('Room not found.', 404);
  }

  const hasActiveStay = existing.stays.length > 0;
  if (hasActiveStay && nextStatus !== 'OCCUPIED') {
    throw new AppError(
      'Cannot change room status while a guest is checked in. Complete checkout first.',
      409
    );
  }

  if (!hasActiveStay && nextStatus === 'OCCUPIED') {
    throw new AppError('Use the Check-In workflow to occupy a room with a guest stay.', 400);
  }

  const updated = await prisma.room.update({
    where: { id },
    data: { status: nextStatus },
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    branchId: existing.branchId,
    userId: scope.userId,
    action: 'ROOM_STATUS_CHANGED',
    entityType: 'Room',
    entityId: id,
    metadata: { from: existing.status, to: nextStatus },
    ipAddress: scope.ipAddress,
  });

  emitEvent(
    'room:updated',
    { roomId: id, status: nextStatus },
    { organizationId: scope.organizationId, branchId: existing.branchId }
  );
  return updated;
};
