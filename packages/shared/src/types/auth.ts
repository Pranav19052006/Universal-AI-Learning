import type { LearnerCategory, LearningPreferences, User, UserProfileSummary } from './user';

export type ClientPlatform = 'WEB' | 'ANDROID';

export interface RegisterRequest {
  fullName: string;
  email: string;
  countryCode: string;
  mobileNumber: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
  platform?: ClientPlatform;
}

export interface LoginRequest {
  identifier: string; // email or E.164 / local+country mobile number
  password: string;
  platform?: ClientPlatform;
  deviceName?: string;
}

export interface AuthTokens {
  accessToken: string;
  expiresInSeconds: number;
  /**
   * Returned in JSON body for Android SecureStore persistence.
   * Web clients receive refresh tokens strictly in HttpOnly cookies.
   */
  refreshToken?: string;
}

export interface AuthResponse {
  user: User;
  profile: UserProfileSummary | null;
  tokens: AuthTokens;
  requiresEmailVerification: boolean;
  requiresMobileVerification: boolean;
  redirectTo: 'ONBOARDING' | 'DASHBOARD';
  verificationNotice?: {
    emailMode?: 'smtp' | 'dev_console_only';
    smsMode?: 'provider' | 'dev_console_only';
    devEmailToken?: string;
    devMobileOtp?: string;
  };
}

export interface UpdateProfileRequest {
  fullName?: string;
  preferredLanguage?: string;
  educationLevel?: string | null;
  institution?: string | null;
  learningInterests?: string[];
  learnerCategory?: LearnerCategory | null;
  targetExamId?: string | null;
  targetExamName?: string | null;
  studyGoals?: string | null;
  dailyStudyMinutes?: number;
  learningPreferences?: Partial<LearningPreferences>;
  timezone?: string;
  bio?: string | null;
  onboardingCompleted?: boolean;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export const PASSWORD_POLICY = {
  minLength: 8,
  maxLength: 72,
  rulesDescription:
    'Minimum 8 characters with uppercase, lowercase, number, and special character.',
} as const;
