import {
  AnnouncementAudience,
  AnnouncementPriority,
  LearnerCategory,
  NotificationCategory,
  Prisma,
  QuestionVerificationStatus,
  ReviewStatus,
  RoleCode,
} from '@prisma/client';
import type {
  AdminActivityLogDTO,
  AdminOverviewDTO,
  AdminStudentSummaryDTO,
  AnnouncementDTO,
  NotificationCategoryCode,
  UserRole,
  UserStatus,
} from '@universal-ai-learning/shared';
import { engagementRepository } from '../../repositories/engagement.repository';
import { AppError } from '../../utils/AppError';
import {
  mapDeliveryDTO,
  notificationAndReminderService,
} from '../notifications/notificationAndReminderService';
import { getPushConfigurationStatus } from '../notifications/pushProvider';

function mapAnnouncementDTO(a: {
  id: string;
  title: string;
  body: string;
  targetAudience: AnnouncementAudience;
  targetCategory: LearnerCategory | null;
  priority: AnnouncementPriority;
  deepLink: string | null;
  isPublished: boolean;
  publishedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}): AnnouncementDTO {
  return {
    id: a.id,
    title: a.title,
    body: a.body,
    targetAudience: a.targetAudience,
    targetCategory: a.targetCategory as unknown as AnnouncementDTO['targetCategory'],
    priority: a.priority,
    deepLink: a.deepLink,
    isPublished: a.isPublished,
    publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
    expiresAt: a.expiresAt ? a.expiresAt.toISOString() : null,
    createdAt: a.createdAt.toISOString(),
  };
}

export class AdminService {
  async getOverview(): Promise<AdminOverviewDTO> {
    const raw = await engagementRepository.getAdminOverviewStats();
    return {
      totals: {
        totalUsers: raw.totalUsers,
        activeUsers: raw.activeUsers,
        suspendedUsers: raw.suspendedUsers,
        totalResources: raw.totalResources,
        failedProcessingJobs: raw.failedProcessingJobs,
        totalQuestions: raw.totalQuestions,
        pendingQuestionReviews: raw.pendingQuestionReviews,
        aiRequestsCount: raw.aiRequestsCount,
        aiFailedCount: raw.aiFailedCount,
        openSupportTickets: raw.openSupportTickets,
        storageUsedBytes: raw.storageUsedBytes,
        unreadAuditFailures: raw.unreadAuditFailures,
      },
      providerStatus: getPushConfigurationStatus(),
      recentAuditErrors: raw.recentAuditErrors.map((e) => ({
        id: e.id,
        action: e.action,
        resourceType: e.resourceType,
        status: e.status,
        createdAt: e.createdAt.toISOString(),
      })),
      recentFailedDeliveries: raw.recentFailedDeliveries.map(mapDeliveryDTO),
    };
  }

