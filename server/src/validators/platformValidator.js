import { z } from 'zod';

export const rejectOrganizationSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a rejection reason').max(500),
});

export const suspendOrganizationSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a suspension reason').max(500),
});

export const manualOnboardOrganizationSchema = z.object({
  ownerFullName: z.string().trim().min(2, 'Owner full name is required').max(120),
  businessName: z.string().trim().min(2, 'Business name is required').max(140),
  businessType: z.enum(['RESTAURANT', 'HOTEL', 'BOTH']),
  businessEmail: z.string().trim().toLowerCase().email('Valid business email is required'),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(25),
  address: z.string().trim().min(5, 'Business address is required').max(300),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  status: z.enum(['APPROVED', 'PENDING']).default('APPROVED'),
  planCode: z.enum(['FREE_TRIAL', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE']).default('FREE_TRIAL'),
});

export const updateSubscriptionSchema = z.object({
  planCode: z.enum(['FREE_TRIAL', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE']),
  status: z.enum(['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED']),
  endDate: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const toggleUserStatusSchema = z.object({
  isActive: z.boolean(),
});
