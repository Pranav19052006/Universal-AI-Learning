import {
  DeliveryChannel,
  DeliveryStatus,
  DevicePlatform,
  NotificationCategory,
  Prisma,
  ReminderFrequency,
  ReminderSourceType,
} from '@prisma/client';
import type {
  NotificationCategoryCode,
  NotificationDeliveryDTO,
  NotificationDeviceDTO,
  NotificationDTO,
  NotificationPreferenceDTO,
  PushConfigurationStatusDTO,
  SmartReminderDTO,
} from '@universal-ai-learning/shared';
import { formatStudentPlainText } from '@universal-ai-learning/shared';
import { engagementRepository } from '../../repositories/engagement.repository';
import { AppError } from '../../utils/AppError';
import { emailProvider, type NotificationEmailTemplateKey } from './emailProvider';
import { getPushConfigurationStatus, pushProvider } from './pushProvider';

function parseHHmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function getLocalClockInTimezone(
  date: Date,
  timezone: string,
): { dateKey: string; hhmm: string; minutesOfDay: number } {
  let validTz = timezone || 'Asia/Kolkata';
  try {
    Intl.DateTimeFormat('en-US', { timeZone: validTz }).format(date);
  } catch {
    validTz = 'Asia/Kolkata';
  }

  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: validTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: validTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  const hhmm = timeParts.slice(0, 5);
  return {
    dateKey,
    hhmm,
    minutesOfDay: parseHHmmToMinutes(hhmm),
  };
}

export function isWithinQuietHours(
  date: Date,
  timezone: string,
  quietStart: string | null | undefined,
  quietEnd: string | null | undefined,
): boolean {
  if (!quietStart || !quietEnd) return false;
  const startMin = parseHHmmToMinutes(quietStart);
  const endMin = parseHHmmToMinutes(quietEnd);
  if (startMin === endMin) return false;

  const { minutesOfDay } = getLocalClockInTimezone(date, timezone);
  if (startMin < endMin) {
    return minutesOfDay >= startMin && minutesOfDay < endMin;
  }
  // Overnight quiet window (e.g., 22:00 -> 06:30)
  return minutesOfDay >= startMin || minutesOfDay < endMin;
}

function maskToken(token: string): string {
  if (token.length <= 10) return '****';
  return `${token.slice(0, 6)}...${token.slice(-4)}`;
}

function mapNotificationDTO(n: {
  id: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  deepLink: string | null;
  isRead: boolean;
  readAt: Date | null;
  metadataJson: Prisma.JsonValue | null;
  announcementId: string | null;
  createdAt: Date;
}): NotificationDTO {
  return {
    id: n.id,
    userId: n.userId,
    category: n.category as NotificationCategoryCode,
    title: formatStudentPlainText(n.title),
    body: formatStudentPlainText(n.body),
    deepLink: n.deepLink,
    isRead: n.isRead,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    metadata:
      n.metadataJson && typeof n.metadataJson === 'object' && !Array.isArray(n.metadataJson)
        ? (n.metadataJson as Record<string, unknown>)
        : null,
    announcementId: n.announcementId,
    createdAt: n.createdAt.toISOString(),
  };
}

function mapPreferenceDTO(p: {
  userId: string;
  preferredReminderTime: string;
  timezone: string;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  weeklyReportEnabled: boolean;
  reminderFrequency: ReminderFrequency;
  enabledCategoriesJson: Prisma.JsonValue;
  updatedAt: Date;
}): NotificationPreferenceDTO {
  const categories = Array.isArray(p.enabledCategoriesJson)
    ? (p.enabledCategoriesJson.filter((c) => typeof c === 'string') as NotificationCategoryCode[])
    : [];
  return {
    userId: p.userId,
    preferredReminderTime: p.preferredReminderTime,
    timezone: p.timezone,
    quietHoursStart: p.quietHoursStart,
    quietHoursEnd: p.quietHoursEnd,
    emailEnabled: p.emailEnabled,
    pushEnabled: p.pushEnabled,
    inAppEnabled: p.inAppEnabled,
    weeklyReportEnabled: p.weeklyReportEnabled,
    reminderFrequency: p.reminderFrequency,
    enabledCategories: categories,
    updatedAt: p.updatedAt.toISOString(),
  };
}

