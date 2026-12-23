import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { AppError } from '../utils/apiResponse.js';
import { generateReferenceNumber } from '../utils/numberGenerator.js';
import { recordAuditLog } from '../utils/audit.js';

const KOT_INCLUDE = {
  items: true,
  order: {
    select: {
      id: true,
      orderNumber: true,
      type: true,
      status: true,
      diningSessionId: true,
      guestStayId: true,
    },
  },
  createdBy: { select: { id: true, fullName: true } },
  updatedBy: { select: { id: true, fullName: true } },
};

const VALID_KOT_TRANSITIONS = {
  PENDING: ['PREPARING', 'READY', 'CANCELLED'],
  PREPARING: ['READY', 'SERVED', 'CANCELLED'],
  READY: ['SERVED', 'CANCELLED'],
  SERVED: [],
  CANCELLED: [],
};

export const listKots = async ({ status, orderType, activeOnly = false } = {}) => {
  const where = {};
  if (status) {
    where.status = status;
  } else if (activeOnly) {
    where.status = { in: ['PENDING', 'PREPARING', 'READY'] };
  }
  if (orderType) where.orderType = orderType;

  return prisma.kitchenOrderTicket.findMany({
    where,
    include: KOT_INCLUDE,
    // FIFO for active kitchen queue, newest first otherwise
    orderBy: { createdAt: activeOnly ? 'asc' : 'desc' },
    take: 100,
  });
};

export const createKot = async ({ orderId, orderItemIds, instructions, idempotencyKey }, userId, ipAddress) => {
  if (idempotencyKey) {
    const existingKot = await prisma.kitchenOrderTicket.findUnique({
      where: { idempotencyKey },
      include: KOT_INCLUDE,
    });
    if (existingKot) return existingKot;
  }

  const kot = await prisma.$transaction(async (tx) => {
    const order = await tx.restaurantOrder.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        diningSession: {
          include: { table: { select: { tableNumber: true, id: true } } },
        },
        guestStay: {
          include: { room: { select: { roomNumber: true } } },
        },
      },
    });

    if (!order) {
      throw new AppError('Order not found.', 404);
    }

    if (order.status === 'BILLED' || order.status === 'CANCELLED') {
      throw new AppError('Cannot send a KOT for a billed or cancelled order.', 409);
    }

    const unsentItems = order.items.filter((item) => !item.isSentToKitchen);
    const selectedItems = orderItemIds?.length
      ? unsentItems.filter((item) => orderItemIds.includes(item.id))
      : unsentItems;

    if (selectedItems.length === 0) {
      throw new AppError(
        'All items in this order have already been sent to the kitchen. Add new items before sending another KOT.',
        409
      );
    }

    const createdKot = await tx.kitchenOrderTicket.create({
      data: {
        kotNumber: generateReferenceNumber('KOT'),
        orderId: order.id,
        orderType: order.type,
        tableNumberSnapshot: order.diningSession?.table?.tableNumber || null,
        roomNumberSnapshot: order.guestStay?.room?.roomNumber || null,
        status: 'PENDING',
        instructions: instructions || order.notes || null,
        idempotencyKey: idempotencyKey || null,
        createdById: userId,
        items: {
          create: selectedItems.map((item) => ({
            orderItemId: item.id,
            itemNameSnapshot: item.itemNameSnapshot,
            quantity: item.quantity,
            notes: item.notes || null,
          })),
        },
      },
      include: KOT_INCLUDE,
    });

    await tx.orderItem.updateMany({
      where: { id: { in: selectedItems.map((i) => i.id) } },
      data: { isSentToKitchen: true },
    });

    await tx.restaurantOrder.update({
      where: { id: order.id },
      data: { status: 'IN_KITCHEN' },
    });

    await recordAuditLog({
      tx,
      userId,
      action: 'KOT_CREATED',
      entityType: 'KitchenOrderTicket',
      entityId: createdKot.id,
      metadata: {
        kotNumber: createdKot.kotNumber,
        orderNumber: order.orderNumber,
        itemCount: selectedItems.length,
      },
      ipAddress,
    });

    return createdKot;
  });

  emitEvent('kot:created', { kot });
  emitEvent('order:updated', { orderId: kot.orderId, status: 'IN_KITCHEN' });
  return kot;
};

export const updateKotStatus = async (kotId, nextStatus, userId, ipAddress) => {
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.kitchenOrderTicket.findUnique({
      where: { id: kotId },
      include: { order: { include: { items: true, kots: true } } },
    });

    if (!existing) {
      throw new AppError('Kitchen Order Ticket not found.', 404);
    }

    if (existing.status === nextStatus) {
      return tx.kitchenOrderTicket.findUnique({ where: { id: kotId }, include: KOT_INCLUDE });
    }

    const allowed = VALID_KOT_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new AppError(
        `Cannot transition KOT from ${existing.status} to ${nextStatus}.`,
        409
      );
    }

    const updatedKot = await tx.kitchenOrderTicket.update({
      where: { id: kotId },
      data: {
        status: nextStatus,
        updatedById: userId,
      },
      include: KOT_INCLUDE,
    });

    // If all items sent and all non-cancelled KOTs are SERVED, mark order as SERVED
    if (nextStatus === 'SERVED') {
      const siblingKots = existing.order.kots.map((k) =>
        k.id === kotId ? { ...k, status: 'SERVED' } : k
      );
      const allSent = existing.order.items.every((i) => i.isSentToKitchen);
      const activeKots = siblingKots.filter((k) => k.status !== 'CANCELLED');
      const allServed = activeKots.length > 0 && activeKots.every((k) => k.status === 'SERVED');

      if (allSent && allServed && existing.order.status !== 'BILLED') {
        await tx.restaurantOrder.update({
          where: { id: existing.orderId },
          data: { status: 'SERVED' },
        });
      }
    }

    await recordAuditLog({
      tx,
      userId,
      action: 'KOT_STATUS_CHANGED',
      entityType: 'KitchenOrderTicket',
      entityId: kotId,
      metadata: { from: existing.status, to: nextStatus, kotNumber: existing.kotNumber },
      ipAddress,
    });

    return updatedKot;
  });

  emitEvent('kot:updated', { kot: result });
  emitEvent('order:updated', { orderId: result.orderId });
  return result;
};
