import { z } from 'zod';

const orderItemInputSchema = z.object({
  menuItemId: z.string().trim().min(1, 'Menu item is required'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(99),
  notes: z.string().trim().max(250).optional().nullable(),
});

export const createOrderSchema = z.object({
  type: z.enum(['DINE_IN', 'ROOM_SERVICE']).default('DINE_IN'),
  diningSessionId: z.string().trim().min(1).optional().nullable(),
  guestStayId: z.string().trim().min(1).optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
  idempotencyKey: z.string().trim().min(1).max(100).optional().nullable(),
  items: z.array(orderItemInputSchema).min(1, 'Order must contain at least one item'),
});

export const updateOrderSchema = z.object({
  notes: z.string().trim().max(400).optional().nullable(),
  items: z.array(orderItemInputSchema).min(1, 'Order must contain at least one item').optional(),
  addItems: z.array(orderItemInputSchema).optional(),
  updateItems: z
    .array(
      z.object({
        orderItemId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
        notes: z.string().trim().max(250).optional().nullable(),
      })
    )
    .optional(),
  removeItemIds: z.array(z.string().trim().min(1)).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['OPEN', 'CONFIRMED', 'IN_KITCHEN', 'SERVED', 'BILLED', 'CANCELLED']),
});
