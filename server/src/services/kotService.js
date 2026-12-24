import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { getBranchWhere } from '../middleware/permissionMiddleware.js';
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

export const listKots = async (scope, { status, orderType, activeOnly = false } = {}) => {
  const where = { ...getBranchWhere(scope) };
  if (status) {
    where.status = status;
  } else if (activeOnly) {
    where.status = { in: ['PENDING', 'PREPARING', 'READY'] };
  }
  if (orderType) where.orderType = orderType;

  return prisma.kitchenOrderTicket.findMany({
    where,
    include: KOT_INCLUDE,
    orderBy: { createdAt: activeOnly ? 'asc' : 'desc' },
    take: 100,
  });
};

export const createKot = async (scope, { orderId, orderItemIds, instructions, idempotencyKey }) => {
  if (idempotencyKey) {
    const existingKot = await prisma.kitchenOrderTicket.findUnique({
      where: {
        organizationId_idempotencyKey: {
          organizationId: scope.organizationId,
          idempotencyKey,
        },
      },
      include: KOT_INCLUDE,
    });
    if (existingKot) return existingKot;
  }

  const kot = await prisma.$transaction(async (tx) => {
    const order = await tx.restaurantOrder.findFirst({
      where: { id: orderId, ...getBranchWhere(scope) },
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
        organizationId: scope.organizationId,
        branchId: order.branchId,
        kotNumber: generateReferenceNumber('KOT'),
        orderId: order.id,
        orderType: order.type,
        tableNumberSnapshot: order.diningSession?.table?.tableNumber || null,
        roomNumberSnapshot: order.guestStay?.room?.roomNumber || null,
        status: 'PENDING',
        instructions: instructions || order.notes || null,
        idempotencyKey: idempotencyKey || null,
        createdById: scope.userId,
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
      organizationId: scope.organizationId,
      branchId: order.branchId,
      userId: scope.userId,
      action: 'KOT_CREATED',
      entityType: 'KitchenOrderTicket',
      entityId: createdKot.id,
      metadata: {
        kotNumber: createdKot.kotNumber,
        orderNumber: order.orderNumber,
        itemCount: selectedItems.length,
      },
      ipAddress: scope.ipAddress,
    });

    return createdKot;
  });

  emitEvent(
    'kot:created',
    { kot },
    { organizationId: scope.organizationId, branchId: kot.branchId }
  );
  emitEvent(
    'order:updated',
    { orderId: kot.orderId, status: 'IN_KITCHEN' },
    { organizationId: scope.organizationId, branchId: kot.branchId }
  );
  return kot;
};

export const updateKotStatus = async (scope, kotId, nextStatus) => {
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.kitchenOrderTicket.findFirst({
      where: { id: kotId, ...getBranchWhere(scope) },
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
        updatedById: scope.userId,
      },
      include: KOT_INCLUDE,
    });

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
      organizationId: scope.organizationId,
      branchId: existing.branchId,
      userId: scope.userId,
      action: 'KOT_STATUS_CHANGED',
      entityType: 'KitchenOrderTicket',
      entityId: kotId,
      metadata: { from: existing.status, to: nextStatus, kotNumber: existing.kotNumber },
      ipAddress: scope.ipAddress,
    });

    return updatedKot;
  });

  emitEvent(
    'kot:updated',
    { kot: result },
    { organizationId: scope.organizationId, branchId: result.branchId }
  );
  emitEvent(
    'order:updated',
    { orderId: result.orderId },
    { organizationId: scope.organizationId, branchId: result.branchId }
  );
  return result;
};
