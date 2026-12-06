import { LearnerCategory } from '@universal-ai-learning/shared';
import { z } from 'zod';
import { strongPasswordSchema } from './auth.validator';

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    preferredLanguage: z.string().trim().min(2).max(64).optional(),
    educationLevel: z.string().trim().max(120).nullable().optional(),
    institution: z.string().trim().max(180).nullable().optional(),
    learningInterests: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    learnerCategory: z.nativeEnum(LearnerCategory).nullable().optional(),
    targetExamId: z.string().trim().max(36).nullable().optional(),
    targetExamName: z.string().trim().max(160).nullable().optional(),
    studyGoals: z.string().trim().max(500).nullable().optional(),
    dailyStudyMinutes: z.coerce.number().int().min(10).max(960).optional(),
    learningPreferences: z
      .object({
        preferredPace: z.enum(['RELAXED', 'BALANCED', 'INTENSIVE']).optional(),
        preferredMode: z.enum(['CONCEPT_FIRST', 'PRACTICE_FIRST', 'MIXED']).optional(),
        dailyReminderEnabled: z.boolean().optional(),
        targetCompletionDate: z.string().trim().max(32).nullable().optional(),
      })
      .strict()
      .optional(),
    timezone: z.string().trim().min(2).max(64).optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: strongPasswordSchema,
    confirmNewPassword: z.string(),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'New passwords do not match',
  });

export const updateSettingsSchema = z
  .object({
    reducedMotion: z.boolean().optional(),
    themePreference: z.enum(['royal_navy', 'high_contrast']).optional(),
    emailNotifications: z.boolean().optional(),
    pushNotifications: z.boolean().optional(),
    studyReminders: z.boolean().optional(),
    quietHoursStart: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Use HH:MM format')
      .nullable()
      .optional(),
    quietHoursEnd: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Use HH:MM format')
      .nullable()
      .optional(),
  })
  .strict();
