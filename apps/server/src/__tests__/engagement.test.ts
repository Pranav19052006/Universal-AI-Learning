import {
  AccountStatus,
  DeliveryChannel,
  DeliveryStatus,
  DevicePlatform,
  NotificationCategory,
  QuestionVerificationStatus,
  ReminderFrequency,
  ReminderSourceType,
  ReviewStatus,
  RoleCode,
  SupportCategory,
  SupportTicketStatus,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/database';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import {
  ACHIEVEMENT_SEED_DEFS,
  engagementRepository,
} from '../repositories/engagement.repository';
import { signAccessToken } from '../utils/crypto';

function makeUser(
  id: string,
  email: string,
  roleCode: RoleCode = RoleCode.STUDENT,
): UserWithRelations {
  const now = new Date();
  return {
    id,
    email,
    countryCode: '+91',
    mobileNumber: `+91999997${id.slice(-4)}`,
    passwordHash: 'hashed',
    roleId: roleCode === RoleCode.ADMIN ? 'role_admin' : 'role_student',
    status: AccountStatus.ACTIVE,
    acceptedTermsAt: now,
    emailVerifiedAt: now,
    mobileVerifiedAt: now,
    lastLoginAt: now,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    role: {
      id: roleCode === RoleCode.ADMIN ? 'role_admin' : 'role_student',
      code: roleCode,
      name: roleCode,
      description: null,
      permissionsJson: null,
      createdAt: now,
      updatedAt: now,
    },
    profile: {
      id: `prof_${id}`,
      userId: id,
      fullName: roleCode === RoleCode.ADMIN ? 'Platform Admin' : 'Student User',
      avatarUrl: null,
      preferredLanguage: 'English',
      educationLevel: null,
      institution: null,
      learningInterestsJson: null,
      learnerCategory: null,
      targetExamId: null,
      targetExamName: null,
      studyGoals: null,
      dailyStudyMinutes: 60,
      learningPreferencesJson: null,
      timezone: 'Asia/Kolkata',
      preferredLocale: 'en-IN',
      bio: null,
      onboardingCompleted: true,
      createdAt: now,
      updatedAt: now,
    },
    settings: null,
  };
}