function mapDeviceDTO(d: {
  id: string;
  platform: DevicePlatform;
  deviceToken: string;
  deviceName: string | null;
  appVersion: string | null;
  isActive: boolean;
  lastSeenAt: Date;
  createdAt: Date;
}): NotificationDeviceDTO {
  return {
    id: d.id,
    platform: d.platform,
    deviceTokenMasked: maskToken(d.deviceToken),
    deviceName: d.deviceName,
    appVersion: d.appVersion,
    isActive: d.isActive,
    lastSeenAt: d.lastSeenAt.toISOString(),
    createdAt: d.createdAt.toISOString(),
  };
}

export function mapDeliveryDTO(d: {
  id: string;
  notificationId: string | null;
  userId: string;
  channel: DeliveryChannel;
  templateKey: string | null;
  status: DeliveryStatus;
  providerName: string | null;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  nextRetryAt: Date | null;
  sentAt: Date | null;
  createdAt: Date;
}): NotificationDeliveryDTO {
  return {
    id: d.id,
    notificationId: d.notificationId,
    userId: d.userId,
    channel: d.channel,
    templateKey: d.templateKey,
    status: d.status,
    providerName: d.providerName,
    attempts: d.attempts,
    maxAttempts: d.maxAttempts,
    lastError: d.lastError,
    nextRetryAt: d.nextRetryAt ? d.nextRetryAt.toISOString() : null,
    sentAt: d.sentAt ? d.sentAt.toISOString() : null,
    createdAt: d.createdAt.toISOString(),
  };
}

function mapReminderDTO(r: {
  id: string;
  reminderType: ReminderSourceType;
  title: string;
  message: string;
  scheduledTime: string;
  nextTriggerAt: Date;
  timezone: string;
  frequency: ReminderFrequency;
  isEnabled: boolean;
  respectQuietHours: boolean;
  lastTriggeredAt: Date | null;
  lastDeliveryStatus: DeliveryStatus | null;
  createdAt: Date;
}): SmartReminderDTO {
  return {
    id: r.id,
    reminderType: r.reminderType,
    title: r.title,
    message: r.message,
    scheduledTime: r.scheduledTime,
    nextTriggerAt: r.nextTriggerAt.toISOString(),
    timezone: r.timezone,
    frequency: r.frequency,
    isEnabled: r.isEnabled,
    respectQuietHours: r.respectQuietHours,
    lastTriggeredAt: r.lastTriggeredAt ? r.lastTriggeredAt.toISOString() : null,
    lastDeliveryStatus: r.lastDeliveryStatus,
    createdAt: r.createdAt.toISOString(),
  };
}

function mapReminderTypeToCategory(type: ReminderSourceType): NotificationCategory {
  switch (type) {
    case 'DAILY_SCHEDULE':
    case 'PENDING_TASK':
      return NotificationCategory.STUDY_REMINDER;
    case 'MISSED_TASK':
      return NotificationCategory.MISSED_TASK;
    case 'REVISION_DUE':
    case 'OVERDUE_REVISION':
      return NotificationCategory.REVISION_REMINDER;
    case 'EXAM_COUNTDOWN':
      return NotificationCategory.EXAM_COUNTDOWN;
    case 'WEEKLY_PROGRESS':
      return NotificationCategory.MILESTONE;
    default:
      return NotificationCategory.REMINDER;
  }
}

function mapCategoryToEmailTemplate(
  category: NotificationCategory,
): NotificationEmailTemplateKey {
  switch (category) {
    case NotificationCategory.REVISION_REMINDER:
      return 'REVISION_REMINDER';
    case NotificationCategory.EXAM_COUNTDOWN:
    case NotificationCategory.EXAM:
    case NotificationCategory.MOCK_RESULT:
      return 'EXAM_ALERT';
    case NotificationCategory.SECURITY_ALERT:
      return 'SECURITY_ALERT';
    case NotificationCategory.STUDY_REMINDER:
    case NotificationCategory.REMINDER:
    case NotificationCategory.DAILY_TARGET:
    case NotificationCategory.MISSED_TASK:
      return 'STUDY_REMINDER';
    default:
      return 'GENERAL_NOTIFICATION';
  }
}

