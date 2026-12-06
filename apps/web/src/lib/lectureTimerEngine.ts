import type {
  LectureStudyTimerStateDTO,
  LectureTimerStatus,
} from '@universal-ai-learning/shared';
import { API_BASE_URL, apiRequest } from './apiClient';
import { getOrCreateWebDeviceId } from './deviceWorkspace';

export const PRESET_MINUTES = [15, 30, 45, 60] as const;

export function formatDurationHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function getRemainingLectureSeconds(
  totalDurationSeconds: number,
  currentPositionSeconds: number,
): number {
  const total = Math.max(0, Math.floor(totalDurationSeconds));
  const pos = Math.max(0, Math.min(total, Math.floor(currentPositionSeconds)));
  return Math.max(0, total - pos);
}

export function validateTimerSelectionSeconds(
  selectedSeconds: number,
  remainingLectureSeconds: number,
): { valid: boolean; reason: string | null } {
  if (!Number.isFinite(selectedSeconds) || selectedSeconds <= 0) {
    return {
      valid: false,
      reason: 'Timer duration must be greater than zero.',
    };
  }
  if (remainingLectureSeconds <= 0) {
    return {
      valid: false,
      reason: 'No remaining lecture duration at current playback position.',
    };
  }
  if (selectedSeconds > remainingLectureSeconds) {
    return {
      valid: false,
      reason: `Selected duration (${formatDurationHMS(selectedSeconds)}) exceeds remaining lecture duration (${formatDurationHMS(remainingLectureSeconds)}).`,
    };
  }
  return { valid: true, reason: null };
}

export function buildPresetOptions(remainingLectureSeconds: number): Array<{
  key: string;
  label: string;
  seconds: number;
  disabled: boolean;
}> {
  const base = PRESET_MINUTES.map((mins) => {
    const secs = mins * 60;
    return {
      key: `${mins}m`,
      label: `${mins} min`,
      seconds: secs,
      disabled: remainingLectureSeconds <= 0 || secs > remainingLectureSeconds,
    };
  });

  base.push({
    key: 'FULL',
    label: 'Full Remaining',
    seconds: Math.max(0, Math.floor(remainingLectureSeconds)),
    disabled: remainingLectureSeconds <= 0,
  });

  return base;
}

export interface LectureTimerRuntimeState {
  status: LectureTimerStatus;
  totalDurationSeconds: number;
  lastPositionSeconds: number;
  selectedTimerSeconds: number;
  remainingTimerSeconds: number;
  actualStudySeconds: number;
  isVideoPlaying: boolean;
  lectureCompleted: boolean;
  feedbackMessage: string | null;
  sessionCompleteBanner: string | null;
}

export interface TimerTransitionResult {
  state: LectureTimerRuntimeState;
  shouldPauseVideo?: boolean;
  shouldPlayVideo?: boolean;
  clampedBySeek?: boolean;
}

export function advanceActiveTimerTick(
  state: LectureTimerRuntimeState,
  elapsedSeconds: number,
): TimerTransitionResult {
  if (
    state.status !== 'RUNNING' ||
    !state.isVideoPlaying ||
    elapsedSeconds <= 0
  ) {
    return { state };
  }

  const delta = Math.max(0, elapsedSeconds);
  const nextRemaining = Math.max(0, state.remainingTimerSeconds - delta);
  const actualConsumed = Math.min(state.remainingTimerSeconds, delta);
  const nextActual = state.actualStudySeconds + actualConsumed;

  if (nextRemaining <= 0) {
    return {
      state: {
        ...state,
        remainingTimerSeconds: 0,
        actualStudySeconds: nextActual,
        status: 'EXPIRED',
        isVideoPlaying: false,
        feedbackMessage: 'Timer completed! Lecture paused and study time saved.',
        sessionCompleteBanner: 'Your study session is complete!',
      },
      shouldPauseVideo: true,
    };
  }

  return {
    state: {
      ...state,
      remainingTimerSeconds: nextRemaining,
      actualStudySeconds: nextActual,
    },
  };
}

export function applyVideoPaused(
  state: LectureTimerRuntimeState,
): TimerTransitionResult {
  if (state.status === 'RUNNING') {
    return {
      state: {
        ...state,
        status: 'PAUSED',
        isVideoPlaying: false,
        feedbackMessage: 'Lecture paused — study timer paused.',
      },
    };
  }
  return {
    state: {
      ...state,
      isVideoPlaying: false,
    },
  };
}

export function applyVideoResumed(
  state: LectureTimerRuntimeState,
): TimerTransitionResult {
  if (state.status === 'PAUSED' && state.remainingTimerSeconds > 0) {
    return {
      state: {
        ...state,
        status: 'RUNNING',
        isVideoPlaying: true,
        feedbackMessage: 'Lecture resumed — study timer active.',
      },
    };
  }
  return {
    state: {
      ...state,
      isVideoPlaying: true,
    },
  };
}

