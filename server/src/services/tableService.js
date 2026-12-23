import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAuditLog } from '../utils/audit.js';

const TABLE_LIST_INCLUDE = {
  sessions: {
    where: { status: 'OPEN' },
    take: 1,
    include: {
      openedBy: { select: { id: true, fullName: true } },
      orders: {
        where: { status: { not: 'CANCELLED' } },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          subtotal: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  },
  reservations: {
    where: { status: 'RESERVED' },
    orderBy: { reservedFor: 'asc' },
    take: 3,
    select: {
      id: true,
      guestName: true,
      phone: true,
      partySize: true,
      reservedFor: true,
      durationMinutes: true,
      status: true,
      notes: true,
    },
  },
};

const formatTable = (table) => {
  const activeSession = table.sessions?.[0] || null;
  const upcomingReservation = table.reservations?.[0] || null;
  const sessionTotal = activeSession
    ? activeSession.orders.reduce((sum, order) => sum + Number(order.subtotal || 0), 0)
    : 0;

  return {
    id: table.id,
    tableNumber: table.tableNumber,
    capacity: table.capacity,
    section: table.section,
    positionX: table.positionX,
    positionY: table.positionY,
    status: table.status,
    isActive: table.isActive,
    notes: table.notes,
    createdAt: table.createdAt,
    updatedAt: table.updatedAt,
    activeSession: activeSession
      ? {
          id: activeSession.id,
          status: activeSession.status,
          guestCount: activeSession.guestCount,
          notes: activeSession.notes,
          startedAt: activeSession.startedAt,
          openedBy: activeSession.openedBy,
          orderCount: activeSession.orders.length,
          runningTotal: Number(sessionTotal.toFixed(2)),
        }
      : null,
    upcomingReservation,
    reservations: table.reservations || [],
  };
};

export const listTables = async ({ status, section, includeInactive = false } = {}) => {
  const where = {};
  if (!includeInactive) where.isActive = true;
  if (status) where.status = status;
  if (section) where.section = section;

  const tables = await prisma.restaurantTable.findMany({
    where,
    include: TABLE_LIST_INCLUDE,
    orderBy: [{ section: 'asc' }, { tableNumber: 'asc' }],
  });

  // Sort naturally so T2 comes before T10
  tables.sort((a, b) => a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true }));

  return tables.map(formatTable);
};

