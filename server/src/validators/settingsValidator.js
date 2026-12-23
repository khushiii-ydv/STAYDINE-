import { z } from 'zod';

export const taxAppliesToEnum = z.enum(['ALL', 'RESTAURANT', 'LODGING']);

export const createTaxSchema = z.object({
  name: z.string().trim().min(2, 'Tax name is required').max(80),
  rate: z.coerce.number().min(0, 'Rate cannot be negative').max(100, 'Rate cannot exceed 100%'),
  appliesTo: taxAppliesToEnum.default('ALL'),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
  description: z.string().trim().max(250).optional().nullable(),
});

export const updateTaxSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  rate: z.coerce.number().min(0).max(100).optional(),
  appliesTo: taxAppliesToEnum.optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
  description: z.string().trim().max(250).optional().nullable(),
});

export const updateAppSettingsSchema = z.object({
  business_name: z.string().trim().min(2).max(120).optional(),
  business_address: z.string().trim().max(250).optional(),
  business_phone: z.string().trim().max(40).optional(),
  business_gstin: z.string().trim().max(30).optional(),
  currency_code: z.string().trim().min(3).max(5).optional(),
  currency_symbol: z.string().trim().min(1).max(5).optional(),
  invoice_prefix: z.string().trim().min(1).max(10).optional(),
});