  async listStudents(params: {
    search?: string;
    status?: 'PENDING' | 'ACTIVE' | 'SUSPENDED';
    role?: RoleCode;
    limit?: number;
  }): Promise<AdminStudentSummaryDTO[]> {
    const users = await engagementRepository.listAdminStudents(params);
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      mobileNumber: u.mobileNumber,
      fullName: u.profile?.fullName ?? null,
      role: u.role.code as UserRole,
      status: u.status as UserStatus,
      learnerCategory:
        (u.profile?.learnerCategory as unknown as AdminStudentSummaryDTO['learnerCategory']) ??
        null,
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
      activityCounts: {
        resources: u._count.learningResources,
        testAttempts: u._count.testAttempts,
        studySessions: u._count.studySessions,
      },
    }));
  }

  async updateStudentStatus(params: {
    adminId: string;
    targetUserId: string;
    status: 'ACTIVE' | 'SUSPENDED';
    reason: string;
    ipAddress?: string;
  }) {
    if (params.adminId === params.targetUserId && params.status === 'SUSPENDED') {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Administrators cannot suspend their own active account',
      );
    }

    const updated = await engagementRepository.updateUserAccountStatus(
      params.targetUserId,
      params.status,
    );
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'User account not found');
    }

    await notificationAndReminderService.dispatchNotification({
      userId: updated.id,
      category: NotificationCategory.SECURITY_ALERT,
      title:
        params.status === 'SUSPENDED'
          ? 'Account Access Suspended'
          : 'Account Reactivated',
      body: `Your account status was updated to ${params.status}. Reason: ${params.reason}`,
      deepLink: '/profile',
      ignoreCategoryPreference: true,
    });

    await engagementRepository.recordAdminActivity({
      adminId: params.adminId,
      action:
        params.status === 'SUSPENDED'
          ? 'USER_ACCOUNT_SUSPENDED'
          : 'USER_ACCOUNT_ACTIVATED',
      targetType: 'USER',
      targetId: updated.id,
      summary: `Set account ${updated.email ?? updated.id} to ${params.status}`,
      detailsJson: { reason: params.reason },
      ipAddress: params.ipAddress,
    });

    return {
      id: updated.id,
      email: updated.email,
      status: updated.status,
      role: updated.role.code,
    };
  }

  async listQuestionsForVerification() {
    const items = await engagementRepository.listQuestionsForAdminReview();
    return items.map((q) => ({
      id: q.id,
      stemMarkdown: q.stemMarkdown,
      questionType: q.questionType,
      difficulty: q.difficulty,
      isPyq: q.isPyq,
      pyqYear: q.pyqYear,
      isAiGenerated: q.isAiGenerated,
      verificationStatus: q.verificationStatus,
      reviewStatus: q.reviewStatus,
      subjectName: q.subject?.name ?? null,
      topicTitle: q.topic?.title ?? null,
      source: q.source
        ? {
            sourceName: q.source.sourceName,
            examinationName: q.source.examinationName,
            year: q.source.year,
          }
        : null,
      options: q.options.map((o) => ({
        optionKey: o.optionKey,
        optionText: o.optionText,
        isCorrect: o.isCorrect,
      })),
      verificationNotes: q.verification?.verificationNotes ?? null,
      verifiedAt: q.verification?.verifiedAt
        ? q.verification.verifiedAt.toISOString()
        : null,
    }));
  }

  async reviewQuestion(params: {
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
    ipAddress?: string;
  }) {
    if (
      params.verificationStatus === QuestionVerificationStatus.VERIFIED_PYQ &&
      (!params.sourceName || !params.examinationName || !params.pyqYear)
    ) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Verifying a PYQ requires explicit sourceName, examinationName, and pyqYear',
      );
    }

    const updated = await engagementRepository.updateQuestionVerification(params);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Question not found');
    }

    await engagementRepository.recordAdminActivity({
      adminId: params.reviewerId,
      action: 'QUESTION_REVIEWED',
      targetType: 'QUESTION',
      targetId: updated.id,
      summary: `Reviewed question (${params.verificationStatus} / ${params.reviewStatus})`,
      detailsJson: {
        verificationNotes: params.verificationNotes,
        sourceName: params.sourceName ?? null,
        pyqYear: params.pyqYear ?? null,
      },
      ipAddress: params.ipAddress,
    });

    return updated;
  }

  async createAndMaybePublishAnnouncement(params: {
    adminId: string;
    title: string;
    body: string;
    targetAudience: AnnouncementAudience;
    targetCategory?: LearnerCategory | null;
    priority: AnnouncementPriority;
    deepLink?: string;
    publishNow: boolean;
    sendPush: boolean;
    sendEmail: boolean;
    ipAddress?: string;
  }): Promise<{
    announcement: AnnouncementDTO;
    dispatchedCount: number;
  }> {
    const created = await engagementRepository.createAnnouncement({
      createdById: params.adminId,
      title: params.title,
      body: params.body,
      targetAudience: params.targetAudience,
      targetCategory: params.targetCategory ?? null,
      priority: params.priority,
      deepLink: params.deepLink ?? '/notifications',
      isPublished: params.publishNow,
      publishedAt: params.publishNow ? new Date() : null,
    });

    let dispatchedCount = 0;
    if (params.publishNow) {
      const targetRole =
        params.targetAudience === AnnouncementAudience.STUDENTS
          ? RoleCode.STUDENT
          : params.targetAudience === AnnouncementAudience.EDUCATORS
            ? RoleCode.EDUCATOR
            : undefined;
      const users = await engagementRepository.listTargetUsersForBroadcast({
        targetRole,
        targetCategory:
          params.targetAudience === AnnouncementAudience.CATEGORY
            ? params.targetCategory
            : undefined,
      });

      for (const u of users) {
        const res = await notificationAndReminderService.dispatchNotification({
          userId: u.id,
          recipientEmail: u.email,
          recipientName: u.profile?.fullName,
          category: NotificationCategory.ANNOUNCEMENT,
          title: created.title,
          body: created.body,
          deepLink: created.deepLink ?? '/notifications',
          announcementId: created.id,
          sendPush: params.sendPush,
          sendEmail: params.sendEmail,
        });
        if (res.notification) dispatchedCount += 1;
      }
    }

    await engagementRepository.recordAdminActivity({
      adminId: params.adminId,
      action: params.publishNow ? 'ANNOUNCEMENT_PUBLISHED' : 'ANNOUNCEMENT_DRAFTED',
      targetType: 'ANNOUNCEMENT',
      targetId: created.id,
      summary: `${params.publishNow ? 'Published' : 'Saved'} announcement "${created.title}" (${dispatchedCount} notified)`,
      ipAddress: params.ipAddress,
    });

    return {
      announcement: mapAnnouncementDTO(created),
      dispatchedCount,
    };
  }

  async listAnnouncements(publishedOnly = false): Promise<AnnouncementDTO[]> {
    const items = await engagementRepository.listAnnouncements(publishedOnly);
    return items.map(mapAnnouncementDTO);
  }

  async broadcastNotification(params: {
    adminId: string;
    category: NotificationCategoryCode;
    title: string;
    body: string;
    deepLink?: string;
    targetUserIds?: string[];
    targetRole?: RoleCode;
    sendPush: boolean;
    sendEmail: boolean;
    ipAddress?: string;
  }) {
    const users = await engagementRepository.listTargetUsersForBroadcast({
      targetUserIds: params.targetUserIds,
      targetRole: params.targetRole,
    });

    let createdNotifications = 0;
    let deliveryAttempts = 0;

    for (const u of users) {
      const res = await notificationAndReminderService.dispatchNotification({
        userId: u.id,
        recipientEmail: u.email,
        recipientName: u.profile?.fullName,
        category: params.category as NotificationCategory,
        title: params.title,
        body: params.body,
        deepLink: params.deepLink ?? '/notifications',
        sendPush: params.sendPush,
        sendEmail: params.sendEmail,
      });
      if (res.notification) createdNotifications += 1;
      deliveryAttempts += res.deliveries.length;
    }

    await engagementRepository.recordAdminActivity({
      adminId: params.adminId,
      action: 'NOTIFICATION_BROADCAST_SENT',
      targetType: 'NOTIFICATION',
      summary: `Sent broadcast "${params.title}" to ${users.length} active recipients`,
      detailsJson: {
        category: params.category,
        sendPush: params.sendPush,
        sendEmail: params.sendEmail,
        createdNotifications,
      },
      ipAddress: params.ipAddress,
    });

    return {
      recipientCount: users.length,
      createdNotifications,
      deliveryAttempts,
    };
  }

  async getContentAndMonitoring() {
    const raw = await engagementRepository.listAdminContentOverview();
    const deliveries = await engagementRepository.listDeliveries(50);

    return {
      subjects: raw.subjects,
      exams: raw.exams,
      resources: raw.resources.map((r) => ({
        id: r.id,
        title: r.title,
        resourceType: r.resourceType,
        processingStatus: r.processingStatus,
        ownerEmail: r.user?.email ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      failedJobs: raw.failedJobs.map((j) => ({
        id: j.id,
        resourceId: j.resourceId,
        resourceTitle: j.resource?.title ?? 'Resource',
        errorMessage: j.errorMessage,
        createdAt: j.createdAt.toISOString(),
      })),
      aiLogs: raw.aiLogs.map((l) => ({
        id: l.id,
        userId: l.userId,
        featureType: l.feature,
        status: l.status,
        modelUsed: l.modelUsed,
        errorMessage: l.errorMessage,
        createdAt: l.createdAt.toISOString(),
      })),
      deliveries: deliveries.map(mapDeliveryDTO),
    };
  }

  async createSubject(params: {
    adminId: string;
    code: string;
    name: string;
    examId?: string;
    ipAddress?: string;
  }) {
    const subject = await engagementRepository.createSubject({
      code: params.code,
      name: params.name,
      examId: params.examId,
    });
    await engagementRepository.recordAdminActivity({
      adminId: params.adminId,
      action: 'SUBJECT_CREATED',
      targetType: 'SUBJECT',
      targetId: subject.id,
      summary: `Created subject ${subject.code} — ${subject.name}`,
      ipAddress: params.ipAddress,
    });
    return subject;
  }

  async createExam(params: {
    adminId: string;
    code: string;
    name: string;
    category: LearnerCategory;
    conductingBody?: string;
    durationMinutes: number;
    totalMarks: number;
    positiveMarks: number;
    negativeMarks: number;
    ipAddress?: string;
  }) {
    const exam = await engagementRepository.createExam({
      code: params.code,
      name: params.name,
      category: params.category,
      conductingBody: params.conductingBody,
      durationMinutes: params.durationMinutes,
      totalMarks: params.totalMarks,
      positiveMarks: params.positiveMarks,
      negativeMarks: params.negativeMarks,
    });
    await engagementRepository.recordAdminActivity({
      adminId: params.adminId,
      action: 'EXAM_CREATED',
      targetType: 'EXAM',
      targetId: exam.id,
      summary: `Created exam ${exam.code} — ${exam.name}`,
      ipAddress: params.ipAddress,
    });
    return exam;
  }

  async listAuditLogs(limit = 50): Promise<AdminActivityLogDTO[]> {
    const logs = await engagementRepository.listAdminActivities(limit);
    return logs.map((l) => ({
      id: l.id,
      adminId: l.adminId,
      adminEmail: l.admin?.email ?? null,
      action: l.action,
      targetType: l.targetType,
      targetId: l.targetId,
      summary: l.summary,
      details:
        l.detailsJson && typeof l.detailsJson === 'object' && !Array.isArray(l.detailsJson)
          ? (l.detailsJson as Record<string, unknown>)
          : null,
      createdAt: l.createdAt.toISOString(),
    }));
  }
}

export const adminService = new AdminService();
