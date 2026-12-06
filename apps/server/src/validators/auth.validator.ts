import { z } from 'zod';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(72, 'Password must not exceed 72 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const countryCodeSchema = z
  .string()
  .trim()
  .regex(/^\+\d{1,4}$/, 'Country code must start with + followed by 1 to 4 digits');

export const mobileDigitsSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s-]/g, ''))
  .refine((val) => /^\d{6,15}$/.test(val), {
    message: 'Mobile number must contain 6 to 15 digits',
  });

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120, 'Full name must be at most 120 characters'),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    countryCode: countryCodeSchema,
    mobileNumber: mobileDigitsSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({
        message: 'You must accept the terms and conditions to register',
      }),
    }),
    platform: z.enum(['WEB', 'ANDROID']).default('WEB'),
    deviceName: z.string().trim().max(120).optional(),
  })
  .strict() // Rejects unallowed fields such as `role` to prevent self-elevation
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export const loginSchema = z
  .object({
    identifier: z
      .string()
      .trim()
      .min(3, 'Please enter your registered email or mobile number'),
    password: z.string().min(1, 'Password is required'),
    platform: z.enum(['WEB', 'ANDROID']).default('WEB'),
    deviceName: z.string().trim().max(120).optional(),
  })
  .strict();

export const refreshSchema = z
  .object({
    refreshToken: z.string().min(16).optional(),
  })
  .strict();

export const logoutSchema = z
  .object({
    refreshToken: z.string().min(16).optional(),
    allDevices: z.boolean().optional(),
  })
  .strict();

export const verifyEmailSchema = z
  .object({
    token: z.string().trim().min(16, 'Invalid verification token'),
  })
  .strict();

export const resendEmailSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().optional(),
  })
  .strict();

export const sendOtpSchema = z
  .object({
    countryCode: countryCodeSchema.optional(),
    mobileNumber: mobileDigitsSchema.optional(),
  })
  .strict();

export const verifyOtpSchema = z
  .object({
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
    countryCode: countryCodeSchema.optional(),
    mobileNumber: mobileDigitsSchema.optional(),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Invalid password reset token'),
    newPassword: strongPasswordSchema,
    confirmNewPassword: z.string(),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'New passwords do not match',
  });

export { strongPasswordSchema };
