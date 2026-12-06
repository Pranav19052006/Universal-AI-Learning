import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  LectureStudySessionDTO,
  LectureStudyTimerStateDTO,
} from '@universal-ai-learning/shared';
import {
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Square,
  Timer,
} from 'lucide-react';
import {
  type LectureTimerRuntimeState,
  advanceActiveTimerTick,
  applyLectureSeek,
  applyVideoEnded,
  applyVideoPaused,
  applyVideoResumed,
  buildPresetOptions,
  clearLocalLectureDraft,
  formatDurationHMS,
  getRemainingLectureSeconds,
  lectureTimerApi,
  loadLocalLectureDraft,
  saveLocalLectureDraft,
  validateTimerSelectionSeconds,
} from '../lib/lectureTimerEngine';
import { studyTrackerApi } from '../lib/studyTrackerApi';
import type { LecturePlayerHandle } from './LectureVideoPlayer';

export interface SmartLectureTimerHandle {
  handleDurationReady: (durationSeconds: number) => void;
  handlePositionUpdate: (positionSeconds: number) => void;
  handleVideoPlay: (currentTimeSeconds: number) => void;
  handleVideoPause: (currentTimeSeconds: number) => void;
  handleVideoEnded: () => void;
  handleSeek: (prevPosSeconds: number, newPosSeconds: number) => void;
}

interface SmartLectureStudyTimerProps {
  resourceId: string;
  lectureTitle: string;
  playerRef: React.RefObject<LecturePlayerHandle | null>;
  telemetrySupported: boolean;
  knownDurationMinutes?: number | null;
  initialSavedPositionSeconds?: number;
  onRestoredPosition?: (seconds: number) => void;
  onProgressSynced?: (snapshot: {
    lastPositionSeconds: number;
    actualStudySeconds: number;
    totalDurationSeconds: number;
    lectureCompleted: boolean;
    progressMode: 'VERIFIED' | 'ESTIMATED';
  }) => void;
}

const DEFAULT_RUNTIME: LectureTimerRuntimeState = {
  status: 'IDLE',
  totalDurationSeconds: 0,
  lastPositionSeconds: 0,
  selectedTimerSeconds: 1800,
  remainingTimerSeconds: 1800,
  actualStudySeconds: 0,
  isVideoPlaying: false,
  lectureCompleted: false,
  feedbackMessage: null,
  sessionCompleteBanner: null,
};

export const SmartLectureStudyTimer = forwardRef<
  SmartLectureTimerHandle,
  SmartLectureStudyTimerProps
