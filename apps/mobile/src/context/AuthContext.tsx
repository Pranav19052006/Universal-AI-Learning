import {
  LearnerCategory,
  UserRole,
  UserStatus,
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
import { mobileApiRequest } from '../lib/apiClient';
import { getOrCreateMobileDeviceId } from '../lib/deviceWorkspace';
import { hydrateMobileStudyStore } from '../lib/localStudyTracker';

interface MobileAuthContextValue {
  user: User;
  profile: UserProfileSummary;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasSeenSplash: boolean;
  markSplashSeen: () => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: UpdateProfileRequest) => Promise<void>;
}

const NOW_ISO = new Date().toISOString();

const DEFAULT_USER: User = {
  id: 'local_mobile_guest',
  email: null,
  countryCode: null,
  mobileNumber: null,
  role: UserRole.STUDENT,
  status: UserStatus.ACTIVE,
  emailVerified: false,
  mobileVerified: false,
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
};

const DEFAULT_PROFILE: UserProfileSummary = {
  id: 'local_mobile_profile',
  userId: 'local_mobile_guest',
  fullName: 'Student Learner',
  avatarUrl: null,
  preferredLanguage: 'English',
  learnerCategory: LearnerCategory.COMPETITIVE,
  educationLevel: null,
  institution: null,
  learningInterests: [],
  targetExamId: null,
  targetExamName: null,
  studyGoals: null,
  dailyStudyMinutes: 90,
  learningPreferences: {
    preferredPace: 'BALANCED',
    preferredMode: 'MIXED',
    dailyReminderEnabled: true,
    targetCompletionDate: null,
  },
  timezone: 'Asia/Kolkata',
  onboardingCompleted: true,
  bio: null,
};

const AuthContext = createContext<MobileAuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>(DEFAULT_USER);
  const [profile, setProfile] = useState<UserProfileSummary>(DEFAULT_PROFILE);
  const [hasSeenSplash, setHasSeenSplash] = useState(false);

  const markSplashSeen = useCallback(() => {
    setHasSeenSplash(true);
  }, []);

  const refreshProfile = useCallback(async (): Promise<void> => {
    try {
      const data = await mobileApiRequest<{
        user: User;
        profile: UserProfileSummary | null;
      }>('/users/me', { method: 'GET' });
      if (data.user) setUser(data.user);
      if (data.profile) setProfile(data.profile);
    } catch {
      // Keep local guest defaults when offline
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await getOrCreateMobileDeviceId();
      await hydrateMobileStudyStore();
      await refreshProfile();
    })();
  }, [refreshProfile]);

  const updateProfile = useCallback(
    async (payload: UpdateProfileRequest): Promise<void> => {
      setProfile((prev) => ({
        ...prev,
        ...(payload.fullName !== undefined ? { fullName: payload.fullName } : {}),
        ...(payload.preferredLanguage !== undefined
          ? { preferredLanguage: payload.preferredLanguage }
          : {}),
        ...(payload.learnerCategory !== undefined
          ? { learnerCategory: payload.learnerCategory }
          : {}),
        ...(payload.educationLevel !== undefined
          ? { educationLevel: payload.educationLevel }
          : {}),
        ...(payload.institution !== undefined
          ? { institution: payload.institution }
          : {}),
        ...(payload.learningInterests !== undefined
          ? { learningInterests: payload.learningInterests }
          : {}),
        ...(payload.targetExamName !== undefined
          ? { targetExamName: payload.targetExamName }
          : {}),
        ...(payload.studyGoals !== undefined
          ? { studyGoals: payload.studyGoals }
          : {}),
        ...(payload.dailyStudyMinutes !== undefined
          ? { dailyStudyMinutes: payload.dailyStudyMinutes }
          : {}),
        ...(payload.bio !== undefined ? { bio: payload.bio } : {}),
      }));

      try {
        const data = await mobileApiRequest<{
          user: User;
          profile: UserProfileSummary | null;
        }>('/users/me', {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (data.user) setUser(data.user);
        if (data.profile) setProfile(data.profile);
      } catch {
        // Local state already updated even if server is offline
      }
    },
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isLoading: false,
        isAuthenticated: true,
        hasSeenSplash,
        markSplashSeen,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useMobileAuth(): MobileAuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useMobileAuth must be used inside AuthProvider');
  }
  return ctx;
}
