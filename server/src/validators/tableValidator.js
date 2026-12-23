import { z } from 'zod';

export const tableStatusEnum = z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'NEEDS_CLEANING']);
export const reservationStatusEnum = z.enum(['RESERVED', 'SEATED', 'CANCELLED', 'NO_SHOW']);

export const createTableSchema = z.object({
  tableNumber: z.string().trim().min(1, 'Table number is required').max(20),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(30),
  section: z.string().trim().min(1).max(60).default('Main Dining'),
  positionX: z.coerce.number().int().min(0).default(0),
  positionY: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const updateTableSchema = z.object({
  tableNumber: z.string().trim().min(1).max(20).optional(),
  capacity: z.coerce.number().int().min(1).max(30).optional(),
  section: z.string().trim().min(1).max(60).optional(),
  positionX: z.coerce.number().int().min(0).optional(),
  positionY: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const updateTableStatusSchema = z.object({
  status: tableStatusEnum,
});

export const openSessionSchema = z.object({
  guestCount: z.coerce.number().int().min(1, 'At least 1 guest is required').max(30).default(1),
  notes: z.string().trim().max(400).optional().nullable(),
  reservationId: z.string().trim().min(1).optional().nullable(),
});

export const createTableReservationSchema = z.object({
  guestName: z.string().trim().min(2, 'Guest name is required').max(120),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
  partySize: z.coerce.number().int().min(1).max(30),
  reservedFor: z.string().datetime({ message: 'Valid reservation date/time is required' }),
  durationMinutes: z.coerce.number().int().min(30).max(360).default(90),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const updateReservationStatusSchema = z.object({
  status: reservationStatusEnum,
});
