import type {
  AchievementDTO,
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
} from '@universal-ai-learning/shared';
import { mobileApiRequest } from './apiClient';

export const mobileEngagementApi = {
  listNotifications(category?: NotificationCategoryCode, unreadOnly?: boolean) {
    const qs = new URLSearchParams();
    if (category) qs.set('category', category);
    if (unreadOnly) qs.set('unreadOnly', 'true');
    const q = qs.toString();
    return mobileApiRequest<{ items: NotificationDTO[]; unreadCount: number }>(
      `/notifications${q ? `?${q}` : ''}`,
      { method: 'GET' },
    );
  },

  markAsRead(id: string) {
    return mobileApiRequest<NotificationDTO>(
      `/notifications/${encodeURIComponent(id)}/read`,
      { method: 'PATCH' },
    );
  },

  markAllAsRead() {
    return mobileApiRequest<{ updatedCount: number }>('/notifications/read-all', {
      method: 'POST',
    });
  },

  deleteNotification(id: string) {
    return mobileApiRequest<{ deleted: boolean }>(
      `/notifications/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  getPreferences() {
    return mobileApiRequest<NotificationPreferenceDTO>(
      '/notifications/preferences',
      { method: 'GET' },
    );
  },

  updatePreferences(payload: Partial<NotificationPreferenceDTO>) {
    return mobileApiRequest<NotificationPreferenceDTO>(
      '/notifications/preferences',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
  },

  getPushStatus() {
    return mobileApiRequest<PushConfigurationStatusDTO>(
      '/notifications/push-status',
      { method: 'GET' },
    );
  },

  listDevices() {
    return mobileApiRequest<NotificationDeviceDTO[]>('/notifications/devices', {
      method: 'GET',
    });
  },

  registerAndroidDevice(deviceToken: string, deviceName?: string) {
    return mobileApiRequest<NotificationDeviceDTO>('/notifications/devices', {
      method: 'POST',
      body: JSON.stringify({
        platform: 'ANDROID',
        deviceToken,
        deviceName,
        appVersion: '0.1.0',
      }),
    });
  },

  removeDevice(id: string) {
    return mobileApiRequest<{ removed: boolean }>(
      `/notifications/devices/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  listReminders() {
    return mobileApiRequest<SmartReminderDTO[]>('/reminders', { method: 'GET' });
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
    return mobileApiRequest<SmartReminderDTO>('/reminders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  toggleReminder(id: string, isEnabled: boolean) {
    return mobileApiRequest<SmartReminderDTO>(
      `/reminders/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled }),
      },
    );
  },

  deleteReminder(id: string) {
    return mobileApiRequest<{ deleted: boolean }>(
      `/reminders/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  },

  getMotivationDashboard() {
    return mobileApiRequest<MotivationDashboardDTO>('/achievements/motivation', {
      method: 'GET',
    });
  },

  listAchievements() {
    return mobileApiRequest<{
      achievements: AchievementDTO[];
      points: StudentPointsDTO;
      streak: StudentStreakDTO;
    }>('/achievements', { method: 'GET' });
  },

  getStreaks() {
    return mobileApiRequest<{
      streak: StudentStreakDTO;
      points: StudentPointsDTO;
    }>('/achievements/streaks', { method: 'GET' });
  },

  checkinStreak(timezone?: string) {
    return mobileApiRequest<{
      streak: StudentStreakDTO;
      points: StudentPointsDTO;
      newlyUnlockedCodes: string[];
    }>('/achievements/streaks/checkin', {
      method: 'POST',
      body: JSON.stringify({ timezone }),
    });
  },

  createSupportTicket(payload: {
    category: SupportCategory;
    subject: string;
    description: string;
  }) {
    return mobileApiRequest<SupportTicketDTO>('/support/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listSupportTickets() {
    return mobileApiRequest<SupportTicketDTO[]>('/support/tickets', {
      method: 'GET',
    });
  },

  replySupportTicket(ticketId: string, message: string) {
    return mobileApiRequest<SupportTicketDTO>(
      `/support/tickets/${encodeURIComponent(ticketId)}/responses`,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      },
    );
  },
};
