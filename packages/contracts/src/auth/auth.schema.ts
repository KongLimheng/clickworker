import { z } from 'zod';

import { EmailSchema, PasswordSchema, PhoneSchema } from '../common/primitives.schema.js';
import { ApiUserSchema } from '../users/users.schema.js';
export const AuthResponseSchema = z.object({
  user: ApiUserSchema,
  accessToken: z.string(),
  expiresIn: z.number().int().positive(),
});

export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const RegisterRequestSchema = z
  .strictObject({
    role: z.enum(['SEEKER', 'EMPLOYER']),
    name: z.string().trim().min(2).max(120).optional(),
    email: EmailSchema.optional(),
    phone: PhoneSchema.optional(),
    password: PasswordSchema,
    companyName: z.string().trim().min(2).max(160).optional(),
    contactName: z.string().trim().min(2).max(120).optional(),
    contactTitle: z.string().trim().max(120).optional(),
    companySector: z.string().trim().max(120).optional(),
    companySize: z.string().trim().max(50).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.email && !data.phone) {
      ctx.addIssue({
        code: 'custom',
        path: ['email'],
        message: 'Provide an email address or a phone number',
      });
    }
    if (data.role === 'SEEKER' && !data.name) {
      ctx.addIssue({ code: 'custom', path: ['name'], message: 'Your name is required' });
    }
    if (data.role === 'EMPLOYER') {
      if (!data.companyName) {
        ctx.addIssue({ code: 'custom', path: ['companyName'], message: 'Company name is required' });
      }
      if (!data.contactName) {
        ctx.addIssue({ code: 'custom', path: ['contactName'], message: 'HR contact name is required' });
      }
    }
  });

export const LoginRequestSchema = z.strictObject({
  identifier: z.string().trim().min(5, 'Enter your email or phone number').max(254),
  password: z.string().min(1).max(128),
});

export const ChangePasswordRequestSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: PasswordSchema,
});
