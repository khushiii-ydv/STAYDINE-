import { z } from 'zod';
import { roomCategoryEnum } from './roomValidator.js';

export const bookingStatusEnum = z.enum([
  'PENDING',
  'CONFIRMED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'CANCELLED',
  'NO_SHOW',
]);

const isoDateString = z
  .string({ required_error: 'Date is required' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

export const createBookingSchema = z
  .object({
    guestId: z.string().trim().min(1, 'Guest is required'),
    roomId: z.string().trim().min(1).optional().nullable(),
    requestedCategory: roomCategoryEnum,
    checkInDate: isoDateString,
    checkOutDate: isoDateString,
    numberOfGuests: z.coerce.number().int().min(1, 'At least 1 guest is required').max(20),
    numberOfRooms: z.coerce.number().int().min(1).max(10).default(1),
    status: z.enum(['PENDING', 'CONFIRMED']).default('CONFIRMED'),
    specialRequests: z.string().trim().max(500).optional().nullable(),
  })
  .refine((data) => data.checkOutDate > data.checkInDate, {
    message: 'Check-out date must be after check-in date.',
    path: ['checkOutDate'],
  });

export const updateBookingSchema = z.object({
  roomId: z.string().trim().min(1).optional().nullable(),
  requestedCategory: roomCategoryEnum.optional(),
  checkInDate: isoDateString.optional(),
  checkOutDate: isoDateString.optional(),
  numberOfGuests: z.coerce.number().int().min(1).max(20).optional(),
  status: bookingStatusEnum.optional(),
  specialRequests: z.string().trim().max(500).optional().nullable(),
});

export const availabilityQuerySchema = z
  .object({
    checkInDate: isoDateString,
    checkOutDate: isoDateString,
    category: roomCategoryEnum.optional(),
    guests: z.coerce.number().int().min(1).max(20).optional(),
    excludeBookingId: z.string().trim().min(1).optional(),
  })
  .refine((data) => data.checkOutDate > data.checkInDate, {
    message: 'Check-out date must be after check-in date.',
    path: ['checkOutDate'],
  });
