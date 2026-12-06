import { Prisma } from '@prisma/client';
import type {
  UpdateProfileRequest,
  UpdateUserSettingsRequest,
} from '@universal-ai-learning/shared';
import { prisma } from '../config/database';
import {
  userWithRelationsInclude,
  type UserWithRelations,
} from './auth.repository';

export class UserRepository {
  async findById(userId: string): Promise<UserWithRelations | null> {
    return prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: userWithRelationsInclude,
    });
  }

  async updateProfile(
    userId: string,
    data: UpdateProfileRequest,
    mergedPreferences?: Prisma.InputJsonValue,
  ): Promise<UserWithRelations> {
    const profileUpdate: Prisma.UserProfileUpdateInput = {
      ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
      ...(data.preferredLanguage !== undefined
        ? { preferredLanguage: data.preferredLanguage }
        : {}),
      ...(data.educationLevel !== undefined
        ? { educationLevel: data.educationLevel }
        : {}),
      ...(data.institution !== undefined ? { institution: data.institution } : {}),
      ...(data.learningInterests !== undefined
        ? { learningInterestsJson: data.learningInterests }
        : {}),
      ...(data.learnerCategory !== undefined
        ? { learnerCategory: data.learnerCategory }
        : {}),
      ...(data.targetExamId !== undefined
        ? {
            targetExam: data.targetExamId
              ? { connect: { id: data.targetExamId } }
              : { disconnect: true },
          }
        : {}),
      ...(data.targetExamName !== undefined
        ? { targetExamName: data.targetExamName }
        : {}),
      ...(data.studyGoals !== undefined ? { studyGoals: data.studyGoals } : {}),
      ...(data.dailyStudyMinutes !== undefined
        ? { dailyStudyMinutes: data.dailyStudyMinutes }
        : {}),
      ...(mergedPreferences !== undefined
        ? { learningPreferencesJson: mergedPreferences }
        : {}),
      ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
      ...(data.bio !== undefined ? { bio: data.bio } : {}),
      ...(data.onboardingCompleted !== undefined
        ? { onboardingCompleted: data.onboardingCompleted }
        : {}),
    };

    return prisma.user.update({
      where: { id: userId },
      data: {
        profile: {
          upsert: {
            create: {
              fullName: data.fullName ?? 'Learner',
              preferredLanguage: data.preferredLanguage ?? 'English',
              educationLevel: data.educationLevel ?? null,
              institution: data.institution ?? null,
              learningInterestsJson: data.learningInterests ?? [],
              learnerCategory: data.learnerCategory ?? null,
              targetExamName: data.targetExamName ?? null,
              studyGoals: data.studyGoals ?? null,
              dailyStudyMinutes: data.dailyStudyMinutes ?? 60,
              learningPreferencesJson: mergedPreferences ?? {},
              timezone: data.timezone ?? 'Asia/Kolkata',
              bio: data.bio ?? null,
              onboardingCompleted: data.onboardingCompleted ?? false,
            },
            update: profileUpdate,
          },
        },
      },
      include: userWithRelationsInclude,
    });
  }

  async updateAvatarUrl(
    userId: string,
    avatarUrl: string,
  ): Promise<UserWithRelations> {
    return prisma.user.update({
      where: { id: userId },
      data: {
        profile: {
          update: {
            avatarUrl,
          },
        },
      },
      include: userWithRelationsInclude,
    });
  }

  async updatePasswordAndRevokeOtherSessions(
    userId: string,
    newPasswordHash: string,
  ): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      });

      await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  async getOrCreateSettings(userId: string) {
    return prisma.userSetting.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async updateSettings(userId: string, data: UpdateUserSettingsRequest) {
    return prisma.userSetting.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    });
  }

  async getDashboardData(userId: string) {
    const [
      activeStudyPlans,
      recentPracticeSessions,
      recentTestAttempts,
      unreadNotificationCount,
      totalPracticeSessions,
      totalTestAttempts,
      upcomingExams,
    ] = await Promise.all([
      prisma.studyPlan.findMany({
        where: { userId, status: 'ACTIVE' },
        orderBy: { targetDate: 'asc' },
        take: 5,
      }),
      prisma.practiceSession.findMany({
        where: { userId },
        orderBy: { startedAt: 'desc' },
        take: 5,
      }),
      prisma.testAttempt.findMany({
        where: { userId },
        orderBy: { startedAt: 'desc' },
        take: 5,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
      prisma.practiceSession.count({ where: { userId } }),
      prisma.testAttempt.count({ where: { userId } }),
      prisma.exam.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        take: 6,
      }),
    ]);

    return {
      activeStudyPlans,
      recentPracticeSessions,
      recentTestAttempts,
      unreadNotificationCount,
      totalPracticeSessions,
      totalTestAttempts,
      upcomingExams,
    };
  }

  async listNotifications(userId: string) {
    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}

export const userRepository = new UserRepository();