describe('Part 11 — Notifications, Push, Reminders, Motivation, Support & Admin APIs', () => {
  const app = createApp();
  const studentA = makeUser('stu_p11_0001', 'studenta11@example.com', RoleCode.STUDENT);
  const studentB = makeUser('stu_p11_0002', 'studentb11@example.com', RoleCode.STUDENT);
  const adminUser = makeUser('adm_p11_0001', 'admin11@example.com', RoleCode.ADMIN);

  const tokenA = signAccessToken(studentA.id, 'STUDENT' as never).token;
  const tokenB = signAccessToken(studentB.id, 'STUDENT' as never).token;
  const tokenAdmin = signAccessToken(adminUser.id, 'ADMIN' as never).token;

  let notificationsStore: any[] = [];
  let prefsStore = new Map<string, any>();
  let devicesStore: any[] = [];
  let deliveriesStore: any[] = [];
  let remindersStore: any[] = [];
  let studyRemindersStore: any[] = [];
  let streaksStore = new Map<string, any>();
  let pointsStore = new Map<string, any>();
  let awardsStore: any[] = [];
  let signalsStore = new Map<string, any>();
  let ticketsStore: any[] = [];
  let adminLogsStore: any[] = [];
  let questionsStore: any[] = [];
  let announcementsStore: any[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
    notificationsStore = [];
    prefsStore = new Map();
    devicesStore = [];
    deliveriesStore = [];
    remindersStore = [];
    studyRemindersStore = [];
    streaksStore = new Map();
    pointsStore = new Map();
    awardsStore = [];
    ticketsStore = [];
    adminLogsStore = [];
    announcementsStore = [];
    signalsStore = new Map([
      [
        studentA.id,
        {
          studySessionsCount: 0,
          weeklyStudyMinutes: 0,
          weeklySessionsCount: 0,
          completedChaptersCount: 0,
          submittedTests: [],
          revisionAttemptsCount: 0,
          weeklyRevisionsCount: 0,
          weeklyCompletedTasksCount: 0,
          questionsAttemptedCount: 0,
          topicMasteries: [],
          completedPlansCount: 0,
          goals: [],
          streak: null,
        },
      ],
    ]);
    questionsStore = [
      {
        id: 'q_review_1',
        stemMarkdown: 'Sample kinematics question pending PYQ verification.',
        questionType: 'MCQ_SINGLE',
        difficulty: 'MEDIUM',
        isPyq: false,
        pyqYear: null,
        isAiGenerated: true,
        verificationStatus: QuestionVerificationStatus.AI_GENERATED,
        reviewStatus: ReviewStatus.DRAFT,
        subject: { id: 'sub_1', name: 'Physics' },
        topic: { id: 'top_1', title: 'Kinematics' },
        options: [
          { optionKey: 'A', optionText: '9.8 m/s^2', isCorrect: true },
          { optionKey: 'B', optionText: '4.9 m/s^2', isCorrect: false },
        ],
        source: null,
        verification: null,
      },
    ];

    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id) => {
      if (id === studentA.id) return studentA;
      if (id === studentB.id) return studentB;
      if (id === adminUser.id) return adminUser;
      return null;
    });

    vi.spyOn(engagementRepository, 'listNotifications').mockImplementation(
      async ({ userId, category, unreadOnly, limit }) => {
        const filtered = notificationsStore.filter(
          (n) =>
            n.userId === userId &&
            (!category || n.category === category) &&
            (!unreadOnly || !n.isRead),
        );
        const unreadCount = notificationsStore.filter(
          (n) => n.userId === userId && !n.isRead,
        ).length;
        return { items: filtered.slice(0, limit ?? 50), unreadCount };
      },
    );

    vi.spyOn(engagementRepository, 'findNotificationById').mockImplementation(
      async (id, userId) =>
        notificationsStore.find((n) => n.id === id && n.userId === userId) ?? null,
    );

    vi.spyOn(engagementRepository, 'createNotification').mockImplementation(
      async (data) => {
        const created = {
          id: `notif_${notificationsStore.length + 1}`,
          userId: data.userId,
          category: data.category,
          title: data.title,
          body: data.body,
          deepLink: data.deepLink ?? null,
          metadataJson: data.metadataJson ?? null,
          reminderId: data.reminderId ?? null,
          announcementId: data.announcementId ?? null,
          isRead: false,
          readAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        notificationsStore.unshift(created);
        return created;
      },
    );

    vi.spyOn(engagementRepository, 'markNotificationRead').mockImplementation(
      async (id, userId) => {
        const item = notificationsStore.find((n) => n.id === id && n.userId === userId);
        if (!item) return null;
        item.isRead = true;
        item.readAt = new Date();
        return item;
      },
    );

    vi.spyOn(engagementRepository, 'markAllNotificationsRead').mockImplementation(
      async (userId) => {
        let count = 0;
        for (const n of notificationsStore) {
          if (n.userId === userId && !n.isRead) {
            n.isRead = true;
            n.readAt = new Date();
            count += 1;
          }
        }
        return { count };
      },
    );

    vi.spyOn(engagementRepository, 'deleteNotification').mockImplementation(
      async (id, userId) => {
        const idx = notificationsStore.findIndex((n) => n.id === id && n.userId === userId);
        if (idx === -1) return false;
        notificationsStore.splice(idx, 1);
        return true;
      },
    );

    vi.spyOn(engagementRepository, 'getOrCreatePreference').mockImplementation(
      async (userId) => {
        if (!prefsStore.has(userId)) {
          prefsStore.set(userId, {
            id: `pref_${userId}`,
            userId,
            preferredReminderTime: '08:00',
            timezone: 'Asia/Kolkata',
            quietHoursStart: null,
            quietHoursEnd: null,
            emailEnabled: true,
            pushEnabled: true,
            inAppEnabled: true,
            weeklyReportEnabled: true,
            reminderFrequency: ReminderFrequency.DAILY,
            enabledCategoriesJson: [
              'REMINDER',
              'STUDY_REMINDER',
              'MILESTONE',
              'ANNOUNCEMENT',
              'SECURITY_ALERT',
              'SYSTEM',
            ],
            updatedAt: new Date(),
          });
        }
        return prefsStore.get(userId);
      },
    );

    vi.spyOn(engagementRepository, 'updatePreference').mockImplementation(
      async (userId, data) => {
        const cur = await engagementRepository.getOrCreatePreference(userId);
        const clean: Record<string, any> = {};
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) clean[k] = v;
        }
        Object.assign(cur, clean, { updatedAt: new Date() });
        prefsStore.set(userId, cur);
        return cur;
      },
    );

    vi.spyOn(engagementRepository, 'upsertDevice').mockImplementation(async (data) => {
      const existing = devicesStore.find(
        (d) => d.userId === data.userId && d.deviceToken === data.deviceToken,
      );
      if (existing) {
        existing.isActive = true;
        existing.lastSeenAt = new Date();
        return existing;
      }
      const created = {
        id: `dev_${devicesStore.length + 1}`,
        ...data,
        deviceName: data.deviceName ?? null,
        appVersion: data.appVersion ?? null,
        isActive: true,
        invalidatedAt: null,
        lastSeenAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      devicesStore.push(created);
      return created;
    });

    vi.spyOn(engagementRepository, 'listDevices').mockImplementation(async (userId) =>
      devicesStore.filter((d) => d.userId === userId),
    );

    vi.spyOn(engagementRepository, 'listActiveDevices').mockImplementation(async (userId) =>
      devicesStore.filter((d) => d.userId === userId && d.isActive),
    );

    vi.spyOn(engagementRepository, 'invalidateDevice').mockImplementation(
      async (userId, idOrToken) => {
        const d = devicesStore.find(
          (item) =>
            item.userId === userId &&
            (item.id === idOrToken || item.deviceToken === idOrToken),
        );
        if (!d) return false;
        d.isActive = false;
        return true;
      },
    );

    vi.spyOn(engagementRepository, 'findDeliveryByDedupeKey').mockImplementation(
      async (dedupeKey) =>
        deliveriesStore.find((d) => d.dedupeKey === dedupeKey) ?? null,
    );

    vi.spyOn(engagementRepository, 'recordDelivery').mockImplementation(async (data) => {
      const created = {
        id: `del_${deliveriesStore.length + 1}`,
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
        createdAt: new Date(),
      };
      deliveriesStore.push(created);
      return created;
    });

    vi.spyOn(engagementRepository, 'listDueDeliveriesForRetry').mockResolvedValue([]);

    vi.spyOn(engagementRepository, 'listReminders').mockImplementation(async (userId) =>
      remindersStore.filter((r) => r.userId === userId),
    );

    vi.spyOn(engagementRepository, 'createReminder').mockImplementation(async (data) => {
      const created = {
        id: `rem_${remindersStore.length + 1}`,
        ...data,
        lastTriggeredAt: null,
        dedupeWindowKey: null,
        lastDeliveryStatus: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      remindersStore.push(created);
      return created;
    });

    vi.spyOn(engagementRepository, 'updateReminder').mockImplementation(
      async (id, userId, data) => {
        const r = remindersStore.find((item) => item.id === id && item.userId === userId);
        if (!r) return null;
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) r[k] = v;
        }
        return r;
      },
    );

    vi.spyOn(engagementRepository, 'deleteReminder').mockImplementation(
      async (id, userId) => {
        const idx = remindersStore.findIndex((r) => r.id === id && r.userId === userId);
        if (idx === -1) return false;
        remindersStore.splice(idx, 1);
        return true;
      },
    );

    vi.spyOn(engagementRepository, 'listDueReminders').mockImplementation(
      async (now, userId) =>
        remindersStore
          .filter(
            (r) =>
              (!userId || r.userId === userId) &&
              r.isEnabled &&
              new Date(r.nextTriggerAt).getTime() <= now.getTime(),
          )
          .map((r) => ({
            ...r,
            user: {
              id: studentA.id,
              email: studentA.email,
              status: studentA.status,
              profile: { fullName: 'Student User', timezone: r.timezone },
            },
          })),
    );

    vi.spyOn(engagementRepository, 'listUnsentStudyReminders').mockImplementation(
      async () => studyRemindersStore,
    );

    vi.spyOn(engagementRepository, 'ensureAchievementCatalog').mockImplementation(
      async () =>
        ACHIEVEMENT_SEED_DEFS.map((d, i) => ({
          id: `ach_${i + 1}`,
          ...d,
          createdAt: new Date(),
        })) as any,
    );

    vi.spyOn(engagementRepository, 'getOrCreateStreak').mockImplementation(
      async (userId, tz = 'Asia/Kolkata') => {
        if (!streaksStore.has(userId)) {
          streaksStore.set(userId, {
            id: `str_${userId}`,
            userId,
            currentStreak: 0,
            longestStreak: 0,
            timezone: tz,
            lastActivityDateKey: null,
            totalActiveDays: 0,
          });
        }
        return streaksStore.get(userId);
      },
    );

    vi.spyOn(engagementRepository, 'updateStreak').mockImplementation(
      async (userId, data) => {
        const updated = { id: `str_${userId}`, userId, ...data };
        streaksStore.set(userId, updated);
        return updated;
      },
    );

    vi.spyOn(engagementRepository, 'getOrCreatePoints').mockImplementation(
      async (userId) => {
        if (!pointsStore.has(userId)) {
          pointsStore.set(userId, {
            id: `pts_${userId}`,
            userId,
            totalPoints: 0,
            weeklyPoints: 0,
            monthlyPoints: 0,
            level: 1,
          });
        }
        return pointsStore.get(userId);
      },
    );

    vi.spyOn(engagementRepository, 'addPoints').mockImplementation(
      async (userId, add) => {
        const cur = await engagementRepository.getOrCreatePoints(userId);
        cur.totalPoints += add;
        cur.weeklyPoints += add;
        cur.monthlyPoints += add;
        cur.level = Math.max(1, Math.floor(cur.totalPoints / 150) + 1);
        return cur;
      },
    );

    vi.spyOn(engagementRepository, 'listUserAchievements').mockImplementation(
      async (userId) => awardsStore.filter((a) => a.userId === userId),
    );

    vi.spyOn(engagementRepository, 'awardAchievement').mockImplementation(
      async (data) => {
        const created = {
          id: `ua_${awardsStore.length + 1}`,
          ...data,
          earnedAt: new Date(),
          achievement: ACHIEVEMENT_SEED_DEFS.find((_, i) => `ach_${i + 1}` === data.achievementId),
        };
        awardsStore.push(created);
        return created as any;
      },
    );

    vi.spyOn(engagementRepository, 'collectStudentProgressSignals').mockImplementation(
      async (userId) => signalsStore.get(userId) ?? signalsStore.get(studentA.id),
    );

    vi.spyOn(engagementRepository, 'createSupportTicket').mockImplementation(
      async (data) => {
        const created = {
          id: `tkt_${ticketsStore.length + 1}`,
          ...data,
          attachmentUrl: data.attachmentUrl ?? null,
          relatedQuestionId: data.relatedQuestionId ?? null,
          status: SupportTicketStatus.OPEN,
          assignedAdminId: null,
          resolvedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          student: { email: studentA.email, profile: { fullName: 'Student User' } },
          responses: [],
        };
        ticketsStore.push(created);
        return created;
      },
    );

    vi.spyOn(engagementRepository, 'listStudentTickets' in engagementRepository ? 'listStudentSupportTickets' : 'listStudentSupportTickets').mockImplementation(
      async (userId) => ticketsStore.filter((t) => t.userId === userId),
    );

    vi.spyOn(engagementRepository, 'findSupportTicketById').mockImplementation(
      async (id, includeInternalNotes) => {
        const t = ticketsStore.find((item) => item.id === id);
        if (!t) return null;
        return {
          ...t,
          responses: includeInternalNotes
            ? t.responses
            : t.responses.filter((r: any) => !r.isInternalNote),
        };
      },
    );

    vi.spyOn(engagementRepository, 'listAdminSupportTickets').mockImplementation(
      async () => ticketsStore,
    );

    vi.spyOn(engagementRepository, 'addSupportResponse').mockImplementation(
      async (data) => {
        const ticket = ticketsStore.find((t) => t.id === data.ticketId);
        const resp = {
          id: `resp_${Date.now()}_${Math.random()}`,
          ...data,
          createdAt: new Date(),
          author: {
            profile: {
              fullName: data.authorRole === RoleCode.ADMIN ? 'Platform Admin' : 'Student User',
            },
          },
        };
        ticket.responses.push(resp);
        return resp;
      },
    );

    vi.spyOn(engagementRepository, 'updateSupportTicketStatus').mockImplementation(
      async (id, status, assignedAdminId) => {
        const t = ticketsStore.find((item) => item.id === id);
        t.status = status;
        if (assignedAdminId !== undefined) t.assignedAdminId = assignedAdminId;
        return t;
      },
    );

    vi.spyOn(engagementRepository, 'recordAdminActivity').mockImplementation(
      async (data) => {
        const created = {
          id: `alog_${adminLogsStore.length + 1}`,
          ...data,
          admin: { email: adminUser.email },
          detailsJson: data.detailsJson ?? null,
          createdAt: new Date(),
        };
        adminLogsStore.unshift(created);
        return created as any;
      },
    );

    vi.spyOn(engagementRepository, 'listAdminActivities').mockImplementation(
      async () => adminLogsStore,
    );

    vi.spyOn(engagementRepository, 'listQuestionsForAdminReview').mockImplementation(
      async () => questionsStore,
    );

    vi.spyOn(engagementRepository, 'updateQuestionVerification').mockImplementation(
      async (params) => {
        const q = questionsStore.find((item) => item.id === params.questionId);
        if (!q) return null;
        q.verificationStatus = params.verificationStatus;
        q.reviewStatus = params.reviewStatus;
        q.isPyq = params.verificationStatus === QuestionVerificationStatus.VERIFIED_PYQ;
        if (params.pyqYear !== undefined) q.pyqYear = params.pyqYear;
        return q;
      },
    );

    vi.spyOn(engagementRepository, 'updateUserAccountStatus').mockImplementation(
      async (userId, status) => {
        if (userId === studentB.id) {
          return {
            ...studentB,
            status,
            role: { code: RoleCode.STUDENT },
            profile: { fullName: 'Student B', learnerCategory: null },
          } as any;
        }
        return null;
      },
    );

    vi.spyOn(engagementRepository, 'createAnnouncement').mockImplementation(
      async (data) => {
        const created = {
          id: `ann_${announcementsStore.length + 1}`,
          ...data,
          targetCategory: data.targetCategory ?? null,
          deepLink: data.deepLink ?? '/notifications',
          publishedAt: data.isPublished ? new Date() : null,
          expiresAt: null,
          createdAt: new Date(),
        };
        announcementsStore.unshift(created);
        return created;
      },
    );

    vi.spyOn(engagementRepository, 'listAnnouncements').mockImplementation(
      async () => announcementsStore,
    );

    vi.spyOn(engagementRepository, 'listTargetUsersForBroadcast').mockResolvedValue([
      { id: studentA.id, email: studentA.email, profile: { fullName: 'Student User' } },
    ]);

    vi.spyOn(engagementRepository, 'getAdminOverviewStats').mockResolvedValue({
      totalUsers: 3,
      activeUsers: 3,
      suspendedUsers: 0,
      totalResources: 12,
      failedProcessingJobs: 0,
      totalQuestions: 25,
      pendingQuestionReviews: 1,
      aiRequestsCount: 40,
      aiFailedCount: 1,
      openSupportTickets: ticketsStore.length,
      storageUsedBytes: 1048576,
      unreadAuditFailures: 0,
      recentAuditErrors: [],
      recentFailedDeliveries: [],
    });

    vi.spyOn(engagementRepository, 'listAdminStudents').mockResolvedValue([
      {
        ...studentA,
        _count: { learningResources: 2, testAttempts: 1, studySessions: 3 },
      } as any,
    ]);

    vi.spyOn(prisma.auditEvent, 'count').mockResolvedValue(0);
  });

  it('manages preferences, quiet hours deferral, duplicate-safe reminders, read states & isolation', async () => {
    // 1. Update notification preferences with quiet hours spanning 22:00 - 06:00 IST
    const prefRes = await request(app)
      .put('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        timezone: 'Asia/Kolkata',
        quietHoursStart: '22:00',
        quietHoursEnd: '06:00',
        pushEnabled: true,
        emailEnabled: true,
      });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.quietHoursStart).toBe('22:00');

    // 2. Register an Android push device
    const devRes = await request(app)
      .post('/api/v1/notifications/devices')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        platform: DevicePlatform.ANDROID,
        deviceToken: 'fcm-android-sample-token-123456',
        deviceName: 'Pixel Test Device',
      });
    expect(devRes.status).toBe(201);

    // 3. Create due study reminder
    const remRes = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        reminderType: ReminderSourceType.DAILY_SCHEDULE,
        title: 'Evening Physics Block',
        message: 'Complete 20 Electrostatics numericals.',
        scheduledTime: '20:00',
        nextTriggerAt: '2026-11-28T10:00:00.000Z',
        timezone: 'Asia/Kolkata',
        frequency: ReminderFrequency.DAILY,
        respectQuietHours: true,
      });
    expect(remRes.status).toBe(201);

    // 4. Trigger during quiet hours (23:30 IST = 18:00 UTC) -> deferred safely, 0 notification spam
    const quietRun = await request(app)
      .post('/api/v1/reminders/process')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ referenceIso: '2026-11-28T18:00:00.000Z' });
    expect(quietRun.status).toBe(200);
    expect(quietRun.body.data.skippedQuietHours).toBe(1);
    expect(quietRun.body.data.createdNotifications).toBe(0);

    // 5. Reset nextTriggerAt to now and trigger outside quiet hours (10:00 IST = 04:30 UTC)
    remindersStore[0].nextTriggerAt = new Date('2026-11-28T04:00:00.000Z');
    const activeRun = await request(app)
      .post('/api/v1/reminders/process')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ referenceIso: '2026-11-28T04:30:00.000Z', sendPush: true });
    expect(activeRun.status).toBe(200);
    expect(activeRun.body.data.createdNotifications).toBe(1);

    // 6. Re-triggering on same local calendar day prevents duplicate notifications
    remindersStore[0].nextTriggerAt = new Date('2026-11-28T04:00:00.000Z');
    const dupRun = await request(app)
      .post('/api/v1/reminders/process')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ referenceIso: '2026-11-28T04:35:00.000Z' });
    expect(dupRun.status).toBe(200);
    expect(dupRun.body.data.createdNotifications).toBe(0);
    expect(dupRun.body.data.skippedDuplicates).toBe(1);

    // 7. Student A sees unread notification & marks as read; Student B cannot read it
    const listA = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data.unreadCount).toBe(1);
    const notifId = listA.body.data.items[0].id;

    const readB = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(readB.status).toBe(404);

    const readA = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(readA.status).toBe(200);
    expect(readA.body.data.isRead).toBe(true);
  });

  it('awards genuine achievements only on real evidence and handles timezone streaks', async () => {
    // No study evidence yet -> 0 achievements unlocked
    const emptyAch = await request(app)
      .get('/api/v1/achievements')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(emptyAch.status).toBe(200);
    expect(emptyAch.body.data.newlyUnlockedCodes).toEqual([]);
    expect(emptyAch.body.data.points.totalPoints).toBe(0);

    // Record Day 1 & Day 2 streaks in Asia/Kolkata, then check timezone shift
    const day1 = await request(app)
      .post('/api/v1/achievements/streaks/checkin')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ timezone: 'Asia/Kolkata', activityDateIso: '2026-11-20T05:00:00.000Z' });
    expect(day1.status).toBe(200);
    expect(day1.body.data.streak.currentStreak).toBe(1);

    const day2 = await request(app)
      .post('/api/v1/achievements/streaks/checkin')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ timezone: 'America/New_York', activityDateIso: '2026-11-21T16:00:00.000Z' });
    expect(day2.status).toBe(200);
    expect(day2.body.data.streak.currentStreak).toBe(2);

    // Missed day breaks streak to 1 while preserving longestStreak = 2
    const day4 = await request(app)
      .post('/api/v1/achievements/streaks/checkin')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ timezone: 'America/New_York', activityDateIso: '2026-11-23T16:00:00.000Z' });
    expect(day4.body.data.streak.currentStreak).toBe(1);
    expect(day4.body.data.streak.longestStreak).toBe(2);

    // Log genuine study session signal -> unlocks FIRST_STUDY_SESSION exactly once
    signalsStore.get(studentA.id).studySessionsCount = 1;
    const unlocked = await request(app)
      .get('/api/v1/achievements')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(unlocked.body.data.newlyUnlockedCodes).toContain('FIRST_STUDY_SESSION');
    expect(unlocked.body.data.points.totalPoints).toBe(25);

    const recheck = await request(app)
      .get('/api/v1/achievements')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(recheck.body.data.newlyUnlockedCodes).toEqual([]);
    expect(recheck.body.data.points.totalPoints).toBe(25);
  });

  it('enforces support ticket isolation, admin RBAC, PYQ moderation, and audit logging', async () => {
    // Student creates support ticket
    const createTicket = await request(app)
      .post('/api/v1/support/tickets')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        category: SupportCategory.INCORRECT_QUESTION,
        subject: 'Incorrect sign in kinematics question',
        description: 'Option B states positive acceleration downward instead of -g.',
      });
    expect(createTicket.status).toBe(201);
    const ticketId = createTicket.body.data.id;

    // Student B cannot view Student A ticket
    const stealTicket = await request(app)
      .get(`/api/v1/support/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(stealTicket.status).toBe(404);

    // Student cannot call admin APIs
    const studentAdminTry = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(studentAdminTry.status).toBe(403);

    // Admin adds public reply + internal note
    await request(app)
      .post(`/api/v1/admin/support/tickets/${ticketId}/responses`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ message: 'Checked internal script.', isInternalNote: true });
    await request(app)
      .post(`/api/v1/admin/support/tickets/${ticketId}/responses`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ message: 'Thank you, our subject expert corrected the question.' });

    // Student sees public reply only (internal note stripped)
    const ticketView = await request(app)
      .get(`/api/v1/support/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(ticketView.status).toBe(200);
    expect(ticketView.body.data.responses.length).toBe(1);

    // Admin PYQ verification blocks VERIFIED_PYQ without sourceName & pyqYear
    const badVerify = await request(app)
      .patch('/api/v1/admin/questions/q_review_1/review')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        verificationStatus: QuestionVerificationStatus.VERIFIED_PYQ,
        reviewStatus: ReviewStatus.APPROVED,
        verificationNotes: 'Trying without source metadata',
      });
    expect(badVerify.status).toBe(400);

    const okVerify = await request(app)
      .patch('/api/v1/admin/questions/q_review_1/review')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        verificationStatus: QuestionVerificationStatus.VERIFIED_PYQ,
        reviewStatus: ReviewStatus.APPROVED,
        sourceName: 'NTA Official Archive',
        examinationName: 'JEE Main',
        pyqYear: 2024,
        verificationNotes: 'Verified against 2024 Shift 1 booklet.',
      });
    expect(okVerify.status).toBe(200);

    // Admin status update logs audit event
    const suspendRes = await request(app)
      .patch(`/api/v1/admin/students/${studentB.id}/status`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        status: 'SUSPENDED',
        reason: 'Policy review test case.',
        confirmAction: true,
      });
    expect(suspendRes.status).toBe(200);

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(4);
  });
});
