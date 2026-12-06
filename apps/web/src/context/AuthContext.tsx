import {
  LearnerCategory,
  UserRole,
  UserStatus,
  type AuthResponse,
  type LoginRequest,
  type RegisterRequest,
  type UpdateProfileRequest,
  type User,
  type UserProfileSummary,
} from '@universal-ai-learning/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { getOrCreateWebDeviceId } from '../lib/deviceWorkspace';
import {
  loadStudyTracker,
  saveStudyTracker,
  type LocalLearnerProfile,
} from '../lib/localStudyTracker';
import { authApi } from '../services/api/auth.api';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearStoredAccessToken,
  getStoredAccessToken,
} from '../services/api/client';
import { profileApi } from '../services/api/profile.api';

interface AuthContextValue {
  user: User;
  profile: UserProfileSummary;
  deviceId: string;
  isLoading: boolean;
  isAuthenticated: boolean;
  isSignedInAccount: boolean;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: UpdateProfileRequest) => Promise<void>;
  setProfileState: (profile: UserProfileSummary | null) => void;
  loginWithAccount: (payload: LoginRequest) => Promise<AuthResponse>;
  registerAccount: (payload: RegisterRequest) => Promise<AuthResponse>;
  logoutAccount: (allDevices?: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function makeGuestUser(deviceId: string): User {
  const nowIso = new Date().toISOString();
  return {
    id: `dev_${deviceId}`,
    email: null,
    countryCode: null,
    mobileNumber: null,
    role: UserRole.STUDENT,
    status: UserStatus.ACTIVE,
    emailVerified: false,
    mobileVerified: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function toProfileSummary(deviceId: string, local: LocalLearnerProfile): UserProfileSummary {
  return {
    id: `local_${deviceId}`,
    userId: `dev_${deviceId}`,
    fullName: local.fullName,
    avatarUrl: null,
    preferredLanguage: local.preferredLanguage,
    learnerCategory: local.learnerCategory ?? LearnerCategory.COMPETITIVE,
    educationLevel: local.educationLevel,
    institution: local.institution,
    learningInterests: local.learningInterests,
    targetExamId: null,
    targetExamName: local.targetExamName,
    studyGoals: local.studyGoals,
    dailyStudyMinutes: local.dailyStudyMinutes,
    learningPreferences: local.learningPreferences,
    timezone: 'Asia/Kolkata',
    onboardingCompleted: true,
    bio: local.bio,
  };
}

function syncProfileToLocalCache(profile: UserProfileSummary): void {
  const cur = loadStudyTracker();
  saveStudyTracker({
    ...cur,
    profile: {
      ...cur.profile,
      fullName: profile.fullName,
      preferredLanguage: profile.preferredLanguage,
      learnerCategory: profile.learnerCategory,
      educationLevel: profile.educationLevel,
      institution: profile.institution,
      targetExamName: profile.targetExamName,
      studyGoals: profile.studyGoals,
      dailyStudyMinutes: profile.dailyStudyMinutes,
      learningInterests: profile.learningInterests,
      bio: profile.bio,
      learningPreferences: profile.learningPreferences,
    },
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [deviceId] = useState<string>(() => getOrCreateWebDeviceId());
  const [user, setUser] = useState<User>(() => makeGuestUser(deviceId));
  const [profile, setProfile] = useState<UserProfileSummary>(() =>
    toProfileSummary(deviceId, loadStudyTracker().profile),
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSignedInAccount, setIsSignedInAccount] = useState<boolean>(() =>
    Boolean(getStoredAccessToken()),
  );

  const refreshProfile = useCallback(async () => {
    try {
      const me = await profileApi.getMe();
      if (me?.user) {
        setUser(me.user);
        setIsSignedInAccount(Boolean(getStoredAccessToken() && (me.user.email || me.user.mobileNumber)));
      }
      if (me?.profile) {
        setProfile(me.profile);
        syncProfileToLocalCache(me.profile);
      }
    } catch {
      // Keep local workspace fallback if server is temporarily unreachable
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    function handleSessionExpired() {
      setIsSignedInAccount(false);
      setUser(makeGuestUser(deviceId));
      void refreshProfile();
    }
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, [deviceId, refreshProfile]);

  const applyAuthSuccess = useCallback((auth: AuthResponse) => {
    setUser(auth.user);
    setIsSignedInAccount(true);
    if (auth.profile) {
      setProfile(auth.profile);
      syncProfileToLocalCache(auth.profile);
    }
  }, []);

  const loginWithAccount = useCallback(
    async (payload: LoginRequest): Promise<AuthResponse> => {
      const res = await authApi.login(payload);
      applyAuthSuccess(res);
      return res;
    },
    [applyAuthSuccess],
  );

  const registerAccount = useCallback(
    async (payload: RegisterRequest): Promise<AuthResponse> => {
      const res = await authApi.register(payload);
      applyAuthSuccess(res);
      return res;
    },
    [applyAuthSuccess],
  );

  const logoutAccount = useCallback(
    async (allDevices = false): Promise<void> => {
      try {
        await authApi.logout(allDevices);
      } finally {
        clearStoredAccessToken();
        setIsSignedInAccount(false);
        setUser(makeGuestUser(deviceId));
        await refreshProfile();
      }
    },
    [deviceId, refreshProfile],
  );

  const updateProfile = useCallback(
    async (payload: UpdateProfileRequest) => {
      const cur = loadStudyTracker();
      const updatedLocal: LocalLearnerProfile = {
        ...cur.profile,
        fullName: payload.fullName ?? cur.profile.fullName,
        preferredLanguage: payload.preferredLanguage ?? cur.profile.preferredLanguage,
        learnerCategory:
          payload.learnerCategory !== undefined
            ? payload.learnerCategory
            : cur.profile.learnerCategory,
        educationLevel:
          payload.educationLevel !== undefined
            ? payload.educationLevel
            : cur.profile.educationLevel,
        institution:
          payload.institution !== undefined
            ? payload.institution
            : cur.profile.institution,
        targetExamName:
          payload.targetExamName !== undefined
            ? payload.targetExamName
            : cur.profile.targetExamName,
        studyGoals:
          payload.studyGoals !== undefined ? payload.studyGoals : cur.profile.studyGoals,
        dailyStudyMinutes: payload.dailyStudyMinutes ?? cur.profile.dailyStudyMinutes,
        learningInterests:
          payload.learningInterests ?? cur.profile.learningInterests,
        bio: payload.bio !== undefined ? payload.bio : cur.profile.bio,
        learningPreferences: {
          ...cur.profile.learningPreferences,
          ...(payload.learningPreferences ?? {}),
        },
      };

      saveStudyTracker({ ...cur, profile: updatedLocal });
      setProfile(toProfileSummary(deviceId, updatedLocal));

      try {
        const res = await profileApi.updateMe(payload);
        if (res?.profile) setProfile(res.profile);
      } catch {
        // Offline cache already saved locally
      }
    },
    [deviceId],
  );

  const setProfileState = useCallback((next: UserProfileSummary | null) => {
    if (next) setProfile(next);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        deviceId,
        isLoading,
        isAuthenticated: true,
        isSignedInAccount,
        refreshProfile,
        updateProfile,
        setProfileState,
        loginWithAccount,
        registerAccount,
        logoutAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
