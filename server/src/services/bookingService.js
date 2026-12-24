import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { getBranchWhere, requireBranchIdForWrite } from '../middleware/permissionMiddleware.js';
import { AppError } from '../utils/apiResponse.js';
import { calculateNights, parseDateOnly } from '../utils/dateRange.js';
import { multiplyMoney } from '../utils/money.js';
import { generateReferenceNumber } from '../utils/numberGenerator.js';
import { recordAuditLog } from '../utils/audit.js';

const ACTIVE_BLOCKING_STATUSES = ['PENDING', 'CONFIRMED', 'CHECKED_IN'];

const BOOKING_INCLUDE = {
  guest: {
    select: { id: true, fullName: true, phone: true, email: true, idProofType: true },
  },
  room: {
    select: {
      id: true,
      roomNumber: true,
      floor: true,
      category: true,
      capacity: true,
      nightlyTariff: true,
      status: true,
    },
  },
  stay: {
    select: { id: true, stayNumber: true, status: true, checkInAt: true },
  },
  createdBy: {
    select: { id: true, fullName: true },
  },
};

const runSerializable = async (operation, maxRetries = 3) => {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      const isConflict = error?.code === 'P2034';
      if (isConflict && attempt < maxRetries) {
        continue;
      }
      if (isConflict) {
        throw new AppError(
          'This room was just booked by another user. Please refresh availability and try again.',
          409
        );
      }
      throw error;
    }
  }
  throw new AppError('Could not complete booking transaction.', 409);
};

export const checkRoomConflicts = async (
  tx,
  { organizationId, roomId, checkInDate, checkOutDate, excludeBookingId = null }
) => {
  return tx.booking.findFirst({
    where: {
      ...(organizationId ? { organizationId } : {}),
      roomId,
      status: { in: ACTIVE_BLOCKING_STATUSES },
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
      checkInDate: { lt: checkOutDate },
      checkOutDate: { gt: checkInDate },
    },
    select: {
      id: true,
      bookingNumber: true,
      checkInDate: true,
      checkOutDate: true,
      status: true,
    },
  });
};

export const getAvailableRooms = async (
  scope,
  { checkInDate, checkOutDate, category, guests, excludeBookingId }
) => {
  const start = parseDateOnly(checkInDate);
  const end = parseDateOnly(checkOutDate);
  const nights = calculateNights(start, end);

  if (!start || !end || nights < 1) {
    throw new AppError('Check-out date must be at least 1 night after check-in date.', 400);
  }

  const branchWhere = getBranchWhere(scope);
  const rooms = await prisma.room.findMany({
    where: {
      ...branchWhere,
      isActive: true,
      status: { not: 'MAINTENANCE' },
      ...(category ? { category } : {}),
      ...(guests ? { capacity: { gte: Number(guests) } } : {}),
    },
    orderBy: [{ floor: 'asc' }, { roomNumber: 'asc' }],
  });

  const conflictingBookings = await prisma.booking.findMany({
    where: {
      ...branchWhere,
      roomId: { in: rooms.map((r) => r.id) },
      status: { in: ACTIVE_BLOCKING_STATUSES },
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
      checkInDate: { lt: end },
      checkOutDate: { gt: start },
    },
    select: { roomId: true },
  });

  const bookedRoomIds = new Set(conflictingBookings.map((b) => b.roomId).filter(Boolean));

  const availableRooms = rooms
    .filter((room) => !bookedRoomIds.has(room.id))
    .map((room) => ({
      ...room,
      nights,
      estimatedTariff: Number(multiplyMoney(room.nightlyTariff, nights)),
    }));

  availableRooms.sort((a, b) =>
    a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
  );

  return { nights, rooms: availableRooms };
};

export const listBookings = async (
  scope,
  { status, category, search, fromDate, toDate, page = 1, limit = 30 } = {}
) => {
  const where = { ...getBranchWhere(scope) };
  if (status) where.status = status;
  if (category) where.requestedCategory = category;

  if (fromDate || toDate) {
    where.AND = [];
    if (fromDate) {
      where.AND.push({ checkOutDate: { gte: parseDateOnly(fromDate) } });
    }
    if (toDate) {
      where.AND.push({ checkInDate: { lte: parseDateOnly(toDate) } });
    }
  }

  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { bookingNumber: { contains: q, mode: 'insensitive' } },
      { guest: { fullName: { contains: q, mode: 'insensitive' } } },
      { guest: { phone: { contains: q, mode: 'insensitive' } } },
      { room: { roomNumber: { contains: q, mode: 'insensitive' } } },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  const skip = (safePage - 1) * safeLimit;

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: BOOKING_INCLUDE,
      orderBy: [{ checkInDate: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: safeLimit,
    }),
    prisma.booking.count({ where }),
  ]);

  return {
    bookings,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
};

export const getBookingById = async (scope, id) => {
  const booking = await prisma.booking.findFirst({
    where: { id, ...getBranchWhere(scope) },
    include: BOOKING_INCLUDE,
  });

  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  return booking;
};

