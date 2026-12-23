import { z } from 'zod';

export const idProofTypeEnum = z.enum([
  'AADHAAR',
  'PASSPORT',
  'DRIVING_LICENSE',
  'VOTER_ID',
  'PAN_CARD',
  'OTHER',
]);

export const createGuestSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
  email: z.string().trim().email('Invalid email address').optional().nullable().or(z.literal('')),
  idProofType: idProofTypeEnum,
  idProofNumber: z.string().trim().min(4, 'ID proof number is required').max(60),
  address: z.string().trim().max(300).optional().nullable(),
});

export const updateGuestSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  email: z.string().trim().email('Invalid email address').optional().nullable().or(z.literal('')),
  idProofType: idProofTypeEnum.optional(),
  idProofNumber: z.string().trim().min(4).max(60).optional(),
  address: z.string().trim().max(300).optional().nullable(),
});