export class NotificationAndReminderService {
  async listNotifications(params: {
    userId: string;
    category?: NotificationCategoryCode;
    unreadOnly?: boolean;
    limit?: number;
  }): Promise<{ items: NotificationDTO[]; unreadCount: number }> {
    const res = await engagementRepository.listNotifications({
      userId: params.userId,
      category: params.category as NotificationCategory | undefined,
      unreadOnly: params.unreadOnly,
      limit: params.limit,
    });
    return {
      items: res.items.map(mapNotificationDTO),
      unreadCount: res.unreadCount,
    };
  }

  async getNotificationById(id: string, userId: string): Promise<NotificationDTO> {
    const item = await engagementRepository.findNotificationById(id, userId);
    if (!item) {
      throw new AppError(404, 'NOT_FOUND', 'Notification not found');
    }
    return mapNotificationDTO(item);
  }

  async markAsRead(id: string, userId: string): Promise<NotificationDTO> {
    const updated = await engagementRepository.markNotificationRead(id, userId);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Notification not found');
    }
    return mapNotificationDTO(updated);
  }

  async markAllAsRead(userId: string): Promise<{ updatedCount: number }> {
    const res = await engagementRepository.markAllNotificationsRead(userId);
    return { updatedCount: res.count };
  }

  async deleteNotification(id: string, userId: string): Promise<{ deleted: boolean }> {
    const ok = await engagementRepository.deleteNotification(id, userId);
    if (!ok) {
      throw new AppError(404, 'NOT_FOUND', 'Notification not found');
    }
    return { deleted: true };
  }

  async getPreferences(userId: string): Promise<NotificationPreferenceDTO> {
    const pref = await engagementRepository.getOrCreatePreference(userId);
    return mapPreferenceDTO(pref);
  }

  async updatePreferences(
    userId: string,
    payload: {
      preferredReminderTime?: string;
      timezone?: string;
      quietHoursStart?: string | null;
      quietHoursEnd?: string | null;
      emailEnabled?: boolean;
      pushEnabled?: boolean;
      inAppEnabled?: boolean;
      weeklyReportEnabled?: boolean;
      reminderFrequency?: ReminderFrequency;
      enabledCategories?: NotificationCategoryCode[];
    },
  ): Promise<NotificationPreferenceDTO> {
    const updated = await engagementRepository.updatePreference(userId, {
      preferredReminderTime: payload.preferredReminderTime,
      timezone: payload.timezone,
      quietHoursStart: payload.quietHoursStart,
      quietHoursEnd: payload.quietHoursEnd,
      emailEnabled: payload.emailEnabled,
      pushEnabled: payload.pushEnabled,
      inAppEnabled: payload.inAppEnabled,
      weeklyReportEnabled: payload.weeklyReportEnabled,
      reminderFrequency: payload.reminderFrequency,
      enabledCategoriesJson: payload.enabledCategories,
    });
    return mapPreferenceDTO(updated);
  }

  async getPushStatus(): Promise<PushConfigurationStatusDTO> {
    return getPushConfigurationStatus();
  }

  async listDevices(userId: string): Promise<NotificationDeviceDTO[]> {
    const devices = await engagementRepository.listDevices(userId);
    return devices.map(mapDeviceDTO);
  }

  async registerDevice(
    userId: string,
    payload: {
      platform: DevicePlatform;
      deviceToken: string;
      deviceName?: string;
      appVersion?: string;
    },
  ): Promise<NotificationDeviceDTO> {
    const device = await engagementRepository.upsertDevice({ userId, ...payload });
    return mapDeviceDTO(device);
  }

  async removeDevice(userId: string, idOrToken: string): Promise<{ removed: boolean }> {
    const removed = await engagementRepository.invalidateDevice(userId, idOrToken);
    if (!removed) {
      throw new AppError(404, 'NOT_FOUND', 'Notification device not found');
    }
    return { removed: true };
  }

  async listReminders(userId: string): Promise<SmartReminderDTO[]> {
    const reminders = await engagementRepository.listReminders(userId);
    return reminders.map(mapReminderDTO);
  }

  async createReminder(
    userId: string,
    payload: {
      reminderType: ReminderSourceType;
      title: string;
      message: string;
      scheduledTime: string;
      nextTriggerAt?: string;
      timezone: string;
      frequency: ReminderFrequency;
      isEnabled: boolean;
      respectQuietHours: boolean;
    },
  ): Promise<SmartReminderDTO> {
    const nextTriggerAt = payload.nextTriggerAt
      ? new Date(payload.nextTriggerAt)
      : new Date();
    const created = await engagementRepository.createReminder({
      userId,
      reminderType: payload.reminderType,
      title: payload.title,
      message: payload.message,
      scheduledTime: payload.scheduledTime,
      nextTriggerAt,
      timezone: payload.timezone,
      frequency: payload.frequency,
      isEnabled: payload.isEnabled,
      respectQuietHours: payload.respectQuietHours,
    });
    return mapReminderDTO(created);
  }

  async updateReminder(
    id: string,
    userId: string,
    payload: {
      title?: string;
      message?: string;
      scheduledTime?: string;
      nextTriggerAt?: string;
      timezone?: string;
      frequency?: ReminderFrequency;
      isEnabled?: boolean;
      respectQuietHours?: boolean;
    },
  ): Promise<SmartReminderDTO> {
    const updateData: Prisma.ReminderUpdateInput = {};
    if (payload.title !== undefined) updateData.title = payload.title;
    if (payload.message !== undefined) updateData.message = payload.message;
    if (payload.scheduledTime !== undefined) updateData.scheduledTime = payload.scheduledTime;
    if (payload.nextTriggerAt !== undefined) {
      updateData.nextTriggerAt = new Date(payload.nextTriggerAt);
    }
    if (payload.timezone !== undefined) updateData.timezone = payload.timezone;
    if (payload.frequency !== undefined) updateData.frequency = payload.frequency;
    if (payload.isEnabled !== undefined) updateData.isEnabled = payload.isEnabled;
    if (payload.respectQuietHours !== undefined) {
      updateData.respectQuietHours = payload.respectQuietHours;
    }

    const updated = await engagementRepository.updateReminder(id, userId, updateData);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Reminder not found');
    }
    return mapReminderDTO(updated);
  }

  async deleteReminder(id: string, userId: string): Promise<{ deleted: boolean }> {
    const ok = await engagementRepository.deleteReminder(id, userId);
    if (!ok) {
      throw new AppError(404, 'NOT_FOUND', 'Reminder not found');
    }
    return { deleted: true };
  }

  async dispatchNotification(params: {
    userId: string;
    recipientEmail?: string | null;
    recipientName?: string | null;
    category: NotificationCategory;
    title: string;
    body: string;
    deepLink?: string | null;
    reminderId?: string | null;
    announcementId?: string | null;
    dedupeKeyPrefix?: string;
    referenceDate?: Date;
    respectQuietHours?: boolean;
    sendPush?: boolean;
    sendEmail?: boolean;
    ignoreCategoryPreference?: boolean;
  }): Promise<{
    notification: NotificationDTO | null;
    deliveries: NotificationDeliveryDTO[];
    skippedReason?: string;
  }> {
    const now = params.referenceDate ?? new Date();
    const pref = await engagementRepository.getOrCreatePreference(params.userId);
    const enabledCategories = Array.isArray(pref.enabledCategoriesJson)
      ? pref.enabledCategoriesJson.map(String)
      : [];

    if (
      !params.ignoreCategoryPreference &&
      enabledCategories.length > 0 &&
      !enabledCategories.includes(params.category) &&
      params.category !== NotificationCategory.SECURITY_ALERT
    ) {
      return {
        notification: null,
        deliveries: [],
        skippedReason: `Category ${params.category} disabled in user preferences`,
      };
    }

    if (
      params.respectQuietHours !== false &&
      params.category !== NotificationCategory.SECURITY_ALERT &&
      isWithinQuietHours(now, pref.timezone, pref.quietHoursStart, pref.quietHoursEnd)
    ) {
      const delivery = await engagementRepository.recordDelivery({
        userId: params.userId,
        channel: DeliveryChannel.IN_APP,
        templateKey: params.category,
        status: DeliveryStatus.SKIPPED_QUIET_HOURS,
        lastError: `Deferred during quiet hours (${pref.quietHoursStart}-${pref.quietHoursEnd} ${pref.timezone})`,
      });
      return {
        notification: null,
        deliveries: [mapDeliveryDTO(delivery)],
        skippedReason: 'QUIET_HOURS_ACTIVE',
      };
    }

    // Deduplication check on in-app channel when a dedupeKeyPrefix is provided
    const inAppDedupeKey = params.dedupeKeyPrefix
      ? `${params.dedupeKeyPrefix}:IN_APP`
      : undefined;
    if (inAppDedupeKey) {
      const existing = await engagementRepository.findDeliveryByDedupeKey(inAppDedupeKey);
      if (existing) {
        return {
          notification: null,
          deliveries: [],
          skippedReason: 'DUPLICATE_PREVENTED',
        };
      }
    }

    const deliveries: NotificationDeliveryDTO[] = [];
    let createdNotification: NotificationDTO | null = null;

    if (pref.inAppEnabled) {
      const notif = await engagementRepository.createNotification({
        userId: params.userId,
        category: params.category,
        title: params.title,
        body: params.body,
        deepLink: params.deepLink ?? '/notifications',
        reminderId: params.reminderId ?? null,
        announcementId: params.announcementId ?? null,
      });
      createdNotification = mapNotificationDTO(notif);

      const inAppDelivery = await engagementRepository.recordDelivery({
        notificationId: notif.id,
        userId: params.userId,
        channel: DeliveryChannel.IN_APP,
        templateKey: params.category,
        status: DeliveryStatus.DELIVERED,
        providerName: 'internal_db',
        sentAt: now,
        dedupeKey: inAppDedupeKey,
      });
      deliveries.push(mapDeliveryDTO(inAppDelivery));
    }

    if (params.sendPush && pref.pushEnabled) {
      const devices = await engagementRepository.listActiveDevices(params.userId);
      if (devices.length === 0) {
        const noDevice = await engagementRepository.recordDelivery({
          notificationId: createdNotification?.id ?? null,
          userId: params.userId,
          channel: DeliveryChannel.PUSH,
          templateKey: params.category,
          status: DeliveryStatus.SKIPPED_PREFERENCE,
          providerName: getPushConfigurationStatus().providerMode,
          lastError: 'No registered push notification devices for this user.',
        });
        deliveries.push(mapDeliveryDTO(noDevice));
      } else {
        for (const device of devices) {
          const pushDedupeKey = params.dedupeKeyPrefix
            ? `${params.dedupeKeyPrefix}:PUSH:${device.id}`
            : undefined;
          if (pushDedupeKey) {
            const dup = await engagementRepository.findDeliveryByDedupeKey(pushDedupeKey);
            if (dup) continue;
          }

          const result = await pushProvider.sendToDevice({
            deviceToken: device.deviceToken,
            platform: device.platform,
            title: params.title,
            body: params.body,
            deepLink: params.deepLink,
          });

          if (result.invalidToken) {
            await engagementRepository.invalidateDevice(params.userId, device.id);
          }

          const status =
            result.status === 'SENT'
              ? DeliveryStatus.SENT
              : result.status === 'NOT_CONFIGURED'
                ? DeliveryStatus.NOT_CONFIGURED
                : DeliveryStatus.FAILED;

          const pushDelivery = await engagementRepository.recordDelivery({
            notificationId: createdNotification?.id ?? null,
            userId: params.userId,
            channel: DeliveryChannel.PUSH,
            templateKey: params.category,
            recipient: maskToken(device.deviceToken),
            status,
            providerName: result.providerName,
            providerMessageId: result.messageId ?? null,
            lastError: result.error ?? null,
            nextRetryAt:
              status === DeliveryStatus.FAILED
                ? new Date(now.getTime() + 15 * 60_000)
                : null,
            sentAt: result.delivered ? now : null,
            dedupeKey: pushDedupeKey,
          });
          deliveries.push(mapDeliveryDTO(pushDelivery));
        }
      }
    }

    if (params.sendEmail && pref.emailEnabled && params.recipientEmail) {
      const emailDedupeKey = params.dedupeKeyPrefix
        ? `${params.dedupeKeyPrefix}:EMAIL`
        : undefined;
      const existingEmail = emailDedupeKey
        ? await engagementRepository.findDeliveryByDedupeKey(emailDedupeKey)
        : null;

      if (!existingEmail) {
        const emailResult = await emailProvider.sendNotificationEmail({
          to: params.recipientEmail,
          fullName: params.recipientName ?? 'Learner',
          templateKey: mapCategoryToEmailTemplate(params.category),
          title: params.title,
          body: params.body,
          actionUrl: params.deepLink ?? '/notifications',
        });

        const status = emailResult.delivered
          ? DeliveryStatus.SENT
          : emailResult.mode === 'dev_console_only'
            ? DeliveryStatus.NOT_CONFIGURED
            : DeliveryStatus.FAILED;

        const emailDelivery = await engagementRepository.recordDelivery({
          notificationId: createdNotification?.id ?? null,
          userId: params.userId,
          channel: DeliveryChannel.EMAIL,
          templateKey: mapCategoryToEmailTemplate(params.category),
          recipient: params.recipientEmail,
          status,
          providerName: emailResult.mode,
          providerMessageId: emailResult.messageId ?? null,
          lastError: emailResult.error ?? null,
          nextRetryAt:
            status === DeliveryStatus.FAILED
              ? new Date(now.getTime() + 15 * 60_000)
              : null,
          sentAt: emailResult.delivered ? now : null,
          dedupeKey: emailDedupeKey,
        });
        deliveries.push(mapDeliveryDTO(emailDelivery));
      }
    }

    return { notification: createdNotification, deliveries };
  }

  async processDueReminders(options?: {
    userId?: string;
    referenceDate?: Date;
    sendPush?: boolean;
    sendEmail?: boolean;
  }): Promise<{
    processedCount: number;
    createdNotifications: number;
    skippedQuietHours: number;
    skippedDuplicates: number;
    retriedDeliveries: number;
  }> {
    const now = options?.referenceDate ?? new Date();
    const dueReminders = await engagementRepository.listDueReminders(now, options?.userId);

    let processedCount = 0;
    let createdNotifications = 0;
    let skippedQuietHours = 0;
    let skippedDuplicates = 0;

    for (const r of dueReminders) {
      if (r.user.status === 'SUSPENDED') continue;
      processedCount += 1;

      const { dateKey } = getLocalClockInTimezone(now, r.timezone);
      const dedupeKeyPrefix = `REM:${r.id}:${dateKey}`;

      const dispatch = await this.dispatchNotification({
        userId: r.userId,
        recipientEmail: r.user.email,
        recipientName: r.user.profile?.fullName,
        category: mapReminderTypeToCategory(r.reminderType),
        title: r.title,
        body: r.message,
        deepLink: '/planner',
        reminderId: r.id,
        dedupeKeyPrefix,
        referenceDate: now,
        respectQuietHours: r.respectQuietHours,
        sendPush: options?.sendPush ?? true,
        sendEmail: options?.sendEmail ?? false,
      });

      if (dispatch.notification) createdNotifications += 1;
      if (dispatch.skippedReason === 'QUIET_HOURS_ACTIVE') {
        skippedQuietHours += 1;
        // Defer reminder by 30 minutes rather than discarding or spamming
        await engagementRepository.updateReminder(r.id, r.userId, {
          nextTriggerAt: new Date(now.getTime() + 30 * 60_000),
          lastDeliveryStatus: DeliveryStatus.SKIPPED_QUIET_HOURS,
        });
        continue;
      }
      if (dispatch.skippedReason === 'DUPLICATE_PREVENTED') {
        skippedDuplicates += 1;
      }

      let nextTriggerAt = new Date(r.nextTriggerAt);
      let isEnabled = r.isEnabled;
      if (r.frequency === ReminderFrequency.ONCE) {
        isEnabled = false;
      } else if (r.frequency === ReminderFrequency.DAILY) {
        nextTriggerAt = new Date(now.getTime() + 24 * 60 * 60_000);
      } else if (r.frequency === ReminderFrequency.WEEKLY) {
        nextTriggerAt = new Date(now.getTime() + 7 * 24 * 60 * 60_000);
      }

      await engagementRepository.updateReminder(r.id, r.userId, {
        lastTriggeredAt: now,
        dedupeWindowKey: dedupeKeyPrefix,
        nextTriggerAt,
        isEnabled,
        lastDeliveryStatus: dispatch.notification
          ? DeliveryStatus.DELIVERED
          : DeliveryStatus.SKIPPED_PREFERENCE,
      });
    }

    // Bridge Part 9 StudyReminder queue without duplicating reminder logic
    const studyReminders = await engagementRepository.listUnsentStudyReminders(
      now,
      options?.userId,
    );
    for (const sr of studyReminders) {
      const { dateKey } = getLocalClockInTimezone(now, sr.user.profile?.timezone ?? 'Asia/Kolkata');
      const res = await this.dispatchNotification({
        userId: sr.userId,
        recipientEmail: sr.user.email,
        recipientName: sr.user.profile?.fullName,
        category: NotificationCategory.STUDY_REMINDER,
        title: sr.title,
        body: sr.body,
        deepLink: '/planner',
        dedupeKeyPrefix: `STUDY_REM:${sr.id}:${dateKey}`,
        referenceDate: now,
        respectQuietHours: true,
        sendPush: options?.sendPush ?? true,
        sendEmail: options?.sendEmail ?? false,
      });
      if (res.skippedReason !== 'QUIET_HOURS_ACTIVE') {
        await engagementRepository.markStudyReminderSent(sr.id);
      }
    }

    // Retry transient failed deliveries cleanly up to maxAttempts
    let retriedDeliveries = 0;
    const dueRetries = await engagementRepository.listDueDeliveriesForRetry(now);
    for (const d of dueRetries) {
      if (d.attempts >= d.maxAttempts) continue;
      retriedDeliveries += 1;
      if (d.channel === DeliveryChannel.EMAIL && d.recipient && d.notification) {
        const res = await emailProvider.sendNotificationEmail({
          to: d.recipient,
          fullName: d.user.profile?.fullName ?? 'Learner',
          templateKey: mapCategoryToEmailTemplate(d.notification.category),
          title: d.notification.title,
          body: d.notification.body,
          actionUrl: d.notification.deepLink ?? '/notifications',
        });
        await engagementRepository.updateDelivery(d.id, {
          attempts: d.attempts + 1,
          status: res.delivered
            ? DeliveryStatus.SENT
            : d.attempts + 1 >= d.maxAttempts
              ? DeliveryStatus.FAILED
              : DeliveryStatus.FAILED,
          providerName: res.mode,
          providerMessageId: res.messageId ?? null,
          lastError: res.error ?? null,
          nextRetryAt:
            !res.delivered && d.attempts + 1 < d.maxAttempts
              ? new Date(now.getTime() + 30 * 60_000)
              : null,
          sentAt: res.delivered ? now : null,
        });
      }
    }

    return {
      processedCount,
      createdNotifications,
      skippedQuietHours,
      skippedDuplicates,
      retriedDeliveries,
    };
  }
}

export const notificationAndReminderService = new NotificationAndReminderService();