export const createBooking = async (scope, data) => {
  const checkInDate = parseDateOnly(data.checkInDate);
  const checkOutDate = parseDateOnly(data.checkOutDate);
  const nights = calculateNights(checkInDate, checkOutDate);

  if (!checkInDate || !checkOutDate || nights < 1) {
    throw new AppError('Check-out date must be after check-in date.', 400);
  }

  const booking = await runSerializable(async (tx) => {
    const guest = await tx.guest.findFirst({
      where: { id: data.guestId, organizationId: scope.organizationId },
    });
    if (!guest) {
      throw new AppError('Selected guest was not found.', 404);
    }

    let selectedRoom = null;
    let targetBranchId = scope.branchId;

    if (data.roomId) {
      selectedRoom = await tx.room.findFirst({
        where: { id: data.roomId, ...getBranchWhere(scope) },
      });
      if (!selectedRoom || !selectedRoom.isActive) {
        throw new AppError('Selected room was not found or is inactive.', 404);
      }
      targetBranchId = selectedRoom.branchId;

      if (selectedRoom.status === 'MAINTENANCE') {
        throw new AppError(
          `Room ${selectedRoom.roomNumber} is under maintenance and cannot be booked.`,
          409
        );
      }

      if (data.numberOfGuests > selectedRoom.capacity) {
        throw new AppError(
          `Room ${selectedRoom.roomNumber} accommodates up to ${selectedRoom.capacity} guests.`,
          400
        );
      }

      const conflict = await checkRoomConflicts(tx, {
        organizationId: scope.organizationId,
        roomId: selectedRoom.id,
        checkInDate,
        checkOutDate,
      });

      if (conflict) {
        throw new AppError(
          `Room ${selectedRoom.roomNumber} is already booked (${conflict.bookingNumber}) for overlapping dates.`,
          409
        );
      }
    } else {
      targetBranchId = requireBranchIdForWrite(scope);
    }

    const baseTariff = selectedRoom
      ? selectedRoom.nightlyTariff
      : (
          await tx.room.findFirst({
            where: {
              organizationId: scope.organizationId,
              branchId: targetBranchId,
              category: data.requestedCategory,
              isActive: true,
            },
            orderBy: { nightlyTariff: 'asc' },
          })
        )?.nightlyTariff ?? new Prisma.Decimal(0);

    const expectedTariff = multiplyMoney(baseTariff, nights * (data.numberOfRooms || 1));

    const created = await tx.booking.create({
      data: {
        organizationId: scope.organizationId,
        branchId: targetBranchId,
        bookingNumber: generateReferenceNumber('BKG'),
        guestId: guest.id,
        roomId: selectedRoom?.id || null,
        requestedCategory: selectedRoom?.category || data.requestedCategory,
        checkInDate,
        checkOutDate,
        numberOfGuests: data.numberOfGuests,
        numberOfRooms: data.numberOfRooms || 1,
        expectedTariff,
        status: data.status || 'CONFIRMED',
        specialRequests: data.specialRequests || null,
        createdById: scope.userId,
      },
      include: BOOKING_INCLUDE,
    });

    const today = parseDateOnly(new Date());
    const msAhead = checkInDate.getTime() - today.getTime();
    if (selectedRoom && selectedRoom.status === 'VACANT' && msAhead <= 86400000) {
      await tx.room.update({
        where: { id: selectedRoom.id },
        data: { status: 'RESERVED' },
      });
    }

    await recordAuditLog({
      tx,
      organizationId: scope.organizationId,
      branchId: targetBranchId,
      userId: scope.userId,
      action: 'BOOKING_CREATED',
      entityType: 'Booking',
      entityId: created.id,
      metadata: {
        bookingNumber: created.bookingNumber,
        roomNumber: selectedRoom?.roomNumber || null,
        checkInDate: data.checkInDate,
        checkOutDate: data.checkOutDate,
        nights,
      },
      ipAddress: scope.ipAddress,
    });

    return created;
  });

  emitEvent(
    'booking:updated',
    { bookingId: booking.id, roomId: booking.roomId },
    { organizationId: scope.organizationId, branchId: booking.branchId }
  );
  if (booking.roomId) {
    emitEvent(
      'room:updated',
      { roomId: booking.roomId },
      { organizationId: scope.organizationId, branchId: booking.branchId }
    );
  }
  return booking;
};

