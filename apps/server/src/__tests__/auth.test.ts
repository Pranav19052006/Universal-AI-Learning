import crypto from 'node:crypto';
import { AccountStatus, RoleCode } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import {
  studyTrackerRepository,
  type StudyTrackerSnapshot,
} from '../repositories/studyTracker.repository';
import { userRepository } from '../repositories/user.repository';
import { signAccessToken } from '../utils/crypto';

function createWorkspaceStore() {
  const users = new Map<string, UserWithRelations>();
  const studentRole = {
    id: 'role_student',
    code: RoleCode.STUDENT,
    name: 'Student',
    description: null,
    permissionsJson: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function makeWorkspaceUser(userId: string): UserWithRelations {
    const now = new Date();
    const user: UserWithRelations = {
      id: userId,
      email: null,
      countryCode: null,
      mobileNumber: null,
      passwordHash: null,
      roleId: 'role_student',
      status: AccountStatus.ACTIVE,
      acceptedTermsAt: now,
      emailVerifiedAt: null,
      mobileVerifiedAt: null,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      role: studentRole,
      profile: {
        id: `prof_${crypto.randomUUID()}`,
        userId,
        fullName: 'Guest Learner',
        avatarUrl: null,
        preferredLanguage: 'English',
        educationLevel: null,
        institution: null,
        learningInterestsJson: [],
        learnerCategory: null,
        targetExamId: null,
        targetExamName: null,
        studyGoals: null,
        dailyStudyMinutes: 90,
        learningPreferencesJson: {},
        onboardingCompleted: true,
        bio: null,
        createdAt: now,
        updatedAt: now,
      },
      settings: {
        id: `set_${crypto.randomUUID()}`,
        userId,
        reducedMotion: false,
        themePreference: 'royal_navy',
        activeAiProvider: 'gemini',
        activeAiModel: null,
        emailNotifications: false,
        pushNotifications: false,
        studyReminders: true,
        quietHoursStart: null,
        quietHoursEnd: null,
        createdAt: now,
        updatedAt: now,
      },
    };
    users.set(userId, user);
    return user;
  }

  vi.spyOn(authRepository, 'ensureDeviceWorkspaceUser').mockImplementation(
    async (workspaceUserId) => {
      return users.get(workspaceUserId) ?? makeWorkspaceUser(workspaceUserId);
    },
  );
  vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id) => {
    return users.get(id) ?? null;
  });
  vi.spyOn(userRepository, 'findById').mockImplementation(async (id) => {
    return users.get(id) ?? makeWorkspaceUser(id);
  });
  vi.spyOn(userRepository, 'updateProfile').mockImplementation(
    async (userId, data, mergedPrefs) => {
      const user = users.get(userId) ?? makeWorkspaceUser(userId);
      const p = user.profile!;
      if (data.fullName !== undefined) p.fullName = data.fullName;
      if (data.preferredLanguage !== undefined)
        p.preferredLanguage = data.preferredLanguage;
      if (data.institution !== undefined) p.institution = data.institution;
      if (data.targetExamName !== undefined) p.targetExamName = data.targetExamName;
      if (mergedPrefs !== undefined) p.learningPreferencesJson = mergedPrefs;
      return user;
    },
  );

  return { users };
}

