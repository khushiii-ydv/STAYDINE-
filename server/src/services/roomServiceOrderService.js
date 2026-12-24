import { prisma } from '../config/database.js';
import { getBranchWhere } from '../middleware/permissionMiddleware.js';
import { AppError } from '../utils/apiResponse.js';
import { createOrder, listOrders } from './orderService.js';
import { createKot } from './kotService.js';

/**
 * Room-service orders MUST link strictly to the exact active GuestStay ID
 * within the authenticated tenant organization and branch.
 */
export const createRoomServiceOrder = async (scope, payload) => {
  const stay = await prisma.guestStay.findFirst({
    where: { id: payload.guestStayId, ...getBranchWhere(scope) },
    include: { room: { select: { roomNumber: true } } },
  });

  if (!stay) {
    throw new AppError('Guest stay not found.', 404);
  }

  if (stay.status !== 'ACTIVE') {
    throw new AppError(
      'Cannot place room-service orders against a closed or checked-out guest stay.',
      409
    );
  }

  const order = await createOrder(scope, {
    type: 'ROOM_SERVICE',
    guestStayId: stay.id,
    notes: payload.notes || null,
    idempotencyKey: payload.idempotencyKey || null,
    items: payload.items,
  });

  let kot = null;
  if (payload.sendToKitchen !== false) {
    const unsent = order.items.filter((i) => !i.isSentToKitchen);
    if (unsent.length > 0) {
      kot = await createKot(scope, {
        orderId: order.id,
        instructions: payload.notes || `Room Service – Room ${stay.room.roomNumber}`,
        idempotencyKey: payload.idempotencyKey ? `${payload.idempotencyKey}-kot` : null,
      });
    }
  }

  return { order, kot };
};

export const getRoomServiceOrdersByStay = async (scope, stayId) => {
  const stay = await prisma.guestStay.findFirst({
    where: { id: stayId, ...getBranchWhere(scope) },
  });
  if (!stay) {
    throw new AppError('Guest stay not found.', 404);
  }
  const result = await listOrders(scope, { guestStayId: stayId, type: 'ROOM_SERVICE', limit: 100 });
  return result.orders;
};
