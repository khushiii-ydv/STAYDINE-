import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { createOrder, listOrders } from './orderService.js';
import { createKot } from './kotService.js';

/**
 * Room-service orders MUST link strictly to the exact active GuestStay ID
 * (never just room number), so charges always belong to the correct guest.
 */
export const createRoomServiceOrder = async (payload, userId, ipAddress) => {
  const stay = await prisma.guestStay.findUnique({
    where: { id: payload.guestStayId },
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

  const order = await createOrder(
    {
      type: 'ROOM_SERVICE',
      guestStayId: stay.id,
      notes: payload.notes || null,
      idempotencyKey: payload.idempotencyKey || null,
      items: payload.items,
    },
    userId,
    ipAddress
  );

  let kot = null;
  if (payload.sendToKitchen !== false) {
    const unsent = order.items.filter((i) => !i.isSentToKitchen);
    if (unsent.length > 0) {
      kot = await createKot(
        {
          orderId: order.id,
          instructions: payload.notes || `Room Service – Room ${stay.room.roomNumber}`,
          idempotencyKey: payload.idempotencyKey ? `${payload.idempotencyKey}-kot` : null,
        },
        userId,
        ipAddress
      );
    }
  }

  return { order, kot };
};

export const getRoomServiceOrdersByStay = async (stayId) => {
  const stay = await prisma.guestStay.findUnique({ where: { id: stayId } });
  if (!stay) {
    throw new AppError('Guest stay not found.', 404);
  }
  const result = await listOrders({ guestStayId: stayId, type: 'ROOM_SERVICE', limit: 100 });
  return result.orders;
};
