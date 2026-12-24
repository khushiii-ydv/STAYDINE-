import { z } from 'zod';

export const businessTypeEnum = z.enum(['RESTAURANT', 'HOTEL', 'BOTH']);

export const registerBusinessSchema = z
  .object({
    ownerFullName: z.string().trim().min(2, 'Owner full name is required').max(120),
    businessName: z.string().trim().min(2, 'Business name is required').max(140),
    businessType: businessTypeEnum,
    businessEmail: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please enter a valid business email address'),
    phone: z.string().trim().min(7, 'Please enter a valid phone number').max(25),
    address: z.string().trim().min(5, 'Business address is required').max(300),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
