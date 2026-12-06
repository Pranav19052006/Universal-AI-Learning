import type {
  AchievementDTO,
  AdminActivityLogDTO,
  AdminOverviewDTO,
  AdminStudentSummaryDTO,
  AnnouncementDTO,
  DailyMotivationQuoteDTO,
  MotivationDashboardDTO,
  NotificationCategoryCode,
  NotificationDeviceDTO,
  NotificationDTO,
  NotificationPreferenceDTO,
  PushConfigurationStatusDTO,
  SmartReminderDTO,
  StudentPointsDTO,
  StudentStreakDTO,
  SupportCategory,
  SupportTicketDTO,
  SupportTicketStatus,
} from '@universal-ai-learning/shared';
import { apiRequest } from './apiClient';

export const engagementApi = {
  // Notifications
  listNotifications(params?: {
    category?: NotificationCategoryCode;
    unreadOnly?: boolean;
    limit?: number;
  }) {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.unreadOnly) qs.set('unreadOnly', 'true');
    if (params?.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return apiRequest<{ items: NotificationDTO[]; unreadCount: number }>(
      `/notifications${q ? `?${q}` : ''}`,
    );
  },

  markAsRead(id: string) {
    return apiRequest<NotificationDTO>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  },

  markAllAsRead() {
    return apiRequest<{ updatedCount: number }>('/notifications/read-all', {
      method: 'POST',
    });
  },

  deleteNotification(id: string) {
    return apiRequest<{ deleted: boolean }>(`/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getPreferences() {
    return apiRequest<NotificationPreferenceDTO>('/notifications/preferences');
  },

  updatePreferences(payload: Partial<NotificationPreferenceDTO>) {
    return apiRequest<NotificationPreferenceDTO>('/notifications/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getPushStatus() {
    return apiRequest<PushConfigurationStatusDTO>('/notifications/push-status');
  },

  listDevices() {
    return apiRequest<NotificationDeviceDTO[]>('/notifications/devices');
  },

  registerDevice(payload: {
    platform: 'ANDROID' | 'WEB';
    deviceToken: string;
    deviceName?: string;
    appVersion?: string;
  }) {
    return apiRequest<NotificationDeviceDTO>('/notifications/devices', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  removeDevice(id: string) {
    return apiRequest<{ removed: boolean }>(
      `/notifications/devices/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  listPublishedAnnouncements() {
    return apiRequest<AnnouncementDTO[]>('/notifications/announcements');
  },

  // Reminders
  listReminders() {
    return apiRequest<SmartReminderDTO[]>('/reminders');
  },

  createReminder(payload: {
    reminderType: string;
    title: string;
    message: string;
    scheduledTime: string;
    timezone: string;
    frequency: 'ONCE' | 'DAILY' | 'WEEKLY';
    respectQuietHours: boolean;
  }) {
    return apiRequest<SmartReminderDTO>('/reminders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateReminder(id: string, payload: Partial<SmartReminderDTO>) {
    return apiRequest<SmartReminderDTO>(`/reminders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteReminder(id: string) {
    return apiRequest<{ deleted: boolean }>(`/reminders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  processRemindersNow() {
    return apiRequest<{
      processedCount: number;
      createdNotifications: number;
      skippedQuietHours: number;
      skippedDuplicates: number;
    }>('/reminders/process', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  // Motivation, Achievements & Streaks
  getMotivationDashboard() {
    return apiRequest<MotivationDashboardDTO>('/achievements/motivation');
  },

  getDailyQuote() {
    return apiRequest<DailyMotivationQuoteDTO>('/achievements/motivation/quote');
  },

  refreshDailyQuote() {
    return apiRequest<DailyMotivationQuoteDTO>('/achievements/motivation/quote/refresh', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  toggleSaveDailyQuote(quoteId: string, isSaved?: boolean) {
    return apiRequest<DailyMotivationQuoteDTO>(
      `/achievements/motivation/quote/${encodeURIComponent(quoteId)}/save`,
      {
        method: 'PATCH',
        body: JSON.stringify(
          typeof isSaved === 'boolean' ? { isSaved } : {},
        ),
      },
    );
  },

  listSavedQuotes() {
    return apiRequest<DailyMotivationQuoteDTO[]>('/achievements/motivation/quotes/saved');
  },

  listAchievements() {
    return apiRequest<{
      achievements: AchievementDTO[];
      newlyUnlockedCodes: string[];
      points: StudentPointsDTO;
      streak: StudentStreakDTO;
    }>('/achievements');
  },

  getStreaks() {
    return apiRequest<{
      streak: StudentStreakDTO;
      points: StudentPointsDTO;
    }>('/achievements/streaks');
  },

  checkinStreak(timezone?: string) {
    return apiRequest<{
      streak: StudentStreakDTO;
      points: StudentPointsDTO;
      newlyUnlockedCodes: string[];
    }>('/achievements/streaks/checkin', {
      method: 'POST',
      body: JSON.stringify({ timezone }),
    });
  },

  // Support
  createSupportTicket(payload: {
    category: SupportCategory;
    subject: string;
    description: string;
    relatedQuestionId?: string;
  }) {
    return apiRequest<SupportTicketDTO>('/support/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listMySupportTickets() {
    return apiRequest<SupportTicketDTO[]>('/support/tickets');
  },

  addMyTicketReply(ticketId: string, message: string) {
    return apiRequest<SupportTicketDTO>(
      `/support/tickets/${encodeURIComponent(ticketId)}/responses`,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      },
    );
  },

  // Administration
  getAdminOverview() {
    return apiRequest<AdminOverviewDTO>('/admin/overview');
  },

  listAdminStudents(params?: { search?: string; status?: string }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    const q = qs.toString();
    return apiRequest<AdminStudentSummaryDTO[]>(`/admin/students${q ? `?${q}` : ''}`);
  },

  updateAdminStudentStatus(
    userId: string,
    payload: { status: 'ACTIVE' | 'SUSPENDED'; reason: string; confirmAction: true },
  ) {
    return apiRequest<{ id: string; status: string }>(
      `/admin/students/${encodeURIComponent(userId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  listAdminQuestions() {
    return apiRequest<
      Array<{
        id: string;
        stemMarkdown: string;
        questionType: string;
        difficulty: string;
        isPyq: boolean;
        pyqYear: number | null;
        isAiGenerated: boolean;
        verificationStatus: string;
        reviewStatus: string;
        subjectName: string | null;
        topicTitle: string | null;
        source: { sourceName: string; examinationName: string; year: number | null } | null;
        verificationNotes: string | null;
      }>
    >('/admin/questions');
  },

  reviewAdminQuestion(
    questionId: string,
    payload: {
      verificationStatus: 'VERIFIED_PYQ' | 'UNVERIFIED_IMPORTED' | 'AI_GENERATED';
      reviewStatus: 'DRAFT' | 'APPROVED' | 'ARCHIVED';
      sourceName?: string;
      examinationName?: string;
      pyqYear?: number | null;
      verificationNotes: string;
    },
  ) {
    return apiRequest(`/admin/questions/${encodeURIComponent(questionId)}/review`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getAdminContentMonitoring() {
    return apiRequest<{
      subjects: Array<{ id: string; code: string; name: string }>;
      exams: Array<{ id: string; code: string; name: string; category: string }>;
      resources: Array<{
        id: string;
        title: string;
        resourceType: string;
        processingStatus: string;
        ownerEmail: string | null;
        createdAt: string;
      }>;
      failedJobs: Array<{
        id: string;
        resourceId: string;
        resourceTitle: string;
        errorMessage: string | null;
        createdAt: string;
      }>;
      aiLogs: Array<{
        id: string;
        featureType: string;
        status: string;
        modelUsed: string | null;
        errorMessage: string | null;
        createdAt: string;
      }>;
    }>('/admin/content');
  },

  createAdminSubject(payload: { code: string; name: string; examId?: string }) {
    return apiRequest('/admin/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createAdminExam(payload: {
    code: string;
    name: string;
    category: string;
    conductingBody?: string;
    durationMinutes: number;
    totalMarks: number;
  }) {
    return apiRequest('/admin/exams', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listAdminAnnouncements() {
    return apiRequest<AnnouncementDTO[]>('/admin/announcements');
  },

  createAdminAnnouncement(payload: {
    title: string;
    body: string;
    targetAudience: 'ALL' | 'STUDENTS' | 'EDUCATORS' | 'CATEGORY';
    priority: 'NORMAL' | 'IMPORTANT' | 'URGENT';
    publishNow: boolean;
    sendPush: boolean;
    sendEmail: boolean;
  }) {
    return apiRequest<{ announcement: AnnouncementDTO; dispatchedCount: number }>(
      '/admin/announcements',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  broadcastNotification(payload: {
    category: NotificationCategoryCode;
    title: string;
    body: string;
    deepLink?: string;
    sendPush: boolean;
    sendEmail: boolean;
    confirmAction: true;
  }) {
    return apiRequest<{
      recipientCount: number;
      createdNotifications: number;
      deliveryAttempts: number;
    }>('/admin/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listAdminSupportTickets(status?: SupportTicketStatus) {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return apiRequest<SupportTicketDTO[]>(`/admin/support/tickets${q}`);
  },

  replyAdminSupportTicket(
    ticketId: string,
    payload: { message: string; isInternalNote?: boolean },
  ) {
    return apiRequest<SupportTicketDTO>(
      `/admin/support/tickets/${encodeURIComponent(ticketId)}/responses`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  updateAdminTicketStatus(ticketId: string, status: SupportTicketStatus) {
    return apiRequest<SupportTicketDTO>(
      `/admin/support/tickets/${encodeURIComponent(ticketId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  },

  listAdminAuditLogs() {
    return apiRequest<AdminActivityLogDTO[]>('/admin/audit-logs');
  },
};
