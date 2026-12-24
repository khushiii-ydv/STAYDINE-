import { z } from 'zod';

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Business name is required').max(140).optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  address: z.string().trim().min(5).max(300).optional(),
  businessType: z.enum(['RESTAURANT', 'HOTEL', 'BOTH']).optional(),
});

export const createBranchSchema = z.object({
  name: z.string().trim().min(2, 'Branch name is required').max(100),
  code: z
    .string()
    .trim()
    .min(2, 'Branch code is required')
    .max(20)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens, or underscores'),
  phone: z.string().trim().max(25).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  isDefault: z.boolean().optional(),
});

export const updateBranchSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  code: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .regex(/^[A-Za-z0-9_-]+$/)
    .optional(),
  phone: z.string().trim().max(25).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});
