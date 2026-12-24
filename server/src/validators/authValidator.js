import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
});

export const googleLoginSchema = z.object({
  idToken: z.string({ required_error: 'Google ID token is required' }).min(20),
});

export const verifyEmailSchema = z.object({
  token: z.string({ required_error: 'Verification token is required' }).min(16),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email address is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email address is required'),
});

export const resetPasswordSchema = z.object({
  token: z.string({ required_error: 'Reset token is required' }).min(16),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const switchContextSchema = z.object({
  organizationId: z.string().trim().min(1).optional(),
  branchId: z.string().trim().min(1).optional(),
});

export const mfaCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit authenticator code'),
});

export const mfaChallengeSchema = z.object({
  mfaChallengeToken: z.string().min(20),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit authenticator code'),
});
