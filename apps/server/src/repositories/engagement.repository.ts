import {
  AnnouncementAudience,
  AnnouncementPriority,
  DeliveryChannel,
  DeliveryStatus,
  DevicePlatform,
  LearnerCategory,
  NotificationCategory,
  Prisma,
  QuestionVerificationStatus,
  ReminderFrequency,
  ReminderSourceType,
  ReviewStatus,
  RoleCode,
  SupportCategory,
  SupportTicketStatus,
} from '@prisma/client';
import { prisma } from '../config/database';

const ALL_NOTIFICATION_CATEGORIES = [
  'REMINDER',
  'EXAM',
  'DPP',
  'AI',
  'SYSTEM',
  'STUDY_REMINDER',
  'DAILY_TARGET',
  'MISSED_TASK',
  'REVISION_REMINDER',
  'EXAM_COUNTDOWN',
  'UPCOMING_DEADLINE',
  'MOCK_RESULT',
  'WEAK_TOPIC',
  'MILESTONE',
  'CAREER_RECOMMENDATION',
  'SECURITY_ALERT',
  'ANNOUNCEMENT',
];

export const ACHIEVEMENT_SEED_DEFS = [
  {
    code: 'FIRST_STUDY_SESSION',
    title: 'First Study Session',
    description: 'Log your first completed study session in the Smart Study Planner.',
    category: 'Study Habit',
    points: 25,
    conditionType: 'STUDY_SESSIONS' as const,
    threshold: 1,
    sortOrder: 1,
  },
  {
    code: 'FIRST_COMPLETED_CHAPTER',
    title: 'Chapter Finisher',
    description: 'Mark your first syllabus chapter or topic as completed.',
    category: 'Syllabus Mastery',
    points: 40,
    conditionType: 'COMPLETED_CHAPTERS' as const,
    threshold: 1,
    sortOrder: 2,
  },
  {
    code: 'FIRST_MOCK_TEST',
    title: 'Mock Test Debut',
    description: 'Complete and submit your first full or sectional mock examination.',
    category: 'Examinations',
    points: 50,
    conditionType: 'MOCK_TESTS' as const,
    threshold: 1,
    sortOrder: 3,
  },
  {
    code: 'FIRST_REVISION_SESSION',
    title: 'Spaced Revision Starter',
    description: 'Complete your first scheduled spaced-repetition review.',
    category: 'Revision',
    points: 25,
    conditionType: 'REVISION_SESSIONS' as const,
    threshold: 1,
    sortOrder: 4,
  },
  {
    code: 'STREAK_7_DAYS',
    title: '7-Day Learning Streak',
    description: 'Maintain genuine learning activity across 7 consecutive calendar days.',
    category: 'Consistency',
    points: 100,
    conditionType: 'STREAK_DAYS' as const,
    threshold: 7,
    sortOrder: 5,
  },
  {
    code: 'STREAK_30_DAYS',
    title: '30-Day Learning Streak',
    description: 'Sustain verified learning activity across 30 consecutive days.',
    category: 'Consistency',
    points: 350,
    conditionType: 'STREAK_DAYS' as const,
    threshold: 30,
    sortOrder: 6,
  },
  {
    code: 'QUESTIONS_100_ATTEMPTED',
    title: 'Century of Practice',
    description: 'Attempt 100 verified practice or mock examination questions.',
    category: 'Examinations',
    points: 150,
    conditionType: 'QUESTIONS_ATTEMPTED' as const,
    threshold: 100,
    sortOrder: 7,
  },
  {
    code: 'TOPIC_ACCURACY_IMPROVEMENT',
    title: 'Accuracy Climber',
    description: 'Achieve >=70% mastery in a tracked topic or show positive mock accuracy gain.',
    category: 'Mastery',
    points: 120,
    conditionType: 'TOPIC_ACCURACY_IMPROVEMENT' as const,
    threshold: 1,
    sortOrder: 8,
  },
  {
    code: 'COMPLETED_LEARNING_ROADMAP',
    title: 'Roadmap Completer',
    description: 'Complete a multi-step study plan or goal chapter roadmap.',
    category: 'Planning',
    points: 200,
    conditionType: 'COMPLETED_ROADMAP' as const,
    threshold: 1,
    sortOrder: 9,
  },
  {
    code: 'FIRST_COMPLETED_CODING_PROJECT',
    title: 'First Coding Project',
    description: 'Complete a practical coding project milestone under a technical goal.',
    category: 'Projects',
    points: 150,
    conditionType: 'COMPLETED_CODING_PROJECT' as const,
    threshold: 1,
    sortOrder: 10,
  },
];

