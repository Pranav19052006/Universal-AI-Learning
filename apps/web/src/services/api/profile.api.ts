import type {
  NotificationDTO,
  UpdateProfileRequest,
  User,
  UserProfileSummary,
  UserSettingsDTO,
} from '@universal-ai-learning/shared';
import { apiRequest, uploadWithProgress } from './client';

export const profileApi = {
  getMe: () => apiRequest<{ user: User; profile: UserProfileSummary }>('/users/me'),

  updateMe: (payload: UpdateProfileRequest) =>
    apiRequest<{ user: User; profile: UserProfileSummary }>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  uploadAvatar: (file: File, onProgress: (pct: number) => void = () => {}) => {
    const fd = new FormData();
    fd.append('image', file);
    return uploadWithProgress<{ avatarUrl: string; profile: UserProfileSummary }>(
      '/users/me/profile-image',
      fd,
      onProgress,
    );
  },

  getSettings: () => apiRequest<UserSettingsDTO>('/users/me/settings'),

  updateSettings: (payload: Partial<UserSettingsDTO>) =>
    apiRequest<UserSettingsDTO>('/users/me/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getDashboardSummary: () => apiRequest<Record<string, unknown>>('/users/me/dashboard'),

  getNotifications: () => apiRequest<NotificationDTO[]>('/users/me/notifications'),
};