export const updateBooking = async (scope, id, data) => {
  const updated = await runSerializable(async (tx) => {
    const existing = await tx.booking.findFirst({
      where: { id, ...getBranchWhere(scope) },
    });
    if (!existing) {
      throw new AppError('Booking not found.', 404);
    }

    if (['CHECKED_OUT', 'CANCELLED'].includes(existing.status)) {
      throw new AppError('Completed or cancelled bookings cannot be modified.', 409);
    }

    const nextCheckIn = data.checkInDate ? parseDateOnly(data.checkInDate) : existing.checkInDate;
    const nextCheckOut = data.checkOutDate
      ? parseDateOnly(data.checkOutDate)
      : existing.checkOutDate;
    const nights = calculateNights(nextCheckIn, nextCheckOut);

    if (!nextCheckIn || !nextCheckOut || nights < 1) {
      throw new AppError('Check-out date must be after check-in date.', 400);
    }

    const nextRoomId = data.roomId !== undefined ? data.roomId : existing.roomId;
    const nextGuests = data.numberOfGuests ?? existing.numberOfGuests;

    let selectedRoom = null;
    if (nextRoomId) {
      selectedRoom = await tx.room.findFirst({
        where: {
          id: nextRoomId,
          organizationId: scope.organizationId,
          branchId: existing.branchId,
        },
      });
      if (!selectedRoom || !selectedRoom.isActive) {
        throw new AppError('Selected room not found or inactive in this branch.', 404);
      }
      if (selectedRoom.status === 'MAINTENANCE') {
        throw new AppError(
          `Room ${selectedRoom.roomNumber} is under maintenance and cannot be assigned.`,
          409
        );
      }
      if (nextGuests > selectedRoom.capacity) {
        throw new AppError(
          `Room ${selectedRoom.roomNumber} accommodates up to ${selectedRoom.capacity} guests.`,
          400
        );
      }

      const conflict = await checkRoomConflicts(tx, {
        organizationId: scope.organizationId,
        roomId: nextRoomId,
        checkInDate: nextCheckIn,
        checkOutDate: nextCheckOut,
        excludeBookingId: id,
      });

      if (conflict) {
        throw new AppError(
          `Room ${selectedRoom.roomNumber} conflicts with booking ${conflict.bookingNumber}.`,
          409
        );
      }
    }

    const expectedTariff = selectedRoom
      ? multiplyMoney(selectedRoom.nightlyTariff, nights * existing.numberOfRooms)
      : existing.expectedTariff;

    const saved = await tx.booking.update({
      where: { id },
      data: {
        roomId: nextRoomId || null,
        requestedCategory:
          selectedRoom?.category || data.requestedCategory || existing.requestedCategory,
        checkInDate: nextCheckIn,
        checkOutDate: nextCheckOut,
        numberOfGuests: nextGuests,
        expectedTariff,
        ...(data.status ? { status: data.status } : {}),
        ...(data.specialRequests !== undefined ? { specialRequests: data.specialRequests } : {}),
      },
      include: BOOKING_INCLUDE,
    });

    await recordAuditLog({
      tx,
      organizationId: scope.organizationId,
      branchId: existing.branchId,
      userId: scope.userId,
      action: 'BOOKING_UPDATED',
      entityType: 'Booking',
      entityId: id,
      metadata: data,
      ipAddress: scope.ipAddress,
    });

    return saved;
  });

  emitEvent(
    'booking:updated',
    { bookingId: updated.id, roomId: updated.roomId },
    { organizationId: scope.organizationId, branchId: updated.branchId }
  );
  return updated;
};

export const cancelBooking = async (scope, id) => {
  const cancelled = await prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findFirst({
      where: { id, ...getBranchWhere(scope) },
      include: { room: true },
    });

    if (!existing) {
      throw new AppError('Booking not found.', 404);
    }

    if (existing.status === 'CHECKED_IN') {
      throw new AppError(
        'Cannot cancel a booking that is already checked in. Use the checkout workflow.',
        409
      );
    }

    if (existing.status === 'CHECKED_OUT' || existing.status === 'CANCELLED') {
      throw new AppError(`Booking is already ${existing.status.toLowerCase()}.`, 409);
    }

    const updated = await tx.booking.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: BOOKING_INCLUDE,
    });

    if (existing.roomId && existing.room?.status === 'RESERVED') {
      const remaining = await tx.booking.count({
        where: {
          organizationId: scope.organizationId,
          roomId: existing.roomId,
          status: { in: ['PENDING', 'CONFIRMED'] },
          id: { not: id },
        },
      });
      if (remaining === 0) {
        await tx.room.update({
          where: { id: existing.roomId },
          data: { status: 'VACANT' },
        });
      }
    }

    await recordAuditLog({
      tx,
      organizationId: scope.organizationId,
      branchId: existing.branchId,
      userId: scope.userId,
      action: 'BOOKING_CANCELLED',
      entityType: 'Booking',
      entityId: id,
      metadata: { bookingNumber: existing.bookingNumber },
      ipAddress: scope.ipAddress,
    });

    return updated;
  });

  emitEvent(
    'booking:updated',
    { bookingId: cancelled.id, roomId: cancelled.roomId },
    { organizationId: scope.organizationId, branchId: cancelled.branchId }
  );
  if (cancelled.roomId) {
    emitEvent(
      'room:updated',
      { roomId: cancelled.roomId },
      { organizationId: scope.organizationId, branchId: cancelled.branchId }
    );
  }
  return cancelled;
};
