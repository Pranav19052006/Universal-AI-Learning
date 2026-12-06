import crypto from 'node:crypto';
import { AuditStatus, ClientPlatform, OtpPurpose } from '@prisma/client';
import {
  LearnerCategory,
  UserRole,
  UserStatus,
  type AuthResponse,
  type LearningPreferences,
  type User,
  type UserProfileSummary,
} from '@universal-ai-learning/shared';
import { env } from '../config/env';
import {
  authRepository,
  type UserWithRelations,
} from '../repositories/auth.repository';
import { AppError } from '../utils/AppError';
import {
  generateNumericOtp,
  generateOpaqueToken,
  hashPassword,
  parseDurationToSeconds,
  sha256Hex,
  signAccessToken,
  verifyPassword,
} from '../utils/crypto';
import { emailProvider } from './notifications/emailProvider';
import { smsProvider } from './notifications/smsProvider';

const EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

const DEFAULT_PREFS: LearningPreferences = {
  preferredPace: 'BALANCED',
  preferredMode: 'MIXED',
  dailyReminderEnabled: true,
};

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

export function mapUserDto(record: UserWithRelations): User {
  return {
    id: record.id,
    email: record.email,
    mobileNumber: record.mobileNumber,
    countryCode: record.countryCode,
    role: record.role.code as UserRole,
    status: record.status as UserStatus,
    emailVerified: Boolean(record.emailVerifiedAt),
    mobileVerified: Boolean(record.mobileVerifiedAt),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function mapProfileDto(
  record: UserWithRelations,
): UserProfileSummary | null {
  const profile = record.profile;
  if (!profile) return null;

  const rawInterests = Array.isArray(profile.learningInterestsJson)
    ? profile.learningInterestsJson.filter(
        (item): item is string => typeof item === 'string',
      )
    : [];

  const rawPrefs =
    profile.learningPreferencesJson &&
    typeof profile.learningPreferencesJson === 'object' &&
    !Array.isArray(profile.learningPreferencesJson)
      ? (profile.learningPreferencesJson as Partial<LearningPreferences>)
      : {};

  return {
    id: profile.id,
    userId: profile.userId,
    fullName: profile.fullName,
    avatarUrl: profile.avatarUrl,
    preferredLanguage: profile.preferredLanguage,
    educationLevel: profile.educationLevel,
    institution: profile.institution,
    learningInterests: rawInterests,
    learnerCategory: (profile.learnerCategory as LearnerCategory | null) ?? null,
    targetExamId: profile.targetExamId,
    targetExamName: profile.targetExamName,
    studyGoals: profile.studyGoals,
    dailyStudyMinutes: profile.dailyStudyMinutes,
    learningPreferences: {
      preferredPace: rawPrefs.preferredPace ?? DEFAULT_PREFS.preferredPace,
      preferredMode: rawPrefs.preferredMode ?? DEFAULT_PREFS.preferredMode,
      dailyReminderEnabled:
        rawPrefs.dailyReminderEnabled ?? DEFAULT_PREFS.dailyReminderEnabled,
    },
    timezone: profile.timezone,
    bio: profile.bio,
    onboardingCompleted: profile.onboardingCompleted,
  };
}

export class AuthService {
  private async issueSessionTokens(params: {
    user: UserWithRelations;
    platform: ClientPlatform;
    deviceName?: string;
    meta: RequestMeta;
    familyId?: string;
    replaceSessionId?: string;
  }): Promise<{
    accessToken: string;
    expiresInSeconds: number;
    refreshToken: string;
    refreshExpiresAt: Date;
  }> {
    const { token: accessToken, expiresInSeconds } = signAccessToken(
      params.user.id,
      params.user.role.code as UserRole,
    );

    const refreshToken = generateOpaqueToken(40);
    const refreshTokenHash = sha256Hex(refreshToken);
    const refreshTtlSeconds = parseDurationToSeconds(env.jwtRefreshExpiresIn);
    const refreshExpiresAt = new Date(Date.now() + refreshTtlSeconds * 1000);
    const familyId = params.familyId ?? crypto.randomUUID();

    if (params.replaceSessionId) {
      await authRepository.rotateSession({
        oldSessionId: params.replaceSessionId,
        userId: params.user.id,
        familyId,
        newRefreshTokenHash: refreshTokenHash,
        platform: params.platform,
        deviceName: params.deviceName,
        ipAddress: params.meta.ipAddress,
        userAgent: params.meta.userAgent,
        expiresAt: refreshExpiresAt,
      });
    } else {
      await authRepository.createSession({
        userId: params.user.id,
        familyId,
        refreshTokenHash,
        platform: params.platform,
        deviceName: params.deviceName,
        ipAddress: params.meta.ipAddress,
        userAgent: params.meta.userAgent,
        expiresAt: refreshExpiresAt,
      });
    }

    return {
      accessToken,
      expiresInSeconds,
      refreshToken,
      refreshExpiresAt,
    };
  }

  async register(
    input: {
      fullName: string;
      email: string;
      countryCode: string;
      mobileNumber: string;
      password: string;
      platform: 'WEB' | 'ANDROID';
      deviceName?: string;
    },
    meta: RequestMeta,
  ): Promise<{ auth: AuthResponse; refreshToken: string; refreshExpiresAt: Date }> {
    const normalizedMobile = `${input.countryCode}${input.mobileNumber}`;

    const [existingEmail, existingMobile] = await Promise.all([
      authRepository.findUserByEmail(input.email),
      authRepository.findUserByMobile(normalizedMobile),
    ]);

    if (existingEmail) {
      await authRepository.recordAuditEvent({
        action: 'REGISTER_DUPLICATE_EMAIL',
        resourceType: 'USER',
        status: AuditStatus.FAILURE,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new AppError(
        409,
        'CONFLICT',
        'An account with this email address already exists',
        [{ field: 'email', issue: 'Email already registered' }],
      );
    }

    if (existingMobile) {
      await authRepository.recordAuditEvent({
        action: 'REGISTER_DUPLICATE_MOBILE',
        resourceType: 'USER',
        status: AuditStatus.FAILURE,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new AppError(
        409,
        'CONFLICT',
        'An account with this mobile number already exists',
        [{ field: 'mobileNumber', issue: 'Mobile number already registered' }],
      );
    }

    const studentRole = await authRepository.ensureStudentRole();
    const passwordHash = await hashPassword(input.password);

    const user = await authRepository.createUserWithProfile({
      email: input.email,
      countryCode: input.countryCode,
      mobileNumber: normalizedMobile,
      passwordHash,
      fullName: input.fullName,
      roleId: studentRole.id,
    });

    // Issue Email Verification Token & Mobile OTP
    const rawEmailToken = generateOpaqueToken(32);
    await authRepository.createEmailVerificationToken({
      userId: user.id,
      email: input.email,
      tokenHash: sha256Hex(rawEmailToken),
      expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
    });

    const rawOtp = generateNumericOtp(6);
    await authRepository.createOtpRecord({
      userId: user.id,
      mobileNumber: normalizedMobile,
      purpose: OtpPurpose.MOBILE_VERIFY,
      codeHash: sha256Hex(rawOtp),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    const [emailResult, smsResult] = await Promise.all([
      emailProvider.sendVerificationEmail(
        input.email,
        input.fullName,
        rawEmailToken,
      ),
      smsProvider.sendOtp(normalizedMobile, rawOtp),
    ]);

    const platform =
      input.platform === 'ANDROID'
        ? ClientPlatform.ANDROID
        : ClientPlatform.WEB;

    const tokens = await this.issueSessionTokens({
      user,
      platform,
      deviceName: input.deviceName,
      meta,
    });

    await authRepository.recordAuditEvent({
      userId: user.id,
      action: 'REGISTER_SUCCESS',
      resourceType: 'USER',
      resourceId: user.id,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { platform: input.platform },
    });

    const profile = mapProfileDto(user);

    return {
      refreshToken: tokens.refreshToken,
      refreshExpiresAt: tokens.refreshExpiresAt,
      auth: {
        user: mapUserDto(user),
        profile,
        tokens: {
          accessToken: tokens.accessToken,
          expiresInSeconds: tokens.expiresInSeconds,
          ...(platform === ClientPlatform.ANDROID
            ? { refreshToken: tokens.refreshToken }
            : {}),
        },
        requiresEmailVerification: true,
        requiresMobileVerification: true,
        redirectTo: profile?.onboardingCompleted ? 'DASHBOARD' : 'ONBOARDING',
        verificationNotice: {
          emailMode: emailResult.mode,
          smsMode: smsResult.mode,
          ...(emailResult.devTokenPreview
            ? { devEmailToken: emailResult.devTokenPreview }
            : {}),
          ...(smsResult.devOtpPreview
            ? { devMobileOtp: smsResult.devOtpPreview }
            : {}),
        },
      },
    };
  }

  async login(
    input: {
      identifier: string;
      password: string;
      platform: 'WEB' | 'ANDROID';
      deviceName?: string;
    },
    meta: RequestMeta,
  ): Promise<{ auth: AuthResponse; refreshToken: string; refreshExpiresAt: Date }> {
    const user = await authRepository.findUserByIdentifier(input.identifier);

    if (!user || user.deletedAt || !user.passwordHash) {
      await authRepository.recordAuditEvent({
        action: 'LOGIN_FAILURE',
        resourceType: 'USER_SESSION',
        status: AuditStatus.FAILURE,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email/mobile or password');
    }

    const passwordMatches = await verifyPassword(
      input.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      await authRepository.recordAuditEvent({
        userId: user.id,
        action: 'LOGIN_FAILURE',
        resourceType: 'USER_SESSION',
        status: AuditStatus.FAILURE,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email/mobile or password');
    }

    if (user.status === 'SUSPENDED') {
      await authRepository.recordAuditEvent({
        userId: user.id,
        action: 'LOGIN_BLOCKED_SUSPENDED',
        resourceType: 'USER',
        resourceId: user.id,
        status: AuditStatus.FAILURE,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new AppError(
        403,
        'FORBIDDEN',
        'Your account is suspended. Please contact an administrator.',
      );
    }

    await authRepository.updateLastLogin(user.id);

    const platform =
      input.platform === 'ANDROID'
        ? ClientPlatform.ANDROID
        : ClientPlatform.WEB;

    const tokens = await this.issueSessionTokens({
      user,
      platform,
      deviceName: input.deviceName,
      meta,
    });

    await authRepository.recordAuditEvent({
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      resourceType: 'USER_SESSION',
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { platform: input.platform },
    });

    const profile = mapProfileDto(user);

    return {
      refreshToken: tokens.refreshToken,
      refreshExpiresAt: tokens.refreshExpiresAt,
      auth: {
        user: mapUserDto(user),
        profile,
        tokens: {
          accessToken: tokens.accessToken,
          expiresInSeconds: tokens.expiresInSeconds,
          ...(platform === ClientPlatform.ANDROID
            ? { refreshToken: tokens.refreshToken }
            : {}),
        },
        requiresEmailVerification: !user.emailVerifiedAt,
        requiresMobileVerification: !user.mobileVerifiedAt,
        redirectTo: profile?.onboardingCompleted ? 'DASHBOARD' : 'ONBOARDING',
      },
    };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    meta: RequestMeta,
  ): Promise<{ auth: AuthResponse; refreshToken: string; refreshExpiresAt: Date }> {
    if (!rawRefreshToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Refresh token is missing');
    }

    const tokenHash = sha256Hex(rawRefreshToken);
    const session = await authRepository.findSessionByTokenHash(tokenHash);

    if (!session) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid refresh session');
    }

    // Reuse detection: if a previously rotated/revoked token is replayed, revoke entire family!
    if (session.revokedAt) {
      await authRepository.revokeSessionFamily(session.familyId);
      await authRepository.recordAuditEvent({
        userId: session.userId,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        resourceType: 'USER_SESSION',
        resourceId: session.id,
        status: AuditStatus.FAILURE,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new AppError(
        401,
        'UNAUTHORIZED',
        'Session security violation detected. Please sign in again.',
      );
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await authRepository.revokeSessionById(session.id);
      throw new AppError(401, 'UNAUTHORIZED', 'Refresh session has expired');
    }

    const user = await authRepository.findUserById(session.userId);
    if (!user || user.deletedAt || user.status === 'SUSPENDED') {
      await authRepository.revokeSessionFamily(session.familyId);
      throw new AppError(401, 'UNAUTHORIZED', 'Account is unavailable');
    }

    const tokens = await this.issueSessionTokens({
      user,
      platform: session.platform,
      deviceName: session.deviceName ?? undefined,
      meta,
      familyId: session.familyId,
      replaceSessionId: session.id,
    });

    await authRepository.recordAuditEvent({
      userId: user.id,
      action: 'TOKEN_REFRESH',
      resourceType: 'USER_SESSION',
      resourceId: session.id,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const profile = mapProfileDto(user);

    return {
      refreshToken: tokens.refreshToken,
      refreshExpiresAt: tokens.refreshExpiresAt,
      auth: {
        user: mapUserDto(user),
        profile,
        tokens: {
          accessToken: tokens.accessToken,
          expiresInSeconds: tokens.expiresInSeconds,
          ...(session.platform === ClientPlatform.ANDROID
            ? { refreshToken: tokens.refreshToken }
            : {}),
        },
        requiresEmailVerification: !user.emailVerifiedAt,
        requiresMobileVerification: !user.mobileVerifiedAt,
        redirectTo: profile?.onboardingCompleted ? 'DASHBOARD' : 'ONBOARDING',
      },
    };
  }

  async logout(
    params: {
      rawRefreshToken?: string;
      userId?: string;
      allDevices?: boolean;
    },
    meta: RequestMeta,
  ): Promise<void> {
    if (params.allDevices && params.userId) {
      await authRepository.revokeAllUserSessions(params.userId);
      await authRepository.recordAuditEvent({
        userId: params.userId,
        action: 'LOGOUT_ALL_DEVICES',
        resourceType: 'USER_SESSION',
        status: AuditStatus.SUCCESS,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return;
    }

    if (params.rawRefreshToken) {
      const session = await authRepository.findSessionByTokenHash(
        sha256Hex(params.rawRefreshToken),
      );
      if (session) {
        await authRepository.revokeSessionById(session.id);
        await authRepository.recordAuditEvent({
          userId: session.userId,
          action: 'LOGOUT',
          resourceType: 'USER_SESSION',
          resourceId: session.id,
          status: AuditStatus.SUCCESS,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
      }
    }
  }

  async verifyEmail(token: string, meta: RequestMeta): Promise<{ message: string }> {
    const record = await authRepository.findEmailVerificationByHash(
      sha256Hex(token),
    );

    if (!record || record.consumedAt) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Verification token is invalid or has already been used',
      );
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Verification token has expired. Please request a new verification email.',
      );
    }

    await authRepository.markEmailVerified(record.id, record.userId);
    await authRepository.recordAuditEvent({
      userId: record.userId,
      action: 'EMAIL_VERIFIED',
      resourceType: 'USER',
      resourceId: record.userId,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: 'Email address verified successfully.' };
  }

  async resendEmailVerification(
    params: { userId?: string; email?: string },
    meta: RequestMeta,
  ): Promise<{
    message: string;
    emailMode?: 'smtp' | 'dev_console_only';
    devEmailToken?: string;
  }> {
    const user = params.userId
      ? await authRepository.findUserById(params.userId)
      : params.email
        ? await authRepository.findUserByEmail(params.email)
        : null;

    // Consistent non-enumerating response when unauthenticated email lookup misses
    if (!user || !user.email) {
      return {
        message:
          'If an unverified account exists for that email, a verification message has been prepared.',
      };
    }

    if (user.emailVerifiedAt) {
      return { message: 'Email address is already verified.' };
    }

    const latest = await authRepository.getLatestEmailVerificationToken(user.id);
    if (
      latest &&
      Date.now() - latest.lastSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      const waitSeconds = Math.ceil(
        (RESEND_COOLDOWN_MS - (Date.now() - latest.lastSentAt.getTime())) / 1000,
      );
      throw new AppError(
        429,
        'RATE_LIMITED',
        `Please wait ${waitSeconds}s before requesting another verification email.`,
      );
    }

    const rawToken = generateOpaqueToken(32);
    await authRepository.createEmailVerificationToken({
      userId: user.id,
      email: user.email,
      tokenHash: sha256Hex(rawToken),
      expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
    });

    const emailResult = await emailProvider.sendVerificationEmail(
      user.email,
      user.profile?.fullName ?? 'Learner',
      rawToken,
    );

    await authRepository.recordAuditEvent({
      userId: user.id,
      action: 'EMAIL_VERIFICATION_RESENT',
      resourceType: 'VERIFICATION_TOKEN',
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message:
        emailResult.mode === 'smtp'
          ? 'Verification email sent.'
          : 'Development mode: SMTP not configured; verification token generated locally.',
      emailMode: emailResult.mode,
      ...(emailResult.devTokenPreview
        ? { devEmailToken: emailResult.devTokenPreview }
        : {}),
    };
  }

  async sendMobileOtp(
    params: { userId?: string; countryCode?: string; mobileNumber?: string },
    meta: RequestMeta,
  ): Promise<{
    message: string;
    smsMode?: 'provider' | 'dev_console_only';
    devMobileOtp?: string;
  }> {
    let user = params.userId
      ? await authRepository.findUserById(params.userId)
      : null;

    if (!user && params.countryCode && params.mobileNumber) {
      user = await authRepository.findUserByMobile(
        `${params.countryCode}${params.mobileNumber}`,
      );
    }

    if (!user || !user.mobileNumber) {
      return {
        message:
          'If an account exists for that mobile number, an OTP has been generated.',
      };
    }

    const latest = await authRepository.getLatestOtpRecord(
      user.id,
      OtpPurpose.MOBILE_VERIFY,
    );
    if (
      latest &&
      Date.now() - latest.lastSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      const waitSeconds = Math.ceil(
        (RESEND_COOLDOWN_MS - (Date.now() - latest.lastSentAt.getTime())) / 1000,
      );
      throw new AppError(
        429,
        'RATE_LIMITED',
        `Please wait ${waitSeconds}s before requesting a new OTP.`,
      );
    }

    const rawOtp = generateNumericOtp(6);
    await authRepository.createOtpRecord({
      userId: user.id,
      mobileNumber: user.mobileNumber,
      purpose: OtpPurpose.MOBILE_VERIFY,
      codeHash: sha256Hex(rawOtp),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    const smsResult = await smsProvider.sendOtp(user.mobileNumber, rawOtp);

    await authRepository.recordAuditEvent({
      userId: user.id,
      action: 'MOBILE_OTP_SENT',
      resourceType: 'OTP_RECORD',
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message:
        smsResult.mode === 'provider'
          ? 'OTP sent to your mobile number.'
          : 'Development mode: SMS provider not configured; OTP generated locally.',
      smsMode: smsResult.mode,
      ...(smsResult.devOtpPreview
        ? { devMobileOtp: smsResult.devOtpPreview }
        : {}),
    };
  }

  async verifyMobileOtp(
    params: {
      otp: string;
      userId?: string;
      countryCode?: string;
      mobileNumber?: string;
    },
    meta: RequestMeta,
  ): Promise<{ message: string }> {
    let user = params.userId
      ? await authRepository.findUserById(params.userId)
      : null;

    if (!user && params.countryCode && params.mobileNumber) {
      user = await authRepository.findUserByMobile(
        `${params.countryCode}${params.mobileNumber}`,
      );
    }

    if (!user) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid OTP or account');
    }

    const record = await authRepository.getLatestOtpRecord(
      user.id,
      OtpPurpose.MOBILE_VERIFY,
    );

    if (!record || record.consumedAt) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'No active OTP found. Please request a new OTP.',
      );
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'OTP has expired. Please request a new OTP.',
      );
    }

    if (record.attempts >= record.maxAttempts) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Maximum OTP attempts exceeded. Please request a new OTP.',
      );
    }

    if (sha256Hex(params.otp) !== record.codeHash) {
      const updatedAttempts = await authRepository.incrementOtpAttempts(record.id);
      await authRepository.recordAuditEvent({
        userId: user.id,
        action: 'MOBILE_OTP_FAILED',
        resourceType: 'OTP_RECORD',
        resourceId: record.id,
        status: AuditStatus.FAILURE,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      const remaining = Math.max(0, record.maxAttempts - updatedAttempts);
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        remaining > 0
          ? `Invalid OTP code. ${remaining} attempt(s) remaining.`
          : 'Invalid OTP code. Maximum attempts exceeded; please request a new OTP.',
      );
    }

    await authRepository.consumeOtpAndVerifyMobile(record.id, user.id);
    await authRepository.recordAuditEvent({
      userId: user.id,
      action: 'MOBILE_VERIFIED',
      resourceType: 'USER',
      resourceId: user.id,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: 'Mobile number verified successfully.' };
  }

  async forgotPassword(
    email: string,
    meta: RequestMeta,
  ): Promise<{
    message: string;
    emailMode?: 'smtp' | 'dev_console_only';
    devResetToken?: string;
  }> {
    // Always return consistent message to prevent account enumeration
    const genericMessage =
      'If an account exists for that email address, password reset instructions have been issued.';

    const user = await authRepository.findUserByEmail(email);
    if (!user || user.deletedAt || !user.email) {
      await authRepository.recordAuditEvent({
        action: 'PASSWORD_RESET_REQUEST_UNKNOWN_EMAIL',
        resourceType: 'PASSWORD_RESET_TOKEN',
        status: AuditStatus.FAILURE,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return { message: genericMessage };
    }

    const rawResetToken = generateOpaqueToken(32);
    await authRepository.createPasswordResetToken({
      userId: user.id,
      tokenHash: sha256Hex(rawResetToken),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    });

    const emailResult = await emailProvider.sendPasswordResetEmail(
      user.email,
      user.profile?.fullName ?? 'Learner',
      rawResetToken,
    );

    await authRepository.recordAuditEvent({
      userId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      resourceType: 'PASSWORD_RESET_TOKEN',
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message: genericMessage,
      emailMode: emailResult.mode,
      ...(emailResult.devTokenPreview
        ? { devResetToken: emailResult.devTokenPreview }
        : {}),
    };
  }

  async resetPassword(
    input: { token: string; newPassword: string },
    meta: RequestMeta,
  ): Promise<{ message: string }> {
    const record = await authRepository.findPasswordResetTokenByHash(
      sha256Hex(input.token),
    );

    if (!record || record.consumedAt) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Password reset token is invalid or has already been used',
      );
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Password reset token has expired. Please request a new reset link.',
      );
    }

    const newPasswordHash = await hashPassword(input.newPassword);
    await authRepository.consumePasswordResetAndRevokeSessions({
      resetTokenId: record.id,
      userId: record.userId,
      newPasswordHash,
    });

    await authRepository.recordAuditEvent({
      userId: record.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      resourceType: 'USER',
      resourceId: record.userId,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      message:
        'Password reset successful. All existing sessions have been signed out for your security.',
    };
  }
}

export const authService = new AuthService();
