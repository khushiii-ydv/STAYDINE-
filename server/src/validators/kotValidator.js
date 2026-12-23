import { z } from 'zod';

export const kotStatusEnum = z.enum(['PENDING', 'PREPARING', 'READY', 'SERVED', 'CANCELLED']);

export const createKotSchema = z.object({
  orderId: z.string().trim().min(1, 'Order ID is required'),
  orderItemIds: z.array(z.string().trim().min(1)).optional(),
  instructions: z.string().trim().max(400).optional().nullable(),
  idempotencyKey: z.string().trim().min(1).max(100).optional().nullable(),
});

export const updateKotStatusSchema = z.object({
  status: kotStatusEnum,
});
