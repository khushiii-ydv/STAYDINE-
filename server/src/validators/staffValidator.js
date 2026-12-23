import { z } from 'zod';

export const userRoleEnum = z.enum(['ADMIN', 'RECEPTIONIST', 'WAITER']);

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().toLowerCase().email('Valid email address is required'),
  phone: z.string().trim().max(25).optional().nullable(),
  role: userRoleEnum,
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100),
});

export const updateStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(25).optional().nullable(),
  role: userRoleEnum.optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100).optional(),
});