export const getTableById = async (id) => {
  const table = await prisma.restaurantTable.findUnique({
    where: { id },
    include: {
      sessions: {
        where: { status: { in: ['OPEN', 'BILLED'] } },
        orderBy: { startedAt: 'desc' },
        take: 1,
        include: {
          openedBy: { select: { id: true, fullName: true } },
          orders: {
            include: {
              items: {
                include: {
                  menuItem: { select: { id: true, name: true, isAvailable: true, isActive: true, isVeg: true } },
                },
                orderBy: { createdAt: 'asc' },
              },
              kots: {
                include: {
                  items: true,
                },
                orderBy: { createdAt: 'desc' },
              },
              createdBy: { select: { id: true, fullName: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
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
      },
      reservations: {
        where: { status: 'RESERVED' },
        orderBy: { reservedFor: 'asc' },
      },
    },
  });

  if (!table) {
    throw new AppError('Restaurant table not found.', 404);
  }

  return {
    ...table,
    activeSession: table.sessions?.[0] || null,
  };
};

export const createTable = async (data, userId, ipAddress) => {
  const table = await prisma.restaurantTable.create({
    data: {
      tableNumber: data.tableNumber.toUpperCase(),
      capacity: data.capacity,
      section: data.section,
      positionX: data.positionX,
      positionY: data.positionY,
      notes: data.notes || null,
    },
  });

  await recordAuditLog({
    userId,
    action: 'TABLE_CREATED',
    entityType: 'RestaurantTable',
    entityId: table.id,
    metadata: { tableNumber: table.tableNumber, capacity: table.capacity, section: table.section },
    ipAddress,
  });

  emitEvent('table:updated', { tableId: table.id, status: table.status });
  return table;
};

export const updateTable = async (id, data, userId, ipAddress) => {
  const existing = await prisma.restaurantTable.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Restaurant table not found.', 404);
  }

  if (data.isActive === false) {
    const openSession = await prisma.diningSession.findFirst({
      where: { tableId: id, status: 'OPEN' },
      select: { id: true },
    });
    if (openSession) {
      throw new AppError('Cannot deactivate a table with an active dining session.', 409);
    }
  }

  const updated = await prisma.restaurantTable.update({
    where: { id },
    data: {
      ...(data.tableNumber ? { tableNumber: data.tableNumber.toUpperCase() } : {}),
      ...(data.capacity !== undefined ? { capacity: data.capacity } : {}),
      ...(data.section !== undefined ? { section: data.section } : {}),
      ...(data.positionX !== undefined ? { positionX: data.positionX } : {}),
      ...(data.positionY !== undefined ? { positionY: data.positionY } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    },
  });

  await recordAuditLog({
    userId,
    action: 'TABLE_UPDATED',
    entityType: 'RestaurantTable',
    entityId: updated.id,
    metadata: data,
    ipAddress,
  });

  emitEvent('table:updated', { tableId: updated.id, status: updated.status });
  return updated;
};

export const updateTableStatus = async (id, status, userId, ipAddress) => {
  const table = await prisma.restaurantTable.findUnique({
    where: { id },
    include: {
      sessions: { where: { status: 'OPEN' }, take: 1, select: { id: true } },
    },
  });

  if (!table) {
    throw new AppError('Restaurant table not found.', 404);
  }

  const hasOpenSession = table.sessions.length > 0;

  if (hasOpenSession && status !== 'OCCUPIED') {
    throw new AppError(
      'Cannot change table status while an active dining session is open. Settle and close the session first.',
      409
    );
  }

  if (!hasOpenSession && status === 'OCCUPIED') {
    throw new AppError(
      'Use "Open Dining Session" to mark a table as Occupied.',
      400
    );
  }

  const updated = await prisma.restaurantTable.update({
    where: { id },
    data: { status },
  });

  await recordAuditLog({
    userId,
    action: 'TABLE_STATUS_CHANGED',
    entityType: 'RestaurantTable',
    entityId: id,
    metadata: { from: table.status, to: status },
    ipAddress,
  });

  emitEvent('table:updated', { tableId: id, status });
  return updated;
};

export const openDiningSession = async (tableId, { guestCount, notes, reservationId }, userId, ipAddress) => {
  const session = await prisma.$transaction(async (tx) => {
    const table = await tx.restaurantTable.findUnique({ where: { id: tableId } });
    if (!table || !table.isActive) {
      throw new AppError('Restaurant table not found or inactive.', 404);
    }

    if (table.status === 'NEEDS_CLEANING') {
      throw new AppError(
        'This table needs cleaning before opening a new dining session.',
        409
      );
    }

    const existingOpen = await tx.diningSession.findFirst({
      where: { tableId, status: 'OPEN' },
      select: { id: true },
    });

    if (existingOpen) {
      throw new AppError(
        `Table ${table.tableNumber} already has an active dining session.`,
        409
      );
    }

    if (reservationId) {
      const reservation = await tx.tableReservation.findUnique({
        where: { id: reservationId },
      });
      if (!reservation || reservation.tableId !== tableId || reservation.status !== 'RESERVED') {
        throw new AppError('Selected reservation is invalid or no longer active.', 400);
      }
      await tx.tableReservation.update({
        where: { id: reservationId },
        data: { status: 'SEATED' },
      });
    }

    const createdSession = await tx.diningSession.create({
      data: {
        tableId,
        openedById: userId,
        guestCount,
        notes: notes || null,
        status: 'OPEN',
      },
      include: {
        table: true,
        openedBy: { select: { id: true, fullName: true } },
      },
    });

    await tx.restaurantTable.update({
      where: { id: tableId },
      data: { status: 'OCCUPIED' },
    });

    await recordAuditLog({
      tx,
      userId,
      action: 'DINING_SESSION_OPENED',
      entityType: 'DiningSession',
      entityId: createdSession.id,
      metadata: { tableId, tableNumber: table.tableNumber, guestCount },
      ipAddress,
    });

    return createdSession;
  });

  emitEvent('table:updated', { tableId, status: 'OCCUPIED', sessionId: session.id });
  return session;
};

export const createTableReservation = async (tableId, data, userId, ipAddress) => {
  const reservation = await prisma.$transaction(async (tx) => {
    const table = await tx.restaurantTable.findUnique({ where: { id: tableId } });
    if (!table || !table.isActive) {
      throw new AppError('Restaurant table not found or inactive.', 404);
    }

    if (table.status === 'OCCUPIED') {
      throw new AppError('Cannot reserve a currently occupied table directly.', 409);
    }

    const reservedFor = new Date(data.reservedFor);
    if (Number.isNaN(reservedFor.getTime())) {
      throw new AppError('Invalid reservation timestamp.', 400);
    }

    const created = await tx.tableReservation.create({
      data: {
        tableId,
        guestName: data.guestName,
        phone: data.phone,
        partySize: data.partySize,
        reservedFor,
        durationMinutes: data.durationMinutes || 90,
        notes: data.notes || null,
        createdById: userId,
      },
    });

    if (table.status === 'AVAILABLE') {
      await tx.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'RESERVED' },
      });
    }

    await recordAuditLog({
      tx,
      userId,
      action: 'TABLE_RESERVATION_CREATED',
      entityType: 'TableReservation',
      entityId: created.id,
      metadata: { tableId, guestName: data.guestName, partySize: data.partySize },
      ipAddress,
    });

    return created;
  });

  emitEvent('table:updated', { tableId, status: 'RESERVED' });
  return reservation;
};

export const updateReservationStatus = async (reservationId, status, userId, ipAddress) => {
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.tableReservation.findUnique({
      where: { id: reservationId },
      include: { table: true },
    });

    if (!existing) {
      throw new AppError('Reservation not found.', 404);
    }

    const updated = await tx.tableReservation.update({
      where: { id: reservationId },
      data: { status },
    });

    if ((status === 'CANCELLED' || status === 'NO_SHOW') && existing.table.status === 'RESERVED') {
      const remaining = await tx.tableReservation.count({
        where: { tableId: existing.tableId, status: 'RESERVED' },
      });
      if (remaining === 0) {
        await tx.restaurantTable.update({
          where: { id: existing.tableId },
          data: { status: 'AVAILABLE' },
        });
      }
    }

    await recordAuditLog({
      tx,
      userId,
      action: 'TABLE_RESERVATION_UPDATED',
      entityType: 'TableReservation',
      entityId: reservationId,
      metadata: { from: existing.status, to: status },
      ipAddress,
    });

    return { updated, tableId: existing.tableId };
  });

  emitEvent('table:updated', { tableId: result.tableId });
  return result.updated;
};
