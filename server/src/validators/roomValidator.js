import { z } from 'zod';

export const roomCategoryEnum = z.enum(['STANDARD', 'DELUXE', 'SUITE']);
export const roomStatusEnum = z.enum([
  'VACANT',
  'OCCUPIED',
  'RESERVED',
  'HOUSEKEEPING',
  'MAINTENANCE',
]);

export const createRoomSchema = z.object({
  roomNumber: z.string().trim().min(1, 'Room number is required').max(20),
  floor: z.coerce.number().int().min(0, 'Floor must be 0 or higher').max(100),
  category: roomCategoryEnum,
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(20),
  nightlyTariff: z.coerce
    .number()
    .positive('Nightly tariff must be greater than zero')
    .max(1000000),
  description: z.string().trim().max(400).optional().nullable(),
});

export const updateRoomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(20).optional(),
  floor: z.coerce.number().int().min(0).max(100).optional(),
  category: roomCategoryEnum.optional(),
  capacity: z.coerce.number().int().min(1).max(20).optional(),
  nightlyTariff: z.coerce.number().positive().max(1000000).optional(),
  description: z.string().trim().max(400).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateRoomStatusSchema = z.object({
  status: roomStatusEnum,
});
