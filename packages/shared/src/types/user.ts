export enum UserRole {
  STUDENT = 'STUDENT',
  EDUCATOR = 'EDUCATOR',
  MODERATOR = 'MODERATOR',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum UserStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum LearnerCategory {
  SCHOOL = 'SCHOOL',
  COLLEGE = 'COLLEGE',
  COMPETITIVE = 'COMPETITIVE',
  PROFESSIONAL = 'PROFESSIONAL',
}

export interface LearningPreferences {
  preferredPace: 'RELAXED' | 'BALANCED' | 'INTENSIVE';
  preferredMode: 'CONCEPT_FIRST' | 'PRACTICE_FIRST' | 'MIXED';
  dailyReminderEnabled: boolean;
  targetCompletionDate?: string | null;
}

export interface User {
  id: string;
  email: string | null;
  mobileNumber: string | null;
  countryCode: string | null;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  mobileVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfileSummary {
  id: string;
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  preferredLanguage: string;
  educationLevel: string | null;
  institution: string | null;
  learningInterests: string[];
  learnerCategory: LearnerCategory | null;
  targetExamId: string | null;
  targetExamName: string | null;
  studyGoals: string | null;
  dailyStudyMinutes: number;
  learningPreferences: LearningPreferences;
  timezone: string;
  bio: string | null;
  onboardingCompleted: boolean;
}