export class EngagementRepository {
  // --------------------------------------------------------------------------
  // NOTIFICATIONS & PREFERENCES
  // --------------------------------------------------------------------------

  async listNotifications(params: {
    userId: string;
    category?: NotificationCategory;
    unreadOnly?: boolean;
    limit?: number;
  }) {
    const where: Prisma.NotificationWhereInput = {
      userId: params.userId,
      ...(params.category ? { category: params.category } : {}),
      ...(params.unreadOnly ? { isRead: false } : {}),
    };

    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: params.limit ?? 50,
      }),
      prisma.notification.count({
        where: { userId: params.userId, isRead: false },
      }),
    ]);

    return { items, unreadCount };
  }

  async findNotificationById(id: string, userId: string) {
    return prisma.notification.findFirst({
      where: { id, userId },
    });
  }

  async createNotification(data: {
    userId: string;
    category: NotificationCategory;
    title: string;
    body: string;
    deepLink?: string | null;
    metadataJson?: Prisma.InputJsonValue;
    reminderId?: string | null;
    announcementId?: string | null;
  }) {
    return prisma.notification.create({
      data: {
        userId: data.userId,
        category: data.category,
        title: data.title,
        body: data.body,
        deepLink: data.deepLink ?? null,
        metadataJson: data.metadataJson,
        reminderId: data.reminderId ?? null,
        announcementId: data.announcementId ?? null,
      },
    });
  }

  async markNotificationRead(id: string, userId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) return null;
    return prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: existing.readAt ?? new Date() },
    });
  }

  async markAllNotificationsRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async deleteNotification(id: string, userId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) return false;
    await prisma.notification.delete({ where: { id: existing.id } });
    return true;
  }

  async getOrCreatePreference(userId: string) {
    const existing = await prisma.notificationPreference.findUnique({
      where: { userId },
    });
    if (existing) return existing;

    const userSettings = await prisma.userSetting.findUnique({
      where: { userId },
    });
    const profile = await prisma.userProfile.findUnique({
      where: { userId },
      select: { timezone: true },
    });

    return prisma.notificationPreference.create({
      data: {
        userId,
        preferredReminderTime: '08:00',
        timezone: profile?.timezone ?? 'Asia/Kolkata',
        quietHoursStart: userSettings?.quietHoursStart ?? null,
        quietHoursEnd: userSettings?.quietHoursEnd ?? null,
        emailEnabled: userSettings?.emailNotifications ?? true,
        pushEnabled: userSettings?.pushNotifications ?? true,
        inAppEnabled: true,
        weeklyReportEnabled: true,
        reminderFrequency: ReminderFrequency.DAILY,
        enabledCategoriesJson: ALL_NOTIFICATION_CATEGORIES,
      },
    });
  }

  async updatePreference(
    userId: string,
    data: {
      preferredReminderTime?: string;
      timezone?: string;
      quietHoursStart?: string | null;
      quietHoursEnd?: string | null;
      emailEnabled?: boolean;
      pushEnabled?: boolean;
      inAppEnabled?: boolean;
      weeklyReportEnabled?: boolean;
      reminderFrequency?: ReminderFrequency;
      enabledCategoriesJson?: string[];
    },
  ) {
    await this.getOrCreatePreference(userId);
    const updated = await prisma.notificationPreference.update({
      where: { userId },
      data,
    });

    // Keep Part 3 UserSetting aligned for quiet hours & top-level channel toggles
    await prisma.userSetting
      .upsert({
        where: { userId },
        update: {
          ...(data.emailEnabled !== undefined
            ? { emailNotifications: data.emailEnabled }
            : {}),
          ...(data.pushEnabled !== undefined
            ? { pushNotifications: data.pushEnabled }
            : {}),
          ...(data.quietHoursStart !== undefined
            ? { quietHoursStart: data.quietHoursStart }
            : {}),
          ...(data.quietHoursEnd !== undefined
            ? { quietHoursEnd: data.quietHoursEnd }
            : {}),
        },
        create: {
          userId,
          emailNotifications: updated.emailEnabled,
          pushNotifications: updated.pushEnabled,
          quietHoursStart: updated.quietHoursStart,
          quietHoursEnd: updated.quietHoursEnd,
        },
      })
      .catch(() => undefined);

    return updated;
  }

  // --------------------------------------------------------------------------
  // DEVICES & DELIVERY LOGGING
  // --------------------------------------------------------------------------

  async upsertDevice(data: {
    userId: string;
    platform: DevicePlatform;
    deviceToken: string;
    deviceName?: string;
    appVersion?: string;
  }) {
    return prisma.notificationDevice.upsert({
      where: {
        userId_deviceToken: {
          userId: data.userId,
          deviceToken: data.deviceToken,
        },
      },
      update: {
        platform: data.platform,
        deviceName: data.deviceName ?? undefined,
        appVersion: data.appVersion ?? undefined,
        isActive: true,
        invalidatedAt: null,
        lastSeenAt: new Date(),
      },
      create: {
        userId: data.userId,
        platform: data.platform,
        deviceToken: data.deviceToken,
        deviceName: data.deviceName ?? null,
        appVersion: data.appVersion ?? null,
        isActive: true,
      },
    });
  }

  async listDevices(userId: string) {
    return prisma.notificationDevice.findMany({
      where: { userId },
      orderBy: { lastSeenAt: 'desc' },
    });
  }

  async invalidateDevice(userId: string, deviceIdOrToken: string) {
    const existing = await prisma.notificationDevice.findFirst({
      where: {
        userId,
        OR: [{ id: deviceIdOrToken }, { deviceToken: deviceIdOrToken }],
      },
    });
    if (!existing) return false;
    await prisma.notificationDevice.update({
      where: { id: existing.id },
      data: { isActive: false, invalidatedAt: new Date() },
    });
    return true;
  }

  async listActiveDevices(userId: string) {
    return prisma.notificationDevice.findMany({
      where: { userId, isActive: true },
    });
  }

  async findDeliveryByDedupeKey(dedupeKey: string) {
    return prisma.notificationDelivery.findUnique({ where: { dedupeKey } });
  }

  async recordDelivery(data: {
    notificationId?: string | null;
    userId: string;
    channel: DeliveryChannel;
    templateKey?: string | null;
    recipient?: string | null;
    status: DeliveryStatus;
    providerName?: string | null;
    providerMessageId?: string | null;
    attempts?: number;
    maxAttempts?: number;
    lastError?: string | null;
    nextRetryAt?: Date | null;
    sentAt?: Date | null;
    dedupeKey?: string | null;
  }) {
    return prisma.notificationDelivery.create({
      data: {
        notificationId: data.notificationId ?? null,
        userId: data.userId,
        channel: data.channel,
        templateKey: data.templateKey ?? null,
        recipient: data.recipient ?? null,
        status: data.status,
        providerName: data.providerName ?? null,
        providerMessageId: data.providerMessageId ?? null,
        attempts: data.attempts ?? 1,
        maxAttempts: data.maxAttempts ?? 3,
        lastError: data.lastError ?? null,
        nextRetryAt: data.nextRetryAt ?? null,
        sentAt: data.sentAt ?? null,
        dedupeKey: data.dedupeKey ?? null,
      },
    });
  }

  async listDueDeliveriesForRetry(now: Date) {
    return prisma.notificationDelivery.findMany({
      where: {
        status: DeliveryStatus.FAILED,
        nextRetryAt: { lte: now },
      },
      include: {
        notification: true,
        user: {
          include: { profile: { select: { fullName: true } } },
        },
      },
      take: 25,
    });
  }

  async updateDelivery(
    id: string,
    data: {
      status: DeliveryStatus;
      attempts: number;
      providerName?: string | null;
      providerMessageId?: string | null;
      lastError?: string | null;
      nextRetryAt?: Date | null;
      sentAt?: Date | null;
    },
  ) {
    return prisma.notificationDelivery.update({ where: { id }, data });
  }

  // --------------------------------------------------------------------------
  // REMINDERS
  // --------------------------------------------------------------------------

  async listReminders(userId: string) {
    return prisma.reminder.findMany({
      where: { userId },
      orderBy: [{ isEnabled: 'desc' }, { nextTriggerAt: 'asc' }],
    });
  }

  async createReminder(data: {
    userId: string;
    sourceStudyReminderId?: string | null;
    reminderType: ReminderSourceType;
    title: string;
    message: string;
    scheduledTime: string;
    nextTriggerAt: Date;
    timezone: string;
    frequency: ReminderFrequency;
    isEnabled: boolean;
    respectQuietHours: boolean;
  }) {
    return prisma.reminder.create({ data });
  }

  async findReminderById(id: string, userId: string) {
    return prisma.reminder.findFirst({ where: { id, userId } });
  }

  async updateReminder(
    id: string,
    userId: string,
    data: Prisma.ReminderUpdateInput,
  ) {
    const existing = await prisma.reminder.findFirst({ where: { id, userId } });
    if (!existing) return null;
    return prisma.reminder.update({ where: { id: existing.id }, data });
  }

  async deleteReminder(id: string, userId: string) {
    const existing = await prisma.reminder.findFirst({ where: { id, userId } });
    if (!existing) return false;
    await prisma.reminder.delete({ where: { id: existing.id } });
    return true;
  }

  async listDueReminders(now: Date, userId?: string) {
    return prisma.reminder.findMany({
      where: {
        ...(userId ? { userId } : {}),
        isEnabled: true,
        nextTriggerAt: { lte: now },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            status: true,
            profile: { select: { fullName: true, timezone: true } },
          },
        },
      },
      take: 100,
    });
  }

  async listUnsentStudyReminders(now: Date, userId?: string) {
    return prisma.studyReminder.findMany({
      where: {
        ...(userId ? { userId } : {}),
        isSent: false,
        scheduledFor: { lte: now },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: { select: { fullName: true, timezone: true } },
          },
        },
      },
      take: 50,
    });
  }

  async markStudyReminderSent(id: string) {
    return prisma.studyReminder.update({
      where: { id },
      data: { isSent: true },
    });
  }

  // --------------------------------------------------------------------------
  // MOTIVATION, ACHIEVEMENTS & STREAKS
  // --------------------------------------------------------------------------

  async ensureAchievementCatalog() {
    for (const def of ACHIEVEMENT_SEED_DEFS) {
      await prisma.achievement.upsert({
        where: { code: def.code },
        update: {
          title: def.title,
          description: def.description,
          category: def.category,
          points: def.points,
          conditionType: def.conditionType,
          threshold: def.threshold,
          sortOrder: def.sortOrder,
        },
        create: { ...def },
      });
    }
    return prisma.achievement.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async getOrCreateStreak(userId: string, timezone = 'Asia/Kolkata') {
    const existing = await prisma.studentStreak.findUnique({ where: { userId } });
    if (existing) return existing;
    return prisma.studentStreak.create({
      data: { userId, timezone, currentStreak: 0, longestStreak: 0, totalActiveDays: 0 },
    });
  }

  async updateStreak(
    userId: string,
    data: {
      currentStreak: number;
      longestStreak: number;
      timezone: string;
      lastActivityDateKey: string;
      totalActiveDays: number;
    },
  ) {
    return prisma.studentStreak.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    });
  }

  async getOrCreatePoints(userId: string) {
    const existing = await prisma.studentPoints.findUnique({ where: { userId } });
    if (existing) return existing;
    return prisma.studentPoints.create({
      data: { userId, totalPoints: 0, weeklyPoints: 0, monthlyPoints: 0, level: 1 },
    });
  }

  async addPoints(userId: string, pointsToAdd: number) {
    const current = await this.getOrCreatePoints(userId);
    const totalPoints = current.totalPoints + pointsToAdd;
    const level = Math.max(1, Math.floor(totalPoints / 150) + 1);
    return prisma.studentPoints.update({
      where: { userId },
      data: {
        totalPoints,
        weeklyPoints: current.weeklyPoints + pointsToAdd,
        monthlyPoints: current.monthlyPoints + pointsToAdd,
        level,
        lastAwardedAt: new Date(),
      },
    });
  }

  async listUserAchievements(userId: string) {
    return prisma.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
      orderBy: { earnedAt: 'desc' },
    });
  }

  async awardAchievement(data: {
    userId: string;
    achievementId: string;
    evidenceJson: Prisma.InputJsonValue;
  }) {
    return prisma.userAchievement.create({
      data,
      include: { achievement: true },
    });
  }

  async collectStudentProgressSignals(userId: string) {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [
      studySessionsCount,
      weeklySessions,
      completedChaptersCount,
      submittedTests,
      revisionAttemptsCount,
      weeklyRevisionsCount,
      weeklyCompletedTasksCount,
      testResponseCount,
      dppAnsweredCount,
      topicMasteries,
      completedPlansCount,
      goals,
      streak,
    ] = await Promise.all([
      prisma.studySession.count({ where: { userId } }),
      prisma.studySession.findMany({
        where: { userId, startedAt: { gte: sevenDaysAgo } },
        select: { durationMinutes: true },
      }),
      prisma.syllabusProgress.count({ where: { userId, status: 'COMPLETED' } }),
      prisma.testAttempt.findMany({
        where: {
          userId,
          status: { in: ['SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED'] },
        },
        orderBy: { startedAt: 'asc' },
        select: { accuracyPercent: true, submittedAt: true },
      }),
      prisma.revisionAttempt.count({ where: { userId } }),
      prisma.revisionAttempt.count({
        where: { userId, attemptedAt: { gte: sevenDaysAgo } },
      }),
      prisma.studyPlanTask.count({
        where: { userId, status: 'COMPLETED', updatedAt: { gte: sevenDaysAgo } },
      }),
      prisma.testResponse.count({ where: { userId } }),
      prisma.dailyPracticeQuestion.count({
        where: {
          dppSet: { userId },
          userAnswer: { not: null },
        },
      }),
      prisma.topicMastery.findMany({
        where: { userId },
        select: { masteryScore: true, attemptsCount: true, isWeakTopic: true, topicName: true },
      }),
      prisma.studyPlan.count({ where: { userId, status: 'COMPLETED' } }),
      prisma.learningGoal.findMany({
        where: { userId },
        select: {
          targetTitle: true,
          completedChaptersJson: true,
          pendingChaptersJson: true,
          skillTagsJson: true,
          isActive: true,
        },
      }),
      prisma.studentStreak.findUnique({ where: { userId } }),
    ]);

    return {
      studySessionsCount,
      weeklyStudyMinutes: weeklySessions.reduce((s, r) => s + r.durationMinutes, 0),
      weeklySessionsCount: weeklySessions.length,
      completedChaptersCount,
      submittedTests,
      revisionAttemptsCount,
      weeklyRevisionsCount,
      weeklyCompletedTasksCount,
      questionsAttemptedCount: testResponseCount + dppAnsweredCount,
      topicMasteries,
      completedPlansCount,
      goals,
      streak,
    };
  }

  // --------------------------------------------------------------------------
  // SUPPORT TICKETS
  // --------------------------------------------------------------------------

  async createSupportTicket(data: {
    ticketNumber: string;
    userId: string;
    category: SupportCategory;
    subject: string;
    description: string;
    attachmentUrl?: string | null;
    relatedQuestionId?: string | null;
  }) {
    return prisma.supportTicket.create({
      data: {
        ticketNumber: data.ticketNumber,
        userId: data.userId,
        category: data.category,
        subject: data.subject,
        description: data.description,
        attachmentUrl: data.attachmentUrl ?? null,
        relatedQuestionId: data.relatedQuestionId ?? null,
      },
      include: {
        student: { select: { email: true, profile: { select: { fullName: true } } } },
        responses: {
          include: { author: { select: { profile: { select: { fullName: true } } } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async listStudentSupportTickets(userId: string) {
    return prisma.supportTicket.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        student: { select: { email: true, profile: { select: { fullName: true } } } },
        responses: {
          where: { isInternalNote: false },
          include: { author: { select: { profile: { select: { fullName: true } } } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async findSupportTicketById(id: string, includeInternalNotes: boolean) {
    return prisma.supportTicket.findUnique({
      where: { id },
      include: {
        student: { select: { email: true, profile: { select: { fullName: true } } } },
        responses: {
          ...(includeInternalNotes ? {} : { where: { isInternalNote: false } }),
          include: { author: { select: { profile: { select: { fullName: true } } } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async addSupportResponse(data: {
    ticketId: string;
    authorId: string;
    authorRole: RoleCode;
    message: string;
    isInternalNote: boolean;
  }) {
    return prisma.supportResponse.create({
      data,
      include: {
        author: { select: { profile: { select: { fullName: true } } } },
      },
    });
  }

  async updateSupportTicketStatus(
    id: string,
    status: SupportTicketStatus,
    assignedAdminId?: string | null,
  ) {
    return prisma.supportTicket.update({
      where: { id },
      data: {
        status,
        ...(assignedAdminId !== undefined ? { assignedAdminId } : {}),
        resolvedAt: status === 'RESOLVED' || status === 'CLOSED' ? new Date() : null,
      },
    });
  }

  // --------------------------------------------------------------------------
  // ADMIN, ANNOUNCEMENTS & MODERATION
  // --------------------------------------------------------------------------

  async recordAdminActivity(data: {
    adminId: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    summary: string;
    detailsJson?: Prisma.InputJsonValue;
    ipAddress?: string | null;
  }) {
    return prisma.adminActivityLog.create({
      data: {
        adminId: data.adminId,
        action: data.action,
        targetType: data.targetType,
        targetId: data.targetId ?? null,
        summary: data.summary,
        detailsJson: data.detailsJson,
        ipAddress: data.ipAddress ?? null,
      },
    });
  }

  async listAdminActivities(limit = 50) {
    return prisma.adminActivityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        admin: { select: { email: true } },
      },
    });
  }

  async getAdminOverviewStats() {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalResources,
      failedProcessingJobs,
      totalQuestions,
      pendingQuestionReviews,
      aiRequestsCount,
      aiFailedCount,
      openSupportTickets,
      fileStorageAgg,
      unreadAuditFailures,
      recentAuditErrors,
      recentFailedDeliveries,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.user.count({ where: { deletedAt: null, status: 'SUSPENDED' } }),
      prisma.learningResource.count({ where: { deletedAt: null } }),
      prisma.resourceProcessingJob.count({ where: { status: 'FAILED' } }),
      prisma.question.count(),
      prisma.question.count({
        where: {
          OR: [
            { verificationStatus: QuestionVerificationStatus.UNVERIFIED_IMPORTED },
            { reviewStatus: ReviewStatus.DRAFT },
          ],
        },
      }),
      prisma.aIUsageLog.count(),
      prisma.aIUsageLog.count({ where: { status: 'ERROR' } }),
      prisma.supportTicket.count({
        where: { status: { in: ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_STUDENT'] } },
      }),
      prisma.resourceFile.aggregate({ _sum: { sizeBytes: true } }),
      prisma.auditEvent.count({ where: { status: 'FAILURE' } }),
      prisma.auditEvent.findMany({
        where: { status: 'FAILURE' },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, action: true, resourceType: true, status: true, createdAt: true },
      }),
      prisma.notificationDelivery.findMany({
        where: { status: { in: ['FAILED', 'NOT_CONFIGURED'] } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    return {
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalResources,
      failedProcessingJobs,
      totalQuestions,
      pendingQuestionReviews,
      aiRequestsCount,
      aiFailedCount,
      openSupportTickets,
      storageUsedBytes: Number(fileStorageAgg._sum?.sizeBytes ?? 0),
      unreadAuditFailures,
      recentAuditErrors,
      recentFailedDeliveries,
    };
  }

  async listAdminStudents(params: {
    search?: string;
    status?: 'PENDING' | 'ACTIVE' | 'SUSPENDED';
    role?: RoleCode;
    limit?: number;
  }) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
      ...(params.role ? { role: { code: params.role } } : {}),
      ...(params.search
        ? {
            OR: [
              { email: { contains: params.search } },
              { mobileNumber: { contains: params.search } },
              { profile: { fullName: { contains: params.search } } },
            ],
          }
        : {}),
    };

    return prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: params.limit ?? 50,
      include: {
        role: { select: { code: true } },
        profile: { select: { fullName: true, learnerCategory: true } },
        _count: {
          select: {
            learningResources: true,
            testAttempts: true,
            studySessions: true,
          },
        },
      },
    });
  }

  async updateUserAccountStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED') {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return null;
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { status },
      include: {
        role: { select: { code: true } },
        profile: { select: { fullName: true, learnerCategory: true } },
      },
    });
    if (status === 'SUSPENDED') {
      await prisma.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return updated;
  }

  async listQuestionsForAdminReview(limit = 50) {
    return prisma.question.findMany({
      orderBy: [{ reviewStatus: 'asc' }, { updatedAt: 'desc' }],
      take: limit,
      include: {
        subject: { select: { id: true, name: true } },
        topic: { select: { id: true, title: true } },
        options: { orderBy: { sortOrder: 'asc' } },
        source: true,
        verification: true,
      },
    });
  }

  async updateQuestionVerification(params: {
    questionId: string;
    reviewerId: string;
    verificationStatus: QuestionVerificationStatus;
    reviewStatus: ReviewStatus;
    sourceName?: string;
    examinationName?: string;
    pyqYear?: number | null;
    verificationNotes: string;
    correctedOptionKey?: string;
    correctedExplanationMarkdown?: string;
  }) {
    const existing = await prisma.question.findUnique({
      where: { id: params.questionId },
      include: { options: true },
    });
    if (!existing) return null;

    if (params.correctedOptionKey) {
      await prisma.questionOption.updateMany({
        where: { questionId: existing.id },
        data: { isCorrect: false },
      });
      await prisma.questionOption.updateMany({
        where: { questionId: existing.id, optionKey: params.correctedOptionKey },
        data: { isCorrect: true },
      });
    }

    const updated = await prisma.question.update({
      where: { id: existing.id },
      data: {
        verificationStatus: params.verificationStatus,
        reviewStatus: params.reviewStatus,
        isPyq: params.verificationStatus === QuestionVerificationStatus.VERIFIED_PYQ,
        ...(params.pyqYear !== undefined ? { pyqYear: params.pyqYear } : {}),
        ...(params.correctedExplanationMarkdown
          ? { explanationMarkdown: params.correctedExplanationMarkdown }
          : {}),
      },
    });

    if (params.sourceName && params.examinationName) {
      await prisma.questionSource.upsert({
        where: { questionId: existing.id },
        update: {
          sourceName: params.sourceName,
          examinationName: params.examinationName,
          year: params.pyqYear ?? undefined,
          attributionNote: params.verificationNotes,
        },
        create: {
          questionId: existing.id,
          sourceName: params.sourceName,
          examinationName: params.examinationName,
          year: params.pyqYear ?? null,
          attributionNote: params.verificationNotes,
        },
      });
    }

    await prisma.questionVerification.upsert({
      where: { questionId: existing.id },
      update: {
        status: params.verificationStatus,
        verifiedByUserId: params.reviewerId,
        verificationNotes: params.verificationNotes,
        verifiedAt: new Date(),
      },
      create: {
        questionId: existing.id,
        status: params.verificationStatus,
        verifiedByUserId: params.reviewerId,
        verificationNotes: params.verificationNotes,
        verifiedAt: new Date(),
      },
    });

    return updated;
  }

  async createAnnouncement(data: {
    createdById: string;
    title: string;
    body: string;
    targetAudience: AnnouncementAudience;
    targetCategory?: LearnerCategory | null;
    priority: AnnouncementPriority;
    deepLink?: string | null;
    isPublished: boolean;
    publishedAt?: Date | null;
  }) {
    return prisma.announcement.create({ data });
  }

  async listAnnouncements(publishedOnly = false) {
    return prisma.announcement.findMany({
      where: publishedOnly ? { isPublished: true } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
  }

  async listTargetUsersForBroadcast(params: {
    targetUserIds?: string[];
    targetRole?: RoleCode;
    targetCategory?: LearnerCategory | null;
  }) {
    return prisma.user.findMany({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        ...(params.targetUserIds?.length ? { id: { in: params.targetUserIds } } : {}),
        ...(params.targetRole ? { role: { code: params.targetRole } } : {}),
        ...(params.targetCategory
          ? { profile: { learnerCategory: params.targetCategory } }
          : {}),
      },
      select: {
        id: true,
        email: true,
        profile: { select: { fullName: true } },
      },
      take: 500,
    });
  }

  async listAdminSupportTickets(status?: SupportTicketStatus) {
    return prisma.supportTicket.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      take: 100,
      include: {
        student: { select: { email: true, profile: { select: { fullName: true } } } },
        responses: {
          include: { author: { select: { profile: { select: { fullName: true } } } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async listAdminContentOverview() {
    const [subjects, exams, resources, failedJobs, aiLogs] = await Promise.all([
      prisma.subject.findMany({
        orderBy: { name: 'asc' },
        take: 40,
        include: { exam: { select: { name: true, code: true } } },
      }),
      prisma.exam.findMany({ orderBy: { name: 'asc' }, take: 40 }),
      prisma.learningResource.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: {
          user: { select: { email: true } },
          files: { select: { originalFilename: true, sizeBytes: true, mimeType: true } },
        },
      }),
      prisma.resourceProcessingJob.findMany({
        where: { status: 'FAILED' },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { resource: { select: { title: true, userId: true } } },
      }),
      prisma.aIUsageLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          id: true,
          userId: true,
          feature: true,
          status: true,
          modelUsed: true,
          errorMessage: true,
          createdAt: true,
        },
      }),
    ]);
    return { subjects, exams, resources, failedJobs, aiLogs };
  }

  async createSubject(data: { code: string; name: string; examId?: string }) {
    return prisma.subject.create({
      data: {
        code: data.code.toUpperCase(),
        name: data.name,
        examId: data.examId ?? null,
      },
    });
  }

  async createExam(data: {
    code: string;
    name: string;
    category: LearnerCategory;
    conductingBody?: string;
    durationMinutes: number;
    totalMarks: number;
    positiveMarks: number;
    negativeMarks: number;
  }) {
    return prisma.exam.create({
      data: {
        code: data.code.toUpperCase(),
        name: data.name,
        category: data.category,
        conductingBody: data.conductingBody ?? null,
        durationMinutes: data.durationMinutes,
        totalMarks: data.totalMarks,
        positiveMarks: data.positiveMarks,
        negativeMarks: data.negativeMarks,
      },
    });
  }

  async listDeliveries(limit = 50) {
    return prisma.notificationDelivery.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async findLatestDailyQuote(userId: string, dateKey: string) {
    return prisma.dailyMotivationalQuote.findFirst({
      where: { userId, dateKey },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listRecentDailyQuotes(userId: string, take = 20) {
    return prisma.dailyMotivationalQuote.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  async listSavedDailyQuotes(userId: string) {
    return prisma.dailyMotivationalQuote.findMany({
      where: { userId, isSaved: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async createDailyQuote(data: {
    userId: string;
    dateKey: string;
    quoteEn: string;
    quoteHi: string;
    authorOrSource: string;
    isAiGenerated: boolean;
    providerUsed: string | null;
  }) {
    return prisma.dailyMotivationalQuote.create({ data });
  }

  async toggleSaveDailyQuote(userId: string, quoteId: string, isSaved?: boolean) {
    const existing = await prisma.dailyMotivationalQuote.findFirst({
      where: { id: quoteId, userId },
    });
    if (!existing) return null;
    return prisma.dailyMotivationalQuote.update({
      where: { id: existing.id },
      data: { isSaved: isSaved ?? !existing.isSaved },
    });
  }
}

export const engagementRepository = new EngagementRepository();
