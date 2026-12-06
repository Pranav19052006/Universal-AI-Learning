import type {
  LectureStudyTimerStateDTO,
  LearningResourceDTO,
} from '@universal-ai-learning/shared';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FolderKanban,
  Layers,
  MessageSquare,
  Pause,
  Play,
  PlaySquare,
  RotateCcw,
  Timer,
  Youtube,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  formatDurationHMS,
  getRemainingLectureSeconds,
  lectureTimerApi,
} from '../../lib/lectureTimerEngine';
import { plannerApi } from '../../lib/plannerApi';
import { studyTrackerApi } from '../../lib/studyTrackerApi';

interface DashboardLectureCardProps {
  latestLecture: LearningResourceDTO | null;
  totalLecturesCount: number;
  completedLecturesCount: number;
  onStudyLogged?: () => void | Promise<void>;
}

function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|live\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  );
  return match?.[1] ?? null;
}

function resolvePlatformLabel(resource: LearningResourceDTO | null): string {
  if (!resource) return 'PW Batch & YouTube';
  const domain = resource.source?.domain?.toLowerCase() ?? '';
  if (
    resource.sourcePlatform === 'PHYSICS_WALLAH' ||
    domain.includes('pw.live') ||
    domain.includes('physicswallah') ||
    resource.tags.some((t) => t.toLowerCase() === 'pw-batch')
  ) {
    return 'PW Batch';
  }
  if (
    resource.sourcePlatform === 'YOUTUBE' ||
    resource.resourceType === 'YOUTUBE_LINK'
  ) {
    return 'YouTube';
  }
  return resource.source?.platformName || 'Lecture';
}

