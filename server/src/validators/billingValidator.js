import { z } from 'zod';

export const discountTypeEnum = z.enum(['PERCENTAGE', 'FIXED']);
export const paymentMethodEnum = z.enum(['CASH', 'CARD', 'UPI', 'OTHER']);

export const generateRestaurantInvoiceSchema = z.object({
  billedToName: z.string().trim().min(1).max(120).optional(),
  taxConfigId: z.string().trim().min(1).optional().nullable(),
  discountType: discountTypeEnum.optional().nullable(),
  discountValue: z.coerce.number().min(0).max(1000000).default(0),
  discountReason: z.string().trim().max(200).optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const createPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1, 'Invoice ID is required'),
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  method: paymentMethodEnum,
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
  idempotencyKey: z.string().trim().min(1).max(120).optional().nullable(),
});
