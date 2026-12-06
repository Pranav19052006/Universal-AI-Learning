import { beforeEach, describe, expect, it, vi } from 'vitest';

const secureStoreMock = new Map<string, string>();

vi.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  setItemAsync: vi.fn(async (key: string, val: string) => {
    secureStoreMock.set(key, val);
  }),
  getItemAsync: vi.fn(async (key: string) => secureStoreMock.get(key) ?? null),
  deleteItemAsync: vi.fn(async (key: string) => {
    secureStoreMock.delete(key);
  }),
}));

vi.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {},
    },
  },
}));

import {
  DEVICE_ID_HEADER,
  mobileApiRequest,
  resolveMobileApiBaseUrl,
} from '../lib/apiClient';
import {
  getOrCreateMobileDeviceId,
  resetCachedMobileDeviceId,
} from '../lib/deviceWorkspace';
import {
  exportMobileStudyBackupJson,
  getMobileStudiedTopicsLast7Days,
  hydrateMobileStudyStore,
  importMobileStudyBackupJson,
  recordMobileLectureCompleted,
  recordMobileQuizAttemptAndMistakes,
} from '../lib/localStudyTracker';
import {
  hasAccessibleMobileTranscript,
  mobileLectureNotesApi,
} from '../lib/lectureNotesApi';

describe('Android Mobile Device Workspace, API Client & Study Tracker', () => {
  beforeEach(() => {
    secureStoreMock.clear();
    resetCachedMobileDeviceId();
    vi.restoreAllMocks();
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
  });

  it('persists an isolated device workspace ID via Expo SecureStore', async () => {
    const first = await getOrCreateMobileDeviceId();
    expect(first.startsWith('mob_')).toBe(true);
    expect(first.length).toBeGreaterThanOrEqual(32);

    resetCachedMobileDeviceId();
    const second = await getOrCreateMobileDeviceId();
    expect(second).toBe(first);
  });

  it('resolves environment-based API URL and injects X-Device-Id without login tokens', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com/api/v1/';
    expect(resolveMobileApiBaseUrl()).toBe('https://api.example.com/api/v1');

    const expectedDeviceId = await getOrCreateMobileDeviceId();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: { ok: true },
          meta: { requestId: '1', timestamp: '2026-11-29T00:00:00Z' },
        }),
        { status: 200 },
      ),
    );

    const result = await mobileApiRequest<{ ok: boolean }>('/users/me', {
      method: 'GET',
    });

    expect(result).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const callInit = fetchSpy.mock.calls[0]?.[1];
    expect((callInit?.headers as Record<string, string>)[DEVICE_ID_HEADER]).toBe(
      expectedDeviceId,
    );
  });

  it('records lectures, mistakes, 7-day weekly test topics & restores JSON backup', async () => {
    await recordMobileLectureCompleted({
      title: 'Electrostatics Lecture 1',
      topic: 'Gauss Law',
      subject: 'Physics',
      minutes: 45,
    });
    await recordMobileQuizAttemptAndMistakes({
      topic: 'Capacitors',
      subject: 'Physics',
      correctCount: 1,
      totalCount: 2,
      mistakes: [
        {
          question: 'Energy stored in capacitor?',
          yourAnswer: 'CV',
          correctAnswer: '0.5 * C * V^2',
        },
      ],
    });

    const summary = getMobileStudiedTopicsLast7Days();
    expect(summary.topics).toContain('Gauss Law');
    expect(summary.weakTopics).toContain('Capacitors');

    const backup = exportMobileStudyBackupJson();
    const restore = await importMobileStudyBackupJson(backup);
    expect(restore.ok).toBe(true);

    const hydrated = await hydrateMobileStudyStore();
    expect(hydrated.lecturesCompleted.length).toBeGreaterThanOrEqual(1);
    expect(hydrated.mistakeNotebook.length).toBeGreaterThanOrEqual(1);
  });

  it('detects accessible mobile lecture transcripts and calls STT config / Study Pack endpoints', async () => {
    expect(
      hasAccessibleMobileTranscript({
        transcript: {
          id: 'tr_1',
          sourceMethod: 'AUTO_CAPTIONS',
          language: 'en',
          availabilityStatus: 'UNAVAILABLE',
          availabilityMessage: 'Missing',
          transcriptText: null,
          segments: [],
          wordCount: 0,
          updatedAt: '2026-12-03T00:00:00Z',
        },
      } as never),
    ).toBe(false);

    expect(
      hasAccessibleMobileTranscript({
        transcript: {
          id: 'tr_2',
          sourceMethod: 'STT_GROQ_WHISPER',
          language: 'hi',
          availabilityStatus: 'UPLOADED',
          availabilityMessage: 'Transcribed',
          transcriptText: '[00:00] Nernst equation lecture',
          segments: [{ startSeconds: 0, label: '00:00', text: 'Nernst equation lecture' }],
          wordCount: 4,
          updatedAt: '2026-12-03T00:00:00Z',
        },
      } as never),
    ).toBe(true);

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: { configuredProvider: 'auto', ffmpegAvailable: false, providers: [] },
            meta: { requestId: '1', timestamp: '2026-12-03T00:00:00Z' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: { resourceId: 'res_1', items: [] },
            meta: { requestId: '2', timestamp: '2026-12-03T00:00:00Z' },
          }),
          { status: 201 },
        ),
      );

    const cfg = await mobileLectureNotesApi.getSttConfig();
    expect(cfg.configuredProvider).toBe('auto');

    const pack = await mobileLectureNotesApi.generateStudyPack({
      resourceId: 'res_1',
      outputs: ['DETAILED_NOTES', 'NEET_MCQS'],
      preferredLanguage: 'Hindi',
    });
    expect(pack.resourceId).toBe('res_1');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
