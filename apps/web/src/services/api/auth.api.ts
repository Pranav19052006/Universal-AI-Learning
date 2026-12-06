import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
} from '@universal-ai-learning/shared';
import {
  apiRequest,
  clearStoredAccessToken,
  setStoredAccessToken,
} from './client';

export const authApi = {
  async register(payload: RegisterRequest): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...payload, platform: 'WEB' }),
    });
    if (data.tokens?.accessToken) {
      setStoredAccessToken(data.tokens.accessToken);
    }
    return data;
  },

  async login(payload: LoginRequest): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ ...payload, platform: 'WEB' }),
    });
    if (data.tokens?.accessToken) {
      setStoredAccessToken(data.tokens.accessToken);
    }
    return data;
  },

  async refresh(): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (data.tokens?.accessToken) {
      setStoredAccessToken(data.tokens.accessToken);
    }
    return data;
  },

  async logout(allDevices = false): Promise<{ message: string }> {
    try {
      return await apiRequest<{ message: string }>('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ allDevices }),
      });
    } finally {
      clearStoredAccessToken();
    }
  },

  verifyEmail(token: string) {
    return apiRequest<{ verified: boolean; message: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  resendEmailVerification(email?: string) {
    return apiRequest<{ sent: boolean; message: string }>(
      '/auth/resend-email-verification',
      {
        method: 'POST',
        body: JSON.stringify(email ? { email } : {}),
      },
    );
  },

  sendOtp(payload: { countryCode?: string; mobileNumber?: string }) {
    return apiRequest<{ sent: boolean; mode: string; devOtpPreview?: string }>(
      '/auth/send-otp',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  verifyOtp(payload: { otp: string; countryCode?: string; mobileNumber?: string }) {
    return apiRequest<{ verified: boolean; message: string }>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  forgotPassword(email: string) {
    return apiRequest<{ message: string; devResetToken?: string }>(
      '/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
    );
  },

  resetPassword(payload: { token: string; newPassword: string }) {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