export function DashboardLectureCard({
  latestLecture,
  totalLecturesCount,
  completedLecturesCount,
  onStudyLogged,
}: DashboardLectureCardProps) {
  const { lang, t } = useLanguage();
  const [timerState, setTimerState] = useState<LectureStudyTimerStateDTO | null>(null);
  const [targetMinutes, setTargetMinutes] = useState<number>(30);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [running, setRunning] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [timerStatusMsg, setTimerStatusMsg] = useState<string | null>(null);
  const tickRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    if (!latestLecture) {
      setTimerState(null);
      return;
    }
    lectureTimerApi
      .getState(latestLecture.id)
      .then((res) => {
        if (!active) return;
        setTimerState(res);
      })
      .catch(() => {
        if (!active) return;
        setTimerState(null);
      });
    return () => {
      active = false;
    };
  }, [latestLecture?.id]);

  useEffect(() => {
    if (!running) {
      if (tickRef.current) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }
    tickRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => {
      if (tickRef.current) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
  }, [running]);

  const ytId = extractYouTubeId(latestLecture?.externalUrl);
  const platformLabel = resolvePlatformLabel(latestLecture);

  const playbackSummary = useMemo(() => {
    if (!timerState || timerState.totalDurationSeconds <= 0) {
      return {
        hasRealTelemetry: false,
        percent: 0,
        remainingSeconds: 0,
        savedPosLabel:
          timerState && timerState.lastPositionSeconds > 0
            ? formatDurationHMS(timerState.lastPositionSeconds)
            : null,
      };
    }
    const percent = Math.min(
      100,
      Math.max(
        0,
        Math.round(
          (timerState.lastPositionSeconds / timerState.totalDurationSeconds) * 100,
        ),
      ),
    );
    return {
      hasRealTelemetry: true,
      percent,
      remainingSeconds: getRemainingLectureSeconds(
        timerState.totalDurationSeconds,
        timerState.lastPositionSeconds,
      ),
      savedPosLabel: `${formatDurationHMS(timerState.lastPositionSeconds)} / ${formatDurationHMS(timerState.totalDurationSeconds)}`,
    };
  }, [timerState]);

  const remainingCountdownSeconds = Math.max(0, targetMinutes * 60 - elapsedSeconds);

  async function persistStudyElapsed(secondsToLog: number) {
    const mins = Math.round(secondsToLog / 60);
    if (mins < 1 || savingSession) return;
    setSavingSession(true);
    try {
      const subject = latestLecture?.subjectName ?? 'General';
      const topic = latestLecture?.title ?? 'Focused Study Session';
      await Promise.all([
        studyTrackerApi.recordActivity({ minutes: mins, subject, topic }),
        plannerApi.logSession({
          subjectName: subject,
          topicTitle: topic,
          activityType: latestLecture ? 'WATCH_LECTURE' : 'LEARN_CONCEPT',
          durationMinutes: mins,
          notes: 'Logged from Dashboard Smart Study Timer',
        }),
      ]);
      setTimerStatusMsg(
        lang === 'hi'
          ? `${mins} मिनट की पढ़ाई सहेजी गई`
          : `Saved ${mins} min study session`,
      );
      await Promise.resolve(onStudyLogged?.());
    } catch {
      setTimerStatusMsg(
        lang === 'hi'
          ? 'अध्ययन लॉग सहेजने में त्रुटि'
          : 'Could not sync study log to server',
      );
    } finally {
      setSavingSession(false);
    }
  }

  function handlePauseTimer() {
    setRunning(false);
    if (elapsedSeconds >= 60) {
      void persistStudyElapsed(elapsedSeconds);
    }
  }

  function handleResetTimer() {
    const prevElapsed = elapsedSeconds;
    setRunning(false);
    setElapsedSeconds(0);
    if (prevElapsed >= 60) {
      void persistStudyElapsed(prevElapsed);
    } else {
      setTimerStatusMsg(null);
    }
  }

  const shortcutTiles = [
    {
      label: lang === 'hi' ? 'मेरे बैच' : 'My Batches',
      to: '/lectures?filter=pw',
      icon: BookOpen,
    },
    {
      label: lang === 'hi' ? 'YouTube लेक्चर' : 'YouTube Lectures',
      to: '/lectures?filter=youtube',
      icon: Youtube,
    },
    {
      label: lang === 'hi' ? 'हालिया लेक्चर' : 'Recent Lectures',
      to: '/lectures?filter=recent',
      icon: Clock,
    },
    {
      label: lang === 'hi' ? 'विषय-वार' : 'Subject-wise',
      to: '/lectures?group=subject',
      icon: FolderKanban,
    },
    {
      label: lang === 'hi' ? 'अध्याय-वार' : 'Chapter-wise',
      to: '/lectures?group=chapter',
      icon: Layers,
    },
    {
      label: lang === 'hi' ? 'AI डाउट सहायक' : 'AI Doubt Assistant',
      to: '/ai/tutor',
      icon: MessageSquare,
    },
  ];

  return (
    <section
      aria-label="Lecture Learning Section"
      className="h-full rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-sm overflow-hidden flex flex-col justify-between transition hover:shadow-md"
    >
      <div>
        {/* Card Header */}
        <div className="bg-[#082B63] px-5 py-4 text-[#FFFFFF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF9418] text-[#061D43]">
              <PlaySquare className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                {t('sectionLecture')}
              </h2>
              <p className="text-[11px] text-[#C7DCFF]">
                {totalLecturesCount} {lang === 'hi' ? 'लेक्चर' : 'lectures'} •{' '}
                {completedLecturesCount} {lang === 'hi' ? 'पूर्ण' : 'completed'}
              </p>
            </div>
          </div>

          <Link
            to="/lectures"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#061D43] border border-white/20 px-3.5 py-2 text-xs font-bold text-white hover:bg-[#FF9418] hover:text-[#061D43] hover:border-[#FF9418] transition"
          >
            {t('openLectureDashboard')}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="p-5 space-y-4">
          {/* Continue Learning Block */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 rounded-2xl border border-slate-200 bg-[#F3F6FB] p-3.5 items-center">
            <Link
              to={latestLecture ? `/resources/${latestLecture.id}` : '/lectures'}
              className="sm:col-span-5 group relative aspect-video w-full rounded-xl overflow-hidden bg-[#061D43] flex items-center justify-center shadow-xs"
            >
              {ytId ? (
                <img
                  src={`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`}
                  alt={latestLecture?.title ?? 'Lecture preview'}
                  className="h-full w-full object-cover opacity-90 group-hover:scale-105 transition duration-300"
                />
              ) : (
                <PlaySquare className="h-10 w-10 text-[#C7DCFF]/60" />
              )}
              <span className="absolute inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FF9418] text-[#061D43] shadow-md group-hover:scale-110 transition">
                <Play className="h-4 w-4 fill-current ml-0.5" />
              </span>
            </Link>

            <div className="sm:col-span-7 space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-full bg-[#082B63]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#082B63]">
                  {t('continueLearning')}
                </span>
                <span className="inline-flex items-center rounded-full bg-[#FF9418]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#082B63]">
                  {platformLabel}
                </span>
              </div>

              <div className="text-sm sm:text-base font-extrabold text-[#082B63] line-clamp-2 leading-snug">
                {latestLecture?.title ??
                  (lang === 'hi'
                    ? 'YouTube या PW बैच लेक्चर जोड़कर पढ़ाई शुरू करें'
                    : 'Add a PW Batch or YouTube lecture to begin')}
              </div>

              <div className="text-xs text-slate-600 truncate">
                {latestLecture
                  ? `${latestLecture.subjectName ?? 'General Syllabus'}${
                      latestLecture.examName ? ` • ${latestLecture.examName}` : ''
                    }`
                  : lang === 'hi'
                    ? 'कोई सहेजा गया लेक्चर नहीं'
                    : 'No lecture selected yet'}
              </div>

              {/* Actual Playback Progress */}
              {playbackSummary.hasRealTelemetry ? (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#082B63]">
                    <span>{playbackSummary.savedPosLabel}</span>
                    <span className="text-[#22B573]">{playbackSummary.percent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#22B573] transition-all"
                      style={{ width: `${playbackSummary.percent}%` }}
                    />
                  </div>
                </div>
              ) : (
                playbackSummary.savedPosLabel && (
                  <div className="text-[11px] font-medium text-slate-500">
                    Saved position: {playbackSummary.savedPosLabel}
                  </div>
                )
              )}

              <div className="pt-1 flex flex-wrap gap-2">
                <Link
                  to={latestLecture ? `/resources/${latestLecture.id}` : '/lectures'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF9418] px-3.5 py-2 text-xs font-extrabold text-[#061D43] hover:opacity-95 transition shadow-xs"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {latestLecture ? 'Resume Lecture' : t('continueLearning')}
                </Link>
                <Link
                  to="/lectures"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#082B63] hover:border-[#082B63] transition"
                >
                  All Lectures ({totalLecturesCount})
                </Link>
              </div>
            </div>
          </div>

          {/* Inline Smart Study Timer */}
          <div
            aria-label="Dashboard Smart Study Timer"
            className="rounded-2xl border border-slate-200 bg-[#F3F6FB] p-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#082B63] text-[#FF9418] flex items-center justify-center shrink-0">
                <Timer className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  {lang === 'hi' ? 'स्मार्ट अध्ययन टाइमर' : 'Smart Study Timer'}
                </div>
                <div className="flex items-baseline gap-2">
                  <span
                    data-testid="dashboard-timer-clock"
                    className="text-lg sm:text-xl font-black text-[#082B63] tabular-nums"
                  >
                    {formatDurationHMS(remainingCountdownSeconds)}
                  </span>
                  {playbackSummary.hasRealTelemetry && (
                    <span className="text-[11px] font-semibold text-[#22B573]">
                      {formatDurationHMS(playbackSummary.remainingSeconds)} left in lecture
                    </span>
                  )}
                </div>
                {timerStatusMsg && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#22B573]">
                    <CheckCircle2 className="h-3 w-3" />
                    {timerStatusMsg}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {!running && (
                <select
                  aria-label="Study timer target duration"
                  value={targetMinutes}
                  onChange={(e) => {
                    setTargetMinutes(Number(e.target.value));
                    setElapsedSeconds(0);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#082B63] focus:border-[#FF9418] focus:outline-none"
                >
                  <option value={15}>15m</option>
                  <option value={25}>25m</option>
                  <option value={30}>30m</option>
                  <option value={45}>45m</option>
                  <option value={60}>60m</option>
                </select>
              )}

              {!running ? (
                <button
                  type="button"
                  onClick={() => {
                    setTimerStatusMsg(null);
                    setRunning(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#22B573] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95 transition cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Start
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePauseTimer}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#FF9418] px-3 py-1.5 text-xs font-bold text-[#061D43] hover:opacity-95 transition cursor-pointer"
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </button>
              )}

              <button
                type="button"
                onClick={handleResetTimer}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#082B63] hover:border-[#082B63] transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* 6 Shortcut Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {shortcutTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.label}
                  to={tile.to}
                  className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-[#082B63] hover:border-[#FF9418] hover:bg-[#FFF7ED] transition"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#082B63] group-hover:text-[#FF9418] transition-colors" />
                  <span className="leading-snug">{tile.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
