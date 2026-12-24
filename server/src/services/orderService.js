import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { getBranchWhere } from '../middleware/permissionMiddleware.js';
import { AppError } from '../utils/apiResponse.js';
import { multiplyMoney, sumMoney } from '../utils/money.js';
import { generateReferenceNumber } from '../utils/numberGenerator.js';
import { recordAuditLog } from '../utils/audit.js';

export const ORDER_FULL_INCLUDE = {
  items: {
    include: {
      menuItem: {
        select: { id: true, name: true, isAvailable: true, isActive: true, isVeg: true },
      },
    },
    orderBy: { createdAt: 'asc' },
  },
  kots: {
    include: { items: true },
    orderBy: { createdAt: 'desc' },
  },
  diningSession: {
    select: {
      id: true,
      status: true,
      guestCount: true,
      table: { select: { id: true, tableNumber: true, section: true } },
    },
  },
  guestStay: {
    select: {
      id: true,
      stayNumber: true,
      status: true,
      room: { select: { id: true, roomNumber: true, floor: true } },
      guest: { select: { id: true, fullName: true } },
    },
  },
  createdBy: { select: { id: true, fullName: true } },
};

const fetchAndValidateMenuItems = async (tx, organizationId, items) => {
  const uniqueIds = [...new Set(items.map((item) => item.menuItemId))];
  const menuItems = await tx.menuItem.findMany({
    where: {
      id: { in: uniqueIds },
      organizationId,
    },
  });

  const menuMap = new Map(menuItems.map((m) => [m.id, m]));

  for (const reqItem of items) {
    const dbItem = menuMap.get(reqItem.menuItemId);
    if (!dbItem || !dbItem.isActive) {
      throw new AppError('One or more selected menu items do not exist or are inactive.', 400);
    }
    if (!dbItem.isAvailable) {
      throw new AppError(
        `"${dbItem.name}" is currently Out of Stock and cannot be added to orders.`,
        409
      );
    }
  }

  return menuMap;
};

