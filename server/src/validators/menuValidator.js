import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  description: z.string().trim().max(300).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const createMenuItemSchema = z.object({
  categoryId: z.string().trim().min(1, 'Category is required'),
  name: z.string().trim().min(2, 'Item name is required').max(120),
  description: z.string().trim().max(400).optional().nullable(),
  price: z.coerce.number().positive('Price must be greater than zero').max(100000),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  imageUrl: z.string().trim().url('Must be a valid URL').optional().nullable().or(z.literal('')),
});

export const updateMenuItemSchema = z.object({
  categoryId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).optional().nullable(),
  price: z.coerce.number().positive('Price must be greater than zero').max(100000).optional(),
  isVeg: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  isActive: z.boolean().optional(),
  imageUrl: z.string().trim().url('Must be a valid URL').optional().nullable().or(z.literal('')),
});

export const updateAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
});