describe('Dual-Mode Auth, Device Workspaces, Privacy Isolation & Admin RBAC', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('mounts /api/v1/auth endpoints for validation, registration, login, refresh, logout, and forgot-password', async () => {
    createWorkspaceStore();
    const app = createApp();

    const badLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'not-valid', password: '' });
    expect(badLoginRes.status).toBe(400);

    const badRegisterRes = await request(app).post('/api/v1/auth/register').send({});
    expect(badRegisterRes.status).toBe(400);

    const missingRefreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({});
    expect(missingRefreshRes.status).toBe(401);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({});
    expect(logoutRes.status).toBe(200);
  });

  it('isolates student workspaces per X-Device-Id and never shares an anonymous identity', async () => {
    const store = createWorkspaceStore();
    const app = createApp();

    const deviceA = 'device_alpha_workspace_0001';
    const deviceB = 'device_bravo_workspace_0002';

    const updateA = await request(app)
      .patch('/api/v1/users/me')
      .set('X-Device-Id', deviceA)
      .send({ fullName: 'Device Alpha Student', targetExamName: 'JEE Advanced' });
    expect(updateA.status).toBe(200);
    expect(updateA.body.data.profile.fullName).toBe('Device Alpha Student');

    const getB = await request(app)
      .get('/api/v1/users/me')
      .set('X-Device-Id', deviceB);
    expect(getB.status).toBe(200);
    expect(getB.body.data.profile.fullName).toBe('Guest Learner');
    expect(getB.body.data.user.id).not.toBe(updateA.body.data.user.id);

    // Requests without X-Device-Id receive distinct ephemeral workspaces, never shared
    const ephem1 = await request(app).get('/api/v1/users/me');
    const ephem2 = await request(app).get('/api/v1/users/me');
    expect(ephem1.status).toBe(200);
    expect(ephem2.status).toBe(200);
    expect(ephem1.body.data.user.id).not.toBe(ephem2.body.data.user.id);
    expect(store.users.size).toBeGreaterThanOrEqual(4);
  });

  it('keeps /api/v1/admin/* and admin-scope protected behind requireAuth + requireRoles', async () => {
    const store = createWorkspaceStore();
    const app = createApp();

    const guestAdminTry = await request(app)
      .get('/api/v1/admin/overview')
      .set('X-Device-Id', 'device_alpha_workspace_0001');
    expect(guestAdminTry.status).toBe(401);

    const guestScopeTry = await request(app)
      .get('/api/v1/users/admin-scope')
      .set('X-Device-Id', 'device_alpha_workspace_0001');
    expect(guestScopeTry.status).toBe(403);

    // Even a signed STUDENT bearer token cannot access admin scope
    const studentId = 'usr_student_explicit';
    store.users.set(studentId, {
      ...(await authRepository.ensureDeviceWorkspaceUser(studentId)),
      id: studentId,
    });
    const studentToken = signAccessToken(studentId, RoleCode.STUDENT).token;
    const forbiddenAdmin = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenAdmin.status).toBe(403);
  });

  it('persists lectures, mistakes, and study activity through device-scoped /me/study-tracker endpoints', async () => {
    createWorkspaceStore();
    const app = createApp();
    const snapshot: StudyTrackerSnapshot = {
      currentStreak: 1,
      longestStreak: 1,
      lastActiveDate: '2026-11-29',
      dailyActivities: [
        {
          date: '2026-11-29',
          minutesStudied: 45,
          sessionsCount: 1,
          topicsStudied: ['Electrostatics'],
        },
      ],
      lecturesCompleted: [
        {
          id: 'lec_1',
          resourceId: 'res_1',
          title: 'Gauss Law Lecture',
          subject: 'Physics',
          topic: 'Electrostatics',
          sourceUrl: null,
          minutes: 45,
          completedAt: new Date().toISOString(),
        },
      ],
      mistakeNotebook: [],
      syllabusCompletion: [],
      weeklyTestResults: [],
      revisionSchedule: [],
      studiedTopicsLast7Days: ['Electrostatics'],
      weakTopics: [],
      weeklyTestDue: true,
    };

    vi.spyOn(studyTrackerRepository, 'recordLectureCompleted').mockResolvedValueOnce(
      snapshot,
    );
    vi.spyOn(studyTrackerRepository, 'getSnapshot').mockResolvedValueOnce(snapshot);

    const postRes = await request(app)
      .post('/api/v1/users/me/study-tracker/lectures')
      .set('X-Device-Id', 'device_alpha_workspace_0001')
      .send({
        title: 'Gauss Law Lecture',
        subject: 'Physics',
        topic: 'Electrostatics',
        minutes: 45,
      });
    expect(postRes.status).toBe(201);
    expect(postRes.body.data.currentStreak).toBe(1);
    expect(postRes.body.data.lecturesCompleted).toHaveLength(1);

    const getRes = await request(app)
      .get('/api/v1/users/me/study-tracker')
      .set('X-Device-Id', 'device_alpha_workspace_0001');
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.studiedTopicsLast7Days).toContain('Electrostatics');
  });
});