>(function SmartLectureStudyTimer(
  {
    resourceId,
    lectureTitle,
    playerRef,
    telemetrySupported,
    knownDurationMinutes,
    initialSavedPositionSeconds = 0,
    onRestoredPosition,
    onProgressSynced,
  },
  ref,
) {
  const progressMode = telemetrySupported ? 'VERIFIED' : 'ESTIMATED';
  const [runtime, setRuntime] = useState<LectureTimerRuntimeState>(DEFAULT_RUNTIME);
  const [customMinutesInput, setCustomMinutesInput] = useState('30');
  const [estTotalMinsInput, setEstTotalMinsInput] = useState(
    knownDurationMinutes && knownDurationMinutes > 0
      ? String(knownDurationMinutes)
      : '90',
  );
  const [estPosMinsInput, setEstPosMinsInput] = useState(
    String(Math.floor(initialSavedPositionSeconds / 60)),
  );
  const [selectedSecondsInput, setSelectedSecondsInput] = useState<number>(1800);
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('30m');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [history, setHistory] = useState<LectureStudySessionDTO[]>([]);
  const [busy, setBusy] = useState(false);

  const runtimeRef = useRef<LectureTimerRuntimeState>(runtime);
  runtimeRef.current = runtime;
  const sessionIdRef = useRef<string | null>(sessionId);
  sessionIdRef.current = sessionId;

  const lastTickPerfRef = useRef<number>(performance.now());
  const fracCarryRef = useRef<number>(0);
  const lastDbSyncMsRef = useRef<number>(0);

  // Restore saved session state from MySQL (with localStorage crash/refresh fallback)
  useEffect(() => {
    let active = true;
    const localDraft = loadLocalLectureDraft(resourceId);

    void lectureTimerApi
      .getState(resourceId)
      .then((res: LectureStudyTimerStateDTO) => {
        if (!active) return;
        setHistory(res.history ?? []);

        const serverActive = res.activeSession;
        const useLocalMoreRecent =
          Boolean(localDraft?.sessionId) &&
          serverActive &&
          localDraft?.sessionId === serverActive.id &&
          localDraft.actualStudySeconds > serverActive.actualStudySeconds;

        const chosenPos = useLocalMoreRecent
          ? localDraft!.lastPositionSeconds
          : Math.max(
              res.lastPositionSeconds ?? 0,
              localDraft?.lastPositionSeconds ?? 0,
              initialSavedPositionSeconds ?? 0,
            );
        const fallbackKnownSecs =
          knownDurationMinutes && knownDurationMinutes > 0
            ? knownDurationMinutes * 60
            : 0;
        const chosenTotal =
          res.totalDurationSeconds ||
          localDraft?.totalDurationSeconds ||
          fallbackKnownSecs ||
          0;

        setEstTotalMinsInput(
          chosenTotal > 0 ? String(Math.round(chosenTotal / 60)) : '90',
        );
        setEstPosMinsInput(String(Math.floor(chosenPos / 60)));

        if (chosenPos > 0) {
          onRestoredPosition?.(chosenPos);
        }

        if (serverActive) {
          setSessionId(serverActive.id);
          const restoredRemaining = useLocalMoreRecent
            ? localDraft!.remainingTimerSeconds
            : serverActive.remainingTimerSeconds;
          const restoredActual = useLocalMoreRecent
            ? localDraft!.actualStudySeconds
            : serverActive.actualStudySeconds;

          // After a browser refresh/reopen, video starts paused; timer waits in PAUSED state so user clicks Resume cleanly
          setRuntime({
            status: 'PAUSED',
            totalDurationSeconds: chosenTotal,
            lastPositionSeconds: chosenPos,
            selectedTimerSeconds: serverActive.selectedTimerSeconds,
            remainingTimerSeconds: restoredRemaining,
            actualStudySeconds: restoredActual,
            isVideoPlaying: false,
            lectureCompleted: res.lectureCompleted,
            feedbackMessage:
              'Unfinished study session restored. Click Resume to continue lecture & timer.',
            sessionCompleteBanner: null,
          });
          setSelectedSecondsInput(serverActive.selectedTimerSeconds);
          setCustomMinutesInput(
            String(Math.max(1, Math.round(serverActive.selectedTimerSeconds / 60))),
          );
          setSelectedPresetKey('CUSTOM');
        } else {
          setSessionId(null);
          const remainingLec = getRemainingLectureSeconds(chosenTotal, chosenPos);
          const defaultSec =
            remainingLec > 0 ? Math.min(1800, remainingLec) : 1800;
          setRuntime({
            ...DEFAULT_RUNTIME,
            totalDurationSeconds: chosenTotal,
            lastPositionSeconds: chosenPos,
            selectedTimerSeconds: defaultSec,
            remainingTimerSeconds: defaultSec,
            lectureCompleted: res.lectureCompleted,
          });
          setSelectedPresetKey(
            remainingLec > 0 && remainingLec < 1800 ? 'FULL' : '30m',
          );
          setSelectedSecondsInput(defaultSec);
          setCustomMinutesInput(String(Math.max(1, Math.round(defaultSec / 60))));
        }
      })
      .catch(() => {
        if (!active || !localDraft) return;
        if (localDraft.lastPositionSeconds > 0) {
          onRestoredPosition?.(localDraft.lastPositionSeconds);
        }
        setSessionId(localDraft.sessionId);
        setRuntime({
          ...DEFAULT_RUNTIME,
          status:
            localDraft.status === 'RUNNING' || localDraft.status === 'PAUSED'
              ? 'PAUSED'
              : localDraft.status,
          totalDurationSeconds: localDraft.totalDurationSeconds,
          lastPositionSeconds: localDraft.lastPositionSeconds,
          selectedTimerSeconds: localDraft.selectedTimerSeconds,
          remainingTimerSeconds: localDraft.remainingTimerSeconds,
          actualStudySeconds: localDraft.actualStudySeconds,
          lectureCompleted: localDraft.lectureCompleted,
        });
      });

    return () => {
      active = false;
    };
  }, [resourceId]);

  const remainingLectureSeconds = useMemo(
    () =>
      getRemainingLectureSeconds(
        runtime.totalDurationSeconds,
        runtime.lastPositionSeconds,
      ),
    [runtime.totalDurationSeconds, runtime.lastPositionSeconds],
  );

  const presets = useMemo(
    () => buildPresetOptions(remainingLectureSeconds),
    [remainingLectureSeconds],
  );

  const [dailyBaseSeconds, setDailyBaseSeconds] = useState(0);

  useEffect(() => {
    let active = true;
    const loadDailyTime = () => {
      studyTrackerApi
        .fetchSnapshot()
        .then(({ snapshot }) => {
          if (!active) return;
          const today = new Date().toISOString().slice(0, 10);
          const todayItem = snapshot.dailyActivities.find((d) => d.date === today);
          setDailyBaseSeconds((todayItem?.minutesStudied ?? 0) * 60);
        })
        .catch(() => {});
    };
    loadDailyTime();
    return () => {
      active = false;
    };
  }, [resourceId, history.length]);

  // Sync validation whenever remaining lecture time or chosen duration changes (before start / while paused)
  useEffect(() => {
    if (runtime.status === 'RUNNING') return;
    if (runtime.totalDurationSeconds <= 0) {
      setValidationError(null);
      return;
    }
    const check = validateTimerSelectionSeconds(
      selectedSecondsInput,
      remainingLectureSeconds,
    );
    setValidationError(check.valid ? null : check.reason);
  }, [
    selectedSecondsInput,
    remainingLectureSeconds,
    runtime.totalDurationSeconds,
    runtime.status,
  ]);

  async function persistSnapshotToServer(
    nextState: LectureTimerRuntimeState,
    explicitSessionId?: string | null,
  ) {
    const sid = explicitSessionId ?? sessionIdRef.current;
    saveLocalLectureDraft({
      resourceId,
      sessionId: sid,
      totalDurationSeconds: nextState.totalDurationSeconds,
      lastPositionSeconds: nextState.lastPositionSeconds,
      selectedTimerSeconds: nextState.selectedTimerSeconds,
      remainingTimerSeconds: nextState.remainingTimerSeconds,
      actualStudySeconds: nextState.actualStudySeconds,
      status: nextState.status,
      lectureCompleted: nextState.lectureCompleted,
      savedAt: new Date().toISOString(),
    });

    if (!sid) return;
    try {
      const updated = await lectureTimerApi.updateSession(resourceId, sid, {
        totalDurationSeconds: nextState.totalDurationSeconds,
        lastPositionSeconds: nextState.lastPositionSeconds,
        ...(nextState.status !== 'RUNNING' && nextState.selectedTimerSeconds > 0
          ? { selectedTimerSeconds: nextState.selectedTimerSeconds }
          : {}),
        remainingTimerSeconds: nextState.remainingTimerSeconds,
        actualStudySeconds: nextState.actualStudySeconds,
        status: nextState.status,
        lectureCompleted: nextState.lectureCompleted,
      });
      setHistory(updated.history ?? []);
      onProgressSynced?.({
        lastPositionSeconds: nextState.lastPositionSeconds,
        actualStudySeconds: nextState.actualStudySeconds,
        totalDurationSeconds: nextState.totalDurationSeconds,
        lectureCompleted: nextState.lectureCompleted,
        progressMode,
      });
      if (
        nextState.status === 'COMPLETED' ||
        nextState.status === 'EXPIRED' ||
        nextState.status === 'STOPPED'
      ) {
        clearLocalLectureDraft(resourceId);
      }
    } catch {
      // keep local draft safely if offline briefly
    }
  }

  // Drift-free timer loop synced strictly with active playback state
  useEffect(() => {
    if (runtime.status !== 'RUNNING' || !runtime.isVideoPlaying) {
      fracCarryRef.current = 0;
      return;
    }

    lastTickPerfRef.current = performance.now();

    const processElapsed = () => {
      const nowPerf = performance.now();
      const rawDeltaSec = (nowPerf - lastTickPerfRef.current) / 1000;
      lastTickPerfRef.current = nowPerf;
      if (rawDeltaSec <= 0) return;

      fracCarryRef.current += rawDeltaSec;
      const wholeSec = Math.floor(fracCarryRef.current);
      if (wholeSec < 1) return;
      fracCarryRef.current -= wholeSec;

      const currentVideoPos = telemetrySupported
        ? playerRef.current?.getCurrentTime()
        : undefined;
      const curState = runtimeRef.current;
      const estimatedPos = telemetrySupported
        ? curState.lastPositionSeconds
        : Math.min(
            curState.totalDurationSeconds,
            curState.lastPositionSeconds + wholeSec,
          );
      const baseState: LectureTimerRuntimeState =
        typeof currentVideoPos === 'number' && currentVideoPos >= 0
          ? { ...curState, lastPositionSeconds: currentVideoPos }
          : { ...curState, lastPositionSeconds: estimatedPos };

      const res = advanceActiveTimerTick(baseState, wholeSec);
      setRuntime(res.state);

      if (res.shouldPauseVideo) {
        playerRef.current?.pause();
        void persistSnapshotToServer(res.state);
      } else {
        saveLocalLectureDraft({
          resourceId,
          sessionId: sessionIdRef.current,
          totalDurationSeconds: res.state.totalDurationSeconds,
          lastPositionSeconds: res.state.lastPositionSeconds,
          selectedTimerSeconds: res.state.selectedTimerSeconds,
          remainingTimerSeconds: res.state.remainingTimerSeconds,
          actualStudySeconds: res.state.actualStudySeconds,
          status: res.state.status,
          lectureCompleted: res.state.lectureCompleted,
          savedAt: new Date().toISOString(),
        });

        const nowMs = Date.now();
        if (nowMs - lastDbSyncMsRef.current >= 5000) {
          lastDbSyncMsRef.current = nowMs;
          void persistSnapshotToServer(res.state);
        }
      }
    };

    const interval = window.setInterval(processElapsed, 500);
    const onVisChange = () => {
      if (document.visibilityState === 'visible') {
        processElapsed();
      } else {
        void persistSnapshotToServer(runtimeRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [runtime.status, runtime.isVideoPlaying, resourceId, playerRef]);

  // Keepalive flush on tab close / page refresh
  useEffect(() => {
    const handleUnload = () => {
      const cur = runtimeRef.current;
      const sid = sessionIdRef.current;
      saveLocalLectureDraft({
        resourceId,
        sessionId: sid,
        totalDurationSeconds: cur.totalDurationSeconds,
        lastPositionSeconds: cur.lastPositionSeconds,
        selectedTimerSeconds: cur.selectedTimerSeconds,
        remainingTimerSeconds: cur.remainingTimerSeconds,
        actualStudySeconds: cur.actualStudySeconds,
        status: cur.status === 'RUNNING' ? 'PAUSED' : cur.status,
        lectureCompleted: cur.lectureCompleted,
        savedAt: new Date().toISOString(),
      });
      if (sid && (cur.status === 'RUNNING' || cur.status === 'PAUSED')) {
        lectureTimerApi.keepaliveFlush(resourceId, sid, {
          totalDurationSeconds: cur.totalDurationSeconds,
          lastPositionSeconds: cur.lastPositionSeconds,
          remainingTimerSeconds: cur.remainingTimerSeconds,
          actualStudySeconds: cur.actualStudySeconds,
          status: 'PAUSED',
        });
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [resourceId]);

  useImperativeHandle(
    ref,
    () => ({
      handleDurationReady: (durationSeconds: number) => {
        if (durationSeconds <= 0) return;
        setRuntime((prev) => {
          const next = { ...prev, totalDurationSeconds: Math.floor(durationSeconds) };
          if (
            prev.status === 'IDLE' &&
            selectedPresetKey === 'FULL'
          ) {
            const rem = getRemainingLectureSeconds(
              Math.floor(durationSeconds),
              prev.lastPositionSeconds,
            );
            setSelectedSecondsInput(rem);
            setCustomMinutesInput(String(Math.max(1, Math.round(rem / 60))));
            return {
              ...next,
              selectedTimerSeconds: rem,
              remainingTimerSeconds: rem,
            };
          }
          return next;
        });
      },
      handlePositionUpdate: (positionSeconds: number) => {
        setRuntime((prev) => ({
          ...prev,
          lastPositionSeconds: Math.max(0, Math.floor(positionSeconds)),
        }));
      },
      handleVideoPlay: (currentTimeSeconds: number) => {
        lastTickPerfRef.current = performance.now();
        setRuntime((prev) => {
          const res = applyVideoResumed({
            ...prev,
            lastPositionSeconds: Math.max(0, Math.floor(currentTimeSeconds)),
          });
          if (res.state.status === 'RUNNING') {
            void persistSnapshotToServer(res.state);
          }
          return res.state;
        });
      },
      handleVideoPause: (currentTimeSeconds: number) => {
        setRuntime((prev) => {
          const res = applyVideoPaused({
            ...prev,
            lastPositionSeconds: Math.max(0, Math.floor(currentTimeSeconds)),
          });
          if (prev.status === 'RUNNING') {
            void persistSnapshotToServer(res.state);
          }
          return res.state;
        });
      },
      handleVideoEnded: () => {
        const res = applyVideoEnded(runtimeRef.current);
        setRuntime(res.state);
        void persistSnapshotToServer(res.state);
      },
      handleSeek: (_prevPosSeconds: number, newPosSeconds: number) => {
        const res = applyLectureSeek(runtimeRef.current, newPosSeconds);
        setRuntime(res.state);
        if (res.shouldPauseVideo) {
          playerRef.current?.pause();
        }
        if (res.clampedBySeek || sessionIdRef.current) {
          void persistSnapshotToServer(res.state);
        }
      },
    }),
    [selectedPresetKey, playerRef, resourceId],
  );

  function handleSelectPreset(key: string, seconds: number) {
    if (runtime.status === 'RUNNING') {
      setValidationError(
        'Pause or reset the running timer before changing duration.',
      );
      return;
    }
    const check = validateTimerSelectionSeconds(seconds, remainingLectureSeconds);
    if (!check.valid) {
      setValidationError(check.reason);
      return;
    }
    setValidationError(null);
    setSelectedPresetKey(key);
    setSelectedSecondsInput(seconds);
    setCustomMinutesInput(String(Math.max(1, Math.round(seconds / 60))));
    const nextState: LectureTimerRuntimeState = {
      ...runtimeRef.current,
      selectedTimerSeconds: seconds,
      remainingTimerSeconds: seconds,
      status: runtimeRef.current.status === 'PAUSED' ? 'PAUSED' : 'IDLE',
      sessionCompleteBanner: null,
    };
    setRuntime(nextState);
    if (sessionIdRef.current && nextState.status === 'PAUSED') {
      void persistSnapshotToServer(nextState);
    }
  }

  function handleCustomMinutesChange(rawVal: string) {
    setCustomMinutesInput(rawVal);
    if (runtime.status === 'RUNNING') {
      setValidationError(
        'Pause or reset the running timer before changing duration.',
      );
      return;
    }
    setSelectedPresetKey('CUSTOM');
    const parsed = Number(rawVal);
    if (!rawVal.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setValidationError('Enter a positive duration in minutes.');
      setSelectedSecondsInput(0);
      return;
    }
    const secs = Math.round(parsed * 60);
    setSelectedSecondsInput(secs);
    const check = validateTimerSelectionSeconds(secs, remainingLectureSeconds);
    if (!check.valid) {
      setValidationError(check.reason);
      return;
    }
    setValidationError(null);
    setRuntime((prev) => ({
      ...prev,
      selectedTimerSeconds: secs,
      remainingTimerSeconds: secs,
      sessionCompleteBanner: null,
    }));
  }

  async function handleStart() {
    const resolvedTotalSecs =
      runtime.totalDurationSeconds > 0
        ? runtime.totalDurationSeconds
        : !telemetrySupported && Number(estTotalMinsInput) > 0
          ? Math.round(Number(estTotalMinsInput) * 60)
          : 0;

    if (resolvedTotalSecs <= 0) {
      setValidationError(
        telemetrySupported
          ? 'Waiting for video duration.'
          : 'Enter lecture length (minutes) to start timer.',
      );
      return;
    }
    const currentPos = telemetrySupported
      ? (playerRef.current?.getCurrentTime() ?? runtime.lastPositionSeconds)
      : runtime.lastPositionSeconds;
    const remLec = getRemainingLectureSeconds(resolvedTotalSecs, currentPos);
    const check = validateTimerSelectionSeconds(selectedSecondsInput, remLec);
    if (!check.valid) {
      setValidationError(check.reason);
      return;
    }

    setBusy(true);
    setValidationError(null);
    try {
      const res = await lectureTimerApi.startSession(resourceId, {
        totalDurationSeconds: resolvedTotalSecs,
        startPositionSeconds: currentPos,
        selectedTimerSeconds: selectedSecondsInput,
      });
      setHistory(res.history ?? []);
      const activeId = res.activeSession?.id ?? null;
      setSessionId(activeId);
      lastTickPerfRef.current = performance.now();
      fracCarryRef.current = 0;

      const nextRuntime: LectureTimerRuntimeState = {
        status: 'RUNNING',
        totalDurationSeconds: resolvedTotalSecs,
        lastPositionSeconds: currentPos,
        selectedTimerSeconds: selectedSecondsInput,
        remainingTimerSeconds: selectedSecondsInput,
        actualStudySeconds: 0,
        isVideoPlaying: true,
        lectureCompleted: false,
        feedbackMessage: null,
        sessionCompleteBanner: null,
      };
      setRuntime(nextRuntime);
      saveLocalLectureDraft({
        resourceId,
        sessionId: activeId,
        totalDurationSeconds: nextRuntime.totalDurationSeconds,
        lastPositionSeconds: nextRuntime.lastPositionSeconds,
        selectedTimerSeconds: nextRuntime.selectedTimerSeconds,
        remainingTimerSeconds: nextRuntime.remainingTimerSeconds,
        actualStudySeconds: 0,
        status: 'RUNNING',
        lectureCompleted: false,
        savedAt: new Date().toISOString(),
      });
      if (telemetrySupported) {
        playerRef.current?.play();
      }
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to start timer session.',
      );
    } finally {
      setBusy(false);
    }
  }

  function handlePause() {
    playerRef.current?.pause();
    const res = applyVideoPaused(runtimeRef.current);
    setRuntime(res.state);
    void persistSnapshotToServer(res.state);
  }

  function handleResume() {
    lastTickPerfRef.current = performance.now();
    fracCarryRef.current = 0;
    const res = applyVideoResumed(runtimeRef.current);
    setRuntime(res.state);
    void persistSnapshotToServer(res.state);
    playerRef.current?.play();
  }

  function handleReset() {
    if (runtime.status === 'RUNNING') {
      playerRef.current?.pause();
    }
    const accumulatedSecs = runtime.actualStudySeconds;
    if (accumulatedSecs >= 15) {
      void studyTrackerApi
        .recordActivity({
          minutes: Math.max(1, Math.round(accumulatedSecs / 60)),
          topic: lectureTitle,
        })
        .then(({ snapshot }) => {
          const today = new Date().toISOString().slice(0, 10);
          const todayItem = snapshot.dailyActivities.find((d) => d.date === today);
          setDailyBaseSeconds((todayItem?.minutesStudied ?? 0) * 60);
        })
        .catch(() => {});
    }
    if (sessionIdRef.current && (runtime.status === 'RUNNING' || runtime.status === 'PAUSED')) {
      const stoppedSnapshot: LectureTimerRuntimeState = {
        ...runtimeRef.current,
        status: 'STOPPED',
        isVideoPlaying: false,
      };
      void persistSnapshotToServer(stoppedSnapshot);
    }
    const safeSec = Math.min(selectedSecondsInput || 1800, remainingLectureSeconds || 1800);
    setSessionId(null);
    clearLocalLectureDraft(resourceId);
    setValidationError(null);
    setRuntime((prev) => ({
      ...prev,
      status: 'IDLE',
      selectedTimerSeconds: safeSec,
      remainingTimerSeconds: safeSec,
      actualStudySeconds: 0,
      isVideoPlaying: false,
      feedbackMessage: 'Timer reset. Choose duration and press Start.',
      sessionCompleteBanner: null,
    }));
  }

  function handleStop() {
    playerRef.current?.pause();
    const nextState: LectureTimerRuntimeState = {
      ...runtimeRef.current,
      status: 'STOPPED',
      isVideoPlaying: false,
      feedbackMessage: 'Session stopped.',
    };
    setRuntime(nextState);
    void persistSnapshotToServer(nextState);
  }

  // Circular SVG Ring Geometry
  const ringRadius = 54;
  const circumference = 2 * Math.PI * ringRadius;
  const totalSelected = Math.max(1, runtime.selectedTimerSeconds);
  const progressRatio =
    runtime.status === 'IDLE'
      ? 1
      : Math.max(0, Math.min(1, runtime.remainingTimerSeconds / totalSelected));
  const strokeDashoffset = circumference * (1 - progressRatio);

  const ringStrokeColor =
    runtime.status === 'STOPPED' || runtime.status === 'EXPIRED'
      ? '#EF4444' // red for stopped or expired
      : '#3B82F6'; // signature blue circular timer for idle, running & paused

  const isRunning = runtime.status === 'RUNNING';
  const isPaused = runtime.status === 'PAUSED';
  const isDurationLocked = isRunning;

  const lectureProgressPercent =
    runtime.totalDurationSeconds > 0
      ? Math.min(
          100,
          Math.round(
            (runtime.lastPositionSeconds / runtime.totalDurationSeconds) * 100,
          ),
        )
      : 0;
  const liveDailyStudySeconds =
    dailyBaseSeconds +
    (runtime.status === 'RUNNING' || runtime.status === 'PAUSED'
      ? runtime.actualStudySeconds
      : 0);

  return (
    <aside
      aria-label="Smart Lecture Study Timer"
      className="rounded-2xl bg-[#071B45] border border-[#06B6D4]/35 p-4 sm:p-5 space-y-4 shadow-[0_0_24px_rgba(6,182,212,0.12)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-[#06B6D4]" />
          <h2 className="text-sm font-bold text-white">Study Timer</h2>
        </div>
        <div className="flex items-center gap-2">
          <span
            data-testid="daily-study-time"
            className="rounded-full border border-[#06B6D4]/30 bg-[#102C5C] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200"
            title="Daily Study Time"
          >
            Daily {formatDurationHMS(liveDailyStudySeconds)}
          </span>
          {runtime.status !== 'IDLE' && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                runtime.status === 'RUNNING'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : runtime.status === 'STOPPED' || runtime.status === 'EXPIRED'
                    ? 'bg-red-500/20 text-red-200 border border-red-400/40'
                    : 'bg-[#3B82F6]/20 text-cyan-200 border border-[#06B6D4]/40'
              }`}
            >
              {runtime.status}
            </span>
          )}
        </div>
      </div>

      {!telemetrySupported && !isRunning && (
        <div className="rounded-xl border border-[#3B82F6]/30 bg-[#071B45] p-2.5 grid grid-cols-2 gap-2 text-[11px]">
          <label className="space-y-1">
            <span className="text-[#C5D7FF] block">Lecture Length (min)</span>
            <input
              type="number"
              min={1}
              max={1440}
              value={estTotalMinsInput}
              onChange={(e) => {
                setEstTotalMinsInput(e.target.value);
                const m = Number(e.target.value);
                if (Number.isFinite(m) && m > 0) {
                  const totalSec = Math.round(m * 60);
                  setRuntime((prev) => ({
                    ...prev,
                    totalDurationSeconds: totalSec,
                    lastPositionSeconds: Math.min(prev.lastPositionSeconds, totalSec),
                  }));
                }
              }}
              className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#102C5C] px-2 py-1 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#C5D7FF] block">Watched Pos (min)</span>
            <input
              type="number"
              min={0}
              max={1440}
              value={estPosMinsInput}
              onChange={(e) => {
                setEstPosMinsInput(e.target.value);
                const m = Number(e.target.value);
                if (Number.isFinite(m) && m >= 0) {
                  const posSec = Math.round(m * 60);
                  setRuntime((prev) => ({
                    ...prev,
                    lastPositionSeconds: Math.min(prev.totalDurationSeconds || posSec, posSec),
                  }));
                }
              }}
              className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#102C5C] px-2 py-1 text-xs text-white"
            />
          </label>
        </div>
      )}

      {/* Circular Countdown Progress Ring */}
      <div className="flex flex-col items-center justify-center rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 py-4 px-3">
        <div className="relative h-32 w-32 flex items-center justify-center">
          <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128">
            <circle
              cx="64"
              cy="64"
              r={ringRadius}
              stroke="rgba(197,215,255,0.16)"
              strokeWidth="8"
              fill="none"
            />
            <circle
              cx="64"
              cy="64"
              r={ringRadius}
              stroke={ringStrokeColor}
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              data-testid="study-timer-countdown"
              className={`font-mono text-xl font-extrabold tracking-tight ${
                runtime.status === 'STOPPED' || runtime.status === 'EXPIRED'
                  ? 'text-red-300'
                  : runtime.status === 'RUNNING'
                    ? 'text-emerald-300'
                    : 'text-white'
              }`}
            >
              {formatDurationHMS(runtime.remainingTimerSeconds)}
            </span>
            {runtime.actualStudySeconds > 0 && (
              <span className="text-[10px] text-[#C5D7FF]">
                Studied: {formatDurationHMS(runtime.actualStudySeconds)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Real Playback Durations & Progress (only shown when duration is known) */}
      {runtime.totalDurationSeconds > 0 && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-2">
              <div className="text-[#C5D7FF]">Total</div>
              <div
                data-testid="lecture-total-duration"
                className="font-mono font-bold text-white"
              >
                {formatDurationHMS(runtime.totalDurationSeconds)}
              </div>
            </div>
            <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-2">
              <div className="text-[#C5D7FF]">Watched</div>
              <div
                data-testid="lecture-watched-duration"
                className="font-mono font-bold text-emerald-300"
              >
                {formatDurationHMS(runtime.lastPositionSeconds)}
              </div>
            </div>
            <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-2">
              <div className="text-[#C5D7FF]">Remaining</div>
              <div
                data-testid="lecture-remaining-duration"
                className="font-mono font-bold text-blue-300"
              >
                {formatDurationHMS(remainingLectureSeconds)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#3B82F6]/30 bg-[#102C5C]/75 p-3 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#C5D7FF] font-semibold">Progress</span>
              <span className="font-mono font-bold text-cyan-300">
                {lectureProgressPercent}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#00205C] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] via-[#06B6D4] to-[#8B5CF6] transition-all duration-300"
                style={{ width: `${lectureProgressPercent}%` }}
              />
            </div>
            {runtime.lastPositionSeconds > 0 && (
              <div className="flex items-center justify-between text-[10px] text-[#C5D7FF]">
                <span>Last Saved Position</span>
                <span
                  data-testid="lecture-last-saved-position"
                  className="font-mono font-bold text-white"
                >
                  {formatDurationHMS(runtime.lastPositionSeconds)}
                </span>
              </div>
            )}
          </div>
        </>
      )}

      {/* Completion / Status Feedback Banner */}
      {runtime.sessionCompleteBanner && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-2.5 text-xs font-semibold text-emerald-100 flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
          <span>{runtime.sessionCompleteBanner}</span>
        </div>
      )}

      {runtime.feedbackMessage && !runtime.sessionCompleteBanner && (
        <div className="rounded-xl border border-[#C5D7FF]/20 bg-[#071B45] px-3 py-2 text-[11px] text-[#C5D7FF]">
          {runtime.feedbackMessage}
        </div>
      )}

      {/* Presets & Custom Duration Input */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#C5D7FF]">
          <span>Select Timer Preset</span>
          {isDurationLocked && (
            <span className="text-[10px] text-amber-300">
              Pause or Reset to edit
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => {
            const isSelected = selectedPresetKey === p.key;
            return (
              <button
                key={p.key}
                type="button"
                disabled={p.disabled || isDurationLocked}
                onClick={() => handleSelectPreset(p.key, p.seconds)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                    : 'bg-[#071B45] border-[#C5D7FF]/25 text-[#C5D7FF] hover:border-[#3B82F6]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <label className="block space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Custom Duration (Minutes)</span>
          <input
            type="number"
            min={1}
            step={1}
            disabled={isDurationLocked}
            value={customMinutesInput}
            onChange={(e) => handleCustomMinutesChange(e.target.value)}
            placeholder="Minutes"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white disabled:opacity-50"
          />
        </label>

        {validationError && (
          <div
            role="alert"
            className="rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-[11px] text-red-200"
          >
            {validationError}
          </div>
        )}
      </div>

      {/* Controls: Orange for Start/Resume, Blue/Slate for Pause/Reset, Red for Stop */}
      <div className="flex flex-wrap gap-2">
        {!isRunning && !isPaused && (
          <button
            type="button"
            disabled={
              busy ||
              Boolean(validationError) ||
              remainingLectureSeconds <= 0
            }
            onClick={() => void handleStart()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F98F08] px-3 py-2 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b] disabled:opacity-45 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Start
          </button>
        )}

        {isRunning && (
          <button
            type="button"
            onClick={handlePause}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-3 py-2 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" />
            Pause
          </button>
        )}

        {isPaused && (
          <button
            type="button"
            onClick={handleResume}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F98F08] px-3 py-2 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b] cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Resume
          </button>
        )}

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#06B6D4]/45 bg-[#102C5C] px-3 py-2 text-xs font-semibold text-white hover:border-[#06B6D4] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#06B6D4]" />
          Reset
        </button>

        {(isRunning || isPaused) && (
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
          >
            <Square className="h-3.5 w-3.5" />
            Stop
          </button>
        )}
      </div>

      {/* Saved Lecture Study History */}
      {history.length > 0 && (
        <div className="pt-3 border-t border-[#C5D7FF]/15 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#C5D7FF]">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-[#3B82F6]" />
              Lecture Study History ({history.length})
            </span>
            {runtime.lectureCompleted && (
              <span className="text-emerald-300">Completed ✓</span>
            )}
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {history.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/10 px-2.5 py-2 text-[11px] space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    {new Date(item.startedAt).toLocaleString()}
                  </span>
                  <span
                    className={`font-bold ${
                      item.status === 'COMPLETED'
                        ? 'text-emerald-300'
                        : item.status === 'STOPPED' || item.status === 'EXPIRED'
                          ? 'text-red-300'
                          : 'text-blue-300'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="text-[#C5D7FF]">
                  Timer: {formatDurationHMS(item.selectedTimerSeconds)} • Actual:{' '}
                  {formatDurationHMS(item.actualStudySeconds)} • Pos:{' '}
                  {formatDurationHMS(item.startPositionSeconds)} →{' '}
                  {formatDurationHMS(item.lastPositionSeconds)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
});