export const listOrders = async (
  scope,
  { status, type, diningSessionId, guestStayId, tableId, search, page = 1, limit = 30 } = {}
) => {
  const where = { ...getBranchWhere(scope) };
  if (status) where.status = status;
  if (type) where.type = type;
  if (diningSessionId) where.diningSessionId = diningSessionId;
  if (guestStayId) where.guestStayId = guestStayId;
  if (tableId) {
    where.diningSession = { tableId, organizationId: scope.organizationId };
  }
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { orderNumber: { contains: q, mode: 'insensitive' } },
      { diningSession: { table: { tableNumber: { contains: q, mode: 'insensitive' } } } },
      { guestStay: { room: { roomNumber: { contains: q, mode: 'insensitive' } } } },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  const skip = (safePage - 1) * safeLimit;

  const [orders, total] = await Promise.all([
    prisma.restaurantOrder.findMany({
      where,
      include: ORDER_FULL_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: safeLimit,
    }),
    prisma.restaurantOrder.count({ where }),
  ]);

  return {
    orders,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
};

export const getOrderById = async (scope, id) => {
  const order = await prisma.restaurantOrder.findFirst({
    where: { id, ...getBranchWhere(scope) },
    include: ORDER_FULL_INCLUDE,
  });

  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  return order;
};

export const createOrder = async (scope, data) => {
  if (data.idempotencyKey) {
    const existing = await prisma.restaurantOrder.findUnique({
      where: {
        organizationId_idempotencyKey: {
          organizationId: scope.organizationId,
          idempotencyKey: data.idempotencyKey,
        },
      },
      include: ORDER_FULL_INCLUDE,
    });
    if (existing) return existing;
  }

  const order = await prisma.$transaction(async (tx) => {
    const orderType = data.type || 'DINE_IN';
    let targetBranchId = scope.branchId;

    if (orderType === 'DINE_IN') {
      if (!data.diningSessionId) {
        throw new AppError('An active dining session is required for dine-in orders.', 400);
      }
      const session = await tx.diningSession.findFirst({
        where: { id: data.diningSessionId, ...getBranchWhere(scope) },
      });
      if (!session || session.status !== 'OPEN') {
        throw new AppError('Selected dining session is not active or has already been closed.', 409);
      }
      targetBranchId = session.branchId;
    } else if (orderType === 'ROOM_SERVICE') {
      if (!data.guestStayId) {
        throw new AppError('An active guest stay is required for room-service orders.', 400);
      }
      const stay = await tx.guestStay.findFirst({
        where: { id: data.guestStayId, ...getBranchWhere(scope) },
      });
      if (!stay || stay.status !== 'ACTIVE') {
        throw new AppError(
          'Room-service orders can only be placed against an active checked-in guest stay.',
          409
        );
      }
      targetBranchId = stay.branchId;
    }

    const menuMap = await fetchAndValidateMenuItems(tx, scope.organizationId, data.items);

    const preparedItems = data.items.map((reqItem) => {
      const dbItem = menuMap.get(reqItem.menuItemId);
      const lineTotal = multiplyMoney(dbItem.price, reqItem.quantity);
      return {
        menuItemId: dbItem.id,
        itemNameSnapshot: dbItem.name,
        unitPriceSnapshot: dbItem.price,
        quantity: reqItem.quantity,
        lineTotal,
        notes: reqItem.notes || null,
        isSentToKitchen: false,
      };
    });

    const subtotal = sumMoney(preparedItems.map((i) => i.lineTotal));

    const created = await tx.restaurantOrder.create({
      data: {
        organizationId: scope.organizationId,
        branchId: targetBranchId,
        orderNumber: generateReferenceNumber('ORD'),
        type: orderType,
        diningSessionId: orderType === 'DINE_IN' ? data.diningSessionId : null,
        guestStayId: orderType === 'ROOM_SERVICE' ? data.guestStayId : null,
        createdById: scope.userId,
        status: 'OPEN',
        notes: data.notes || null,
        subtotal,
        idempotencyKey: data.idempotencyKey || null,
        items: { create: preparedItems },
      },
      include: ORDER_FULL_INCLUDE,
    });

    await recordAuditLog({
      tx,
      organizationId: scope.organizationId,
      branchId: targetBranchId,
      userId: scope.userId,
      action: 'ORDER_CREATED',
      entityType: 'RestaurantOrder',
      entityId: created.id,
      metadata: {
        orderNumber: created.orderNumber,
        type: created.type,
        subtotal: subtotal.toString(),
        itemCount: preparedItems.length,
      },
      ipAddress: scope.ipAddress,
    });

    return created;
  });

  emitEvent(
    'order:updated',
    {
      orderId: order.id,
      type: order.type,
      diningSessionId: order.diningSessionId,
      guestStayId: order.guestStayId,
    },
    { organizationId: scope.organizationId, branchId: order.branchId }
  );

  if (order.diningSession?.table?.id) {
    emitEvent(
      'table:updated',
      { tableId: order.diningSession.table.id },
      { organizationId: scope.organizationId, branchId: order.branchId }
    );
  }

  return order;
};

export const updateOrder = async (scope, orderId, data) => {
  const order = await prisma.$transaction(async (tx) => {
    const existing = await tx.restaurantOrder.findFirst({
      where: { id: orderId, ...getBranchWhere(scope) },
      include: { items: true },
    });

    if (!existing) {
      throw new AppError('Order not found.', 404);
    }

    if (existing.status === 'BILLED' || existing.status === 'CANCELLED') {
      throw new AppError('Billed or cancelled orders cannot be modified.', 409);
    }

    if (data.removeItemIds?.length) {
      for (const itemId of data.removeItemIds) {
        const target = existing.items.find((i) => i.id === itemId);
        if (!target) continue;
        if (target.isSentToKitchen) {
          throw new AppError(
            `"${target.itemNameSnapshot}" has already been sent to the kitchen and cannot be removed.`,
            409
          );
        }
        await tx.orderItem.delete({ where: { id: itemId } });
      }
    }

    if (data.updateItems?.length) {
      for (const upd of data.updateItems) {
        const target = existing.items.find((i) => i.id === upd.orderItemId);
        if (!target) {
          throw new AppError('Order item not found on this order.', 404);
        }
        if (target.isSentToKitchen) {
          throw new AppError(
            `"${target.itemNameSnapshot}" has already been sent to the kitchen and cannot be edited. Add a new order item instead.`,
            409
          );
        }
        await tx.orderItem.update({
          where: { id: target.id },
          data: {
            quantity: upd.quantity,
            lineTotal: multiplyMoney(target.unitPriceSnapshot, upd.quantity),
            ...(upd.notes !== undefined ? { notes: upd.notes || null } : {}),
          },
        });
      }
    }

    const itemsToAdd = data.addItems || [];
    if (itemsToAdd.length > 0) {
      const menuMap = await fetchAndValidateMenuItems(tx, scope.organizationId, itemsToAdd);
      for (const reqItem of itemsToAdd) {
        const dbItem = menuMap.get(reqItem.menuItemId);
        await tx.orderItem.create({
          data: {
            orderId,
            menuItemId: dbItem.id,
            itemNameSnapshot: dbItem.name,
            unitPriceSnapshot: dbItem.price,
            quantity: reqItem.quantity,
            lineTotal: multiplyMoney(dbItem.price, reqItem.quantity),
            notes: reqItem.notes || null,
            isSentToKitchen: false,
          },
        });
      }
    }

    if (data.items) {
      const anySent = existing.items.some((i) => i.isSentToKitchen);
      if (anySent) {
        throw new AppError(
          'Cannot replace all items after sending to kitchen. Use addItems to place additional items.',
          409
        );
      }
      const menuMap = await fetchAndValidateMenuItems(tx, scope.organizationId, data.items);
      await tx.orderItem.deleteMany({ where: { orderId } });
      await tx.orderItem.createMany({
        data: data.items.map((reqItem) => {
          const dbItem = menuMap.get(reqItem.menuItemId);
          return {
            orderId,
            menuItemId: dbItem.id,
            itemNameSnapshot: dbItem.name,
            unitPriceSnapshot: dbItem.price,
            quantity: reqItem.quantity,
            lineTotal: multiplyMoney(dbItem.price, reqItem.quantity),
            notes: reqItem.notes || null,
            isSentToKitchen: false,
          };
        }),
      });
    }

    const remainingItems = await tx.orderItem.findMany({ where: { orderId } });
    if (remainingItems.length === 0) {
      throw new AppError('An order must have at least one item. Cancel the order instead.', 400);
    }

    const subtotal = sumMoney(remainingItems.map((i) => i.lineTotal));

    const updated = await tx.restaurantOrder.update({
      where: { id: orderId },
      data: {
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
        subtotal,
      },
      include: ORDER_FULL_INCLUDE,
    });

    await recordAuditLog({
      tx,
      organizationId: scope.organizationId,
      branchId: existing.branchId,
      userId: scope.userId,
      action: 'ORDER_UPDATED',
      entityType: 'RestaurantOrder',
      entityId: orderId,
      metadata: { subtotal: subtotal.toString(), itemCount: remainingItems.length },
      ipAddress: scope.ipAddress,
    });

    return updated;
  });

  emitEvent(
    'order:updated',
    {
      orderId: order.id,
      diningSessionId: order.diningSessionId,
      guestStayId: order.guestStayId,
    },
    { organizationId: scope.organizationId, branchId: order.branchId }
  );

  if (order.diningSession?.table?.id) {
    emitEvent(
      'table:updated',
      { tableId: order.diningSession.table.id },
      { organizationId: scope.organizationId, branchId: order.branchId }
    );
  }

  return order;
};

export const updateOrderStatus = async (scope, orderId, nextStatus) => {
  const existing = await prisma.restaurantOrder.findFirst({
    where: { id: orderId, ...getBranchWhere(scope) },
  });
  if (!existing) {
    throw new AppError('Order not found.', 404);
  }

  if (existing.status === 'BILLED') {
    throw new AppError('Billed orders cannot change status.', 409);
  }

  const updated = await prisma.restaurantOrder.update({
    where: { id: orderId },
    data: { status: nextStatus },
    include: ORDER_FULL_INCLUDE,
  });

  await recordAuditLog({
    organizationId: scope.organizationId,
    branchId: existing.branchId,
    userId: scope.userId,
    action: 'ORDER_STATUS_CHANGED',
    entityType: 'RestaurantOrder',
    entityId: orderId,
    metadata: { from: existing.status, to: nextStatus },
    ipAddress: scope.ipAddress,
  });

  emitEvent(
    'order:updated',
    { orderId, status: nextStatus },
    { organizationId: scope.organizationId, branchId: existing.branchId }
  );
  return updated;
};