export function applyVideoEnded(
  state: LectureTimerRuntimeState,
): TimerTransitionResult {
  const isActive = state.status === 'RUNNING' || state.status === 'PAUSED';
  return {
    state: {
      ...state,
      lastPositionSeconds: state.totalDurationSeconds,
      isVideoPlaying: false,
      lectureCompleted: true,
      status: isActive ? 'COMPLETED' : state.status,
      feedbackMessage: 'Lecture completed! Progress and study time saved.',
      sessionCompleteBanner: 'Lecture finished and marked as completed!',
    },
  };
}

export function applyLectureSeek(
  state: LectureTimerRuntimeState,
  newPositionSeconds: number,
): TimerTransitionResult {
  const safeTotal = Math.max(0, Math.floor(state.totalDurationSeconds));
  const clampedPos = Math.max(
    0,
    Math.min(safeTotal || Number.MAX_SAFE_INTEGER, Math.floor(newPositionSeconds)),
  );
  const prevPos = state.lastPositionSeconds;
  const newRemainingLecture = getRemainingLectureSeconds(safeTotal, clampedPos);

  const isSessionOpen = state.status === 'RUNNING' || state.status === 'PAUSED';
  if (!isSessionOpen) {
    return {
      state: {
        ...state,
        lastPositionSeconds: clampedPos,
      },
    };
  }

  // Seek forward: if remaining timer exceeds new remaining lecture duration, clamp down
  if (clampedPos > prevPos && state.remainingTimerSeconds > newRemainingLecture) {
    if (newRemainingLecture <= 0) {
      return {
        state: {
          ...state,
          lastPositionSeconds: clampedPos,
          remainingTimerSeconds: 0,
          status: 'EXPIRED',
          isVideoPlaying: false,
          feedbackMessage: 'Seeked to end of lecture — study session completed.',
          sessionCompleteBanner: 'Your study session is complete!',
        },
        shouldPauseVideo: true,
        clampedBySeek: true,
      };
    }

    return {
      state: {
        ...state,
        lastPositionSeconds: clampedPos,
        remainingTimerSeconds: newRemainingLecture,
        feedbackMessage: `Seeked forward: timer adjusted to ${formatDurationHMS(newRemainingLecture)} remaining.`,
      },
      clampedBySeek: true,
    };
  }

  // Seek backward (or forward within budget): update position, never extend timer
  return {
    state: {
      ...state,
      lastPositionSeconds: clampedPos,
      feedbackMessage:
        clampedPos < prevPos
          ? 'Seeked backward — remaining lecture duration updated (timer unchanged).'
          : state.feedbackMessage,
    },
  };
}

export interface LocalLectureTimerDraft {
  resourceId: string;
  sessionId: string | null;
  totalDurationSeconds: number;
  lastPositionSeconds: number;
  selectedTimerSeconds: number;
  remainingTimerSeconds: number;
  actualStudySeconds: number;
  status: LectureTimerStatus;
  lectureCompleted: boolean;
  savedAt: string;
}

const DRAFT_KEY_PREFIX = 'ual_lecture_timer_v1_';

export function saveLocalLectureDraft(draft: LocalLectureTimerDraft): void {
  try {
    localStorage.setItem(`${DRAFT_KEY_PREFIX}${draft.resourceId}`, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalLectureDraft(
  resourceId: string,
): LocalLectureTimerDraft | null {
  try {
    const raw = localStorage.getItem(`${DRAFT_KEY_PREFIX}${resourceId}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalLectureTimerDraft;
  } catch {
    return null;
  }
}

export function clearLocalLectureDraft(resourceId: string): void {
  try {
    localStorage.removeItem(`${DRAFT_KEY_PREFIX}${resourceId}`);
  } catch {
    // ignore
  }
}

export const lectureTimerApi = {
  getState: (resourceId: string) =>
    apiRequest<LectureStudyTimerStateDTO>(`/resources/${resourceId}/study-timer`),

  startSession: (
    resourceId: string,
    payload: {
      totalDurationSeconds: number;
      startPositionSeconds: number;
      selectedTimerSeconds: number;
    },
  ) =>
    apiRequest<LectureStudyTimerStateDTO>(`/resources/${resourceId}/study-timer`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSession: (
    resourceId: string,
    sessionId: string,
    payload: {
      totalDurationSeconds?: number;
      lastPositionSeconds?: number;
      selectedTimerSeconds?: number;
      remainingTimerSeconds?: number;
      actualStudySeconds?: number;
      status?: LectureTimerStatus;
      lectureCompleted?: boolean;
    },
  ) =>
    apiRequest<LectureStudyTimerStateDTO>(
      `/resources/${resourceId}/study-timer/${sessionId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),

  keepaliveFlush: (
    resourceId: string,
    sessionId: string,
    payload: {
      totalDurationSeconds?: number;
      lastPositionSeconds?: number;
      remainingTimerSeconds?: number;
      actualStudySeconds?: number;
      status?: LectureTimerStatus;
    },
  ) => {
    try {
      void fetch(`${API_BASE_URL}/resources/${resourceId}/study-timer/${sessionId}`, {
        method: 'PATCH',
        keepalive: true,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Device-Id': getOrCreateWebDeviceId(),
        },
        body: JSON.stringify(payload),
      });
    } catch {
      // keepalive best-effort on unload
    }
  },
};
