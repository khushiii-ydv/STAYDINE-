import { z } from 'zod';

export const legacyRoleEnum = z.enum(['ADMIN', 'RECEPTIONIST', 'WAITER']);
export const roleKeyEnum = z.enum([
  'BUSINESS_OWNER',
  'BUSINESS_MANAGER',
  'RECEPTIONIST',
  'WAITER',
  'KITCHEN_STAFF',
  'CASHIER',
]);

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().toLowerCase().email('Valid email address is required'),
  phone: z.string().trim().max(25).optional().nullable(),
  role: legacyRoleEnum.optional(),
  roleKey: roleKeyEnum.optional(),
  allBranches: z.boolean().default(false),
  branchIds: z.array(z.string().trim().min(1)).default([]),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const updateStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(25).optional().nullable(),
  role: legacyRoleEnum.optional(),
  roleKey: roleKeyEnum.optional(),
  allBranches: z.boolean().optional(),
  branchIds: z.array(z.string().trim().min(1)).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128).optional(),
});

export const createInvitationSchema = z.object({
  fullName: z.string().trim().min(2, 'Employee name is required').max(120),
  email: z.string().trim().toLowerCase().email('Valid email address is required'),
  roleKey: roleKeyEnum.default('WAITER'),
  allBranches: z.boolean().default(false),
  branchIds: z.array(z.string().trim().min(1)).default([]),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, 'Invitation token is required'),
  fullName: z.string().trim().min(2).max(120).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128).optional(),
});
