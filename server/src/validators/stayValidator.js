import { z } from 'zod';
import { discountTypeEnum, paymentMethodEnum } from './billingValidator.js';

const isoDateString = z
  .string({ required_error: 'Date is required' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

export const checkInSchema = z.object({
  bookingId: z.string().trim().min(1).optional().nullable(),
  guestId: z.string().trim().min(1).optional().nullable(),
  roomId: z.string().trim().min(1, 'Room selection is required'),
  expectedCheckOutDate: isoDateString,
  numberOfGuests: z.coerce.number().int().min(1, 'At least 1 guest is required').max(20),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const addRoomChargeSchema = z.object({
  category: z.enum(['LAUNDRY', 'MINIBAR', 'SPA', 'TRANSPORT', 'EXTRA_BED', 'OTHER']).default('OTHER'),
  description: z.string().trim().min(2, 'Charge description is required').max(200),
  quantity: z.coerce.number().int().min(1).max(100).default(1),
  unitPrice: z.coerce.number().positive('Unit price must be greater than zero').max(1000000),
});

export const createRoomServiceOrderSchema = z.object({
  guestStayId: z.string().trim().min(1, 'Active guest stay ID is required'),
  notes: z.string().trim().max(400).optional().nullable(),
  sendToKitchen: z.boolean().default(true),
  idempotencyKey: z.string().trim().min(1).max(100).optional().nullable(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
        notes: z.string().trim().max(250).optional().nullable(),
      })
    )
    .min(1, 'At least one menu item is required'),
});

export const generateStayInvoiceSchema = z.object({
  taxConfigId: z.string().trim().min(1).optional().nullable(),
  discountType: discountTypeEnum.optional().nullable(),
  discountValue: z.coerce.number().min(0).max(1000000).default(0),
  discountReason: z.string().trim().max(200).optional().nullable(),
  billableNightsOverride: z.coerce.number().int().min(1).max(365).optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
  allowManagerOverride: z.boolean().default(false),
});

export const checkOutSchema = z.object({
  taxConfigId: z.string().trim().min(1).optional().nullable(),
  discountType: discountTypeEnum.optional().nullable(),
  discountValue: z.coerce.number().min(0).max(1000000).default(0),
  discountReason: z.string().trim().max(200).optional().nullable(),
  billableNightsOverride: z.coerce.number().int().min(1).max(365).optional().nullable(),
  allowManagerOverride: z.boolean().default(false),
  notes: z.string().trim().max(400).optional().nullable(),
  payments: z
    .array(
      z.object({
        amount: z.coerce.number().positive(),
        method: paymentMethodEnum,
        referenceNumber: z.string().trim().max(100).optional().nullable(),
        idempotencyKey: z.string().trim().min(1).max(120).optional().nullable(),
      })
    )
    .default([]),
});
