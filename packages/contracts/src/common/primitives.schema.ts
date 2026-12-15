import { z } from 'zod';

export const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), 'Use at least one letter and one number');

export const EmailSchema = z
  .email('Enter a valid email address')
  .max(254)
  .transform((value) => value.toLowerCase());

export const PhoneSchema = z
  .string()
  .trim()
  .min(7, 'Enter a valid phone number')
  .max(32)
  .refine((value) => value.replace(/\D/g, '').length >= 7, 'Enter a valid phone number');

export const UrlFieldSchema = z.url().max(2048).nullable().optional();
