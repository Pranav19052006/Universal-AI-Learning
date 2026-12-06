import type {
  ConnectedBatchDTO,
  ExtractedPageContentDTO,
  LearningResourceDTO,
  TranscriptSegmentDTO,
} from '@universal-ai-learning/shared';
import {
  BookOpen,
  ExternalLink,
  Layers,
  Loader2,
  Play,
  Tv,
  Video,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ImportLearningMaterialPanel } from '../components/ImportLearningMaterialPanel';
import {
  isPlayableTelemetrySupported,
  LectureVideoPlayer,
  type LecturePlayerHandle,
} from '../components/LectureVideoPlayer';
import {
  MyPwBatchesSection,
  type ActivePwLectureSelection,
} from '../components/MyPwBatchesSection';
import {
  SmartLectureStudyTimer,
  type SmartLectureTimerHandle,
} from '../components/SmartLectureStudyTimer';
import {
  LectureClassroomTabs,
  type ClassroomWorkspaceTab,
} from '../components/lecture/LectureClassroomTabs';
import { usePageMeta } from '../hooks/usePageMeta';
import { ApiClientError, apiRequest } from '../lib/apiClient';
import { formatDurationHMS } from '../lib/lectureTimerEngine';

type LectureFilterTab =
  | 'ALL'
  | 'PW_BATCHES'
  | 'YOUTUBE'
  | 'RECENT'
  | 'SUBJECT'
  | 'CHAPTER';

function isPwResource(r: LearningResourceDTO): boolean {
  const domain = r.source?.domain?.toLowerCase() ?? '';
  const platformName = r.source?.platformName?.toLowerCase() ?? '';
  return (
    r.sourcePlatform === 'PHYSICS_WALLAH' ||
    r.source?.platformCode === 'PHYSICS_WALLAH' ||
    domain.includes('pw.live') ||
    domain.includes('physicswallah') ||
    platformName.includes('physics wallah') ||
    r.tags.some((t) => t.toLowerCase() === 'pw-batch')
  );
}

function isYouTubeResource(r: LearningResourceDTO): boolean {
  return (
    r.sourcePlatform === 'YOUTUBE' ||
    r.source?.platformCode === 'YOUTUBE' ||
    r.resourceType === 'YOUTUBE_LINK'
  );
}

function isLectureResource(r: LearningResourceDTO): boolean {
  return (
    r.resourceType === 'YOUTUBE_LINK' ||
    r.resourceType === 'WEBSITE_LINK' ||
    r.resourceType === 'VIDEO' ||
    r.resourceType === 'AUDIO' ||
    Boolean(r.source?.platformCode)
  );
}

export function LecturesDashboardPage() {
  usePageMeta(
    'Lecture Classroom • VIDYA × VIGYAN',
    'PW Batch and YouTube lectures with Study Timer, Notes, AI Doubt Solver, Mind Map, Quiz, and Transcript.',
  );

  const [searchParams] = useSearchParams();
  const initialTab: LectureFilterTab = useMemo(() => {
    const f = searchParams.get('filter')?.toUpperCase();
    const g = searchParams.get('group')?.toUpperCase();
    if (f === 'YOUTUBE') return 'YOUTUBE';
    if (f === 'RECENT') return 'RECENT';
    if (f === 'PW') return 'PW_BATCHES';
    if (g === 'SUBJECT') return 'SUBJECT';
    if (g === 'CHAPTER') return 'CHAPTER';
    return 'PW_BATCHES';
  }, [searchParams]);

  const requestedLinkId = searchParams.get('linkId') ?? '';

  const [tab, setTab] = useState<LectureFilterTab>(initialTab);
  const [classroomTab, setClassroomTab] =
    useState<ClassroomWorkspaceTab>('NOTES');
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [activePwContext, setActivePwContext] =
    useState<ActivePwLectureSelection | null>(null);
  const [pwRefreshSignal, setPwRefreshSignal] = useState(0);
  const [restoredPos, setRestoredPos] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Extracted transcript/content for active lecture
  const [activeContent, setActiveContent] = useState<ExtractedPageContentDTO[]>([]);
  const [contentLoading, setContentLoading] = useState(false);

  // Quick YouTube URL loader right inside YouTube tab
  const [quickYtUrl, setQuickYtUrl] = useState('');
  const [importingYt, setImportingYt] = useState(false);
  const [ytImportError, setYtImportError] = useState<string | null>(null);

  const playerRef = useRef<LecturePlayerHandle | null>(null);
  const timerRef = useRef<SmartLectureTimerHandle | null>(null);

  const isPwClassroomMode = tab === 'PW_BATCHES';

  const loadLectures = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiRequest<LearningResourceDTO[]>(
        '/resources?limit=50',
      );
      const filtered = list.filter(isLectureResource);
      setResources(filtered);
      setSelectedId((prev) => {
        if (prev && filtered.some((item) => item.id === prev)) return prev;
        return filtered[0]?.id ?? '';
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to load lecture classroom resources.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLectures();
  }, [loadLectures]);

  // Auto-open requested ?linkId=... PW Batch lecture when navigated from /integrations/pw
  useEffect(() => {
    if (!requestedLinkId) return;
    let active = true;
    (async () => {
      try {
        const [batches, opened] = await Promise.all([
          apiRequest<ConnectedBatchDTO[]>('/integrations/pw/batches'),
          apiRequest<{
            link: ConnectedBatchDTO['links'][number];
            resource: LearningResourceDTO | null;
          }>(`/integrations/pw/links/${requestedLinkId}/open-workspace`, {
            method: 'POST',
          }),
        ]);
        if (!active || !opened.resource) return;
        const matchedBatch =
          batches.find((b) => b.id === opened.link.batchId) ?? batches[0];
        if (!matchedBatch) return;
        setActivePwContext({
          batch: matchedBatch,
          link: opened.link,
          resource: opened.resource,
        });
        setResources((prev) => [
          opened.resource!,
          ...prev.filter((r) => r.id !== opened.resource!.id),
        ]);
        setSelectedId(opened.resource.id);
        setRestoredPos(opened.link.lastPositionSeconds ?? 0);
        setTab('PW_BATCHES');
      } catch {
        // ignore invalid deep-link safely
      }
    })();
    return () => {
      active = false;
    };
  }, [requestedLinkId]);

  // Filtered lecture list based on selected source / filter tab
  const visibleLectures = useMemo(() => {
    if (tab === 'YOUTUBE') {
      return resources.filter(isYouTubeResource);
    }
    if (tab === 'PW_BATCHES') {
      return resources.filter(isPwResource);
    }
    if (tab === 'RECENT') {
      return [...resources].sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    }
    return resources;
  }, [resources, tab]);

  // Resolve currently active lecture in classroom player
  const activeLecture = useMemo(() => {
    if (activePwContext?.resource && tab === 'PW_BATCHES') {
      return activePwContext.resource;
    }
    const exactMatch = visibleLectures.find((r) => r.id === selectedId);
    if (exactMatch) return exactMatch;
    if (visibleLectures.length > 0) return visibleLectures[0];
    return resources.find((r) => r.id === selectedId) ?? null;
  }, [activePwContext, visibleLectures, selectedId, resources, tab]);

  // Load extracted content/transcript when active lecture changes
  useEffect(() => {
    if (!activeLecture?.id) {
      setActiveContent([]);
      return;
    }
    let active = true;
    setContentLoading(true);
    apiRequest<{ content: ExtractedPageContentDTO[] }>(
      `/resources/${activeLecture.id}/content`,
    )
      .then((res) => {
        if (active) setActiveContent(res.content ?? []);
      })
      .catch(() => {
        if (active) setActiveContent([]);
      })
      .finally(() => {
        if (active) setContentLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeLecture?.id]);

  // Group lectures by Subject / Chapter when those tabs are chosen
  const groupedLectures = useMemo(() => {
    const groups = new Map<string, LearningResourceDTO[]>();
    for (const r of visibleLectures) {
      const key =
        tab === 'SUBJECT'
          ? r.subjectName || 'General Subject'
          : tab === 'CHAPTER'
            ? r.chapterTitle || 'General Chapter'
            : 'All Lectures';
      const arr = groups.get(key) ?? [];
      arr.push(r);
      groups.set(key, arr);
    }
    return Array.from(groups.entries());
  }, [visibleLectures, tab]);

  const activeLectureText = useMemo(() => {
    const fromTranscript = activeLecture?.transcript?.transcriptText?.trim() ?? '';
    if (fromTranscript.length > 0) return fromTranscript;
    return activeContent
      .map((c) => c.contentText)
      .join('\n\n')
      .trim();
  }, [activeLecture?.transcript?.transcriptText, activeContent]);

  const transcriptSegments: TranscriptSegmentDTO[] = useMemo(
    () => activeLecture?.transcript?.segments ?? [],
    [activeLecture?.transcript?.segments],
  );

  const hasAccessibleTranscript = useMemo(() => {
    if (!activeLecture) return false;
    const status = activeLecture.transcript?.availabilityStatus;
    if (status === 'RETRIEVED' || status === 'UPLOADED') {
      return activeLectureText.length >= 20;
    }
    return activeLectureText.length >= 40;
  }, [activeLecture, activeLectureText]);

  const telemetrySupported = activeLecture
    ? isPlayableTelemetrySupported(activeLecture)
    : false;

  async function handleQuickYouTubeImport(e: FormEvent) {
    e.preventDefault();
    const cleaned = quickYtUrl.trim();
    if (!cleaned) return;
    setImportingYt(true);
    setYtImportError(null);
    try {
      const created = await apiRequest<LearningResourceDTO>(
        '/resources/import-url',
        {
          method: 'POST',
          body: JSON.stringify({
            url: cleaned,
            importMode: 'YOUTUBE_LECTURE',
          }),
        },
      );
      setResources((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      setActivePwContext(null);
      setSelectedId(created.id);
      setRestoredPos(0);
      setTab('YOUTUBE');
      setQuickYtUrl('');
    } catch (err) {
      setYtImportError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Unable to load this YouTube URL. Ensure it is a valid public link.',
      );
    } finally {
      setImportingYt(false);
    }
  }

  async function handleActiveLectureUpdated(updated: LearningResourceDTO) {
    setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    if (activePwContext?.resource.id === updated.id) {
      setActivePwContext((prev) =>
        prev ? { ...prev, resource: updated } : null,
      );
    }
    try {
      const res = await apiRequest<{ content: ExtractedPageContentDTO[] }>(
        `/resources/${updated.id}/content`,
      );
      setActiveContent(res.content ?? []);
    } catch {
      // keep existing state safely
    }
  }

  const handleSelectPwForPlayer = (selection: ActivePwLectureSelection) => {
    setActivePwContext(selection);
    setResources((prev) => [
      selection.resource,
      ...prev.filter((r) => r.id !== selection.resource.id),
    ]);
    setSelectedId(selection.resource.id);
    setRestoredPos(selection.link.lastPositionSeconds ?? 0);
    setTab('PW_BATCHES');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {/* ================= 1. TOP LECTURE CLASSROOM SELECTOR ================= */}
        <header className="rounded-3xl bg-gradient-to-br from-[#071B45] via-[#00205C] to-[#0B2A6B] border border-[#06B6D4]/30 p-4 sm:p-5 shadow-lg space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Lecture Classroom
            </h1>

            {/* PW Batch vs YouTube Top Selector Buttons */}
            <div
              role="group"
              aria-label="Lecture Source Switcher"
              className="grid grid-cols-2 sm:inline-flex rounded-2xl border border-[#06B6D4]/40 bg-[#071B45] p-1 gap-1 shadow-inner shrink-0"
            >
              <button
                type="button"
                aria-pressed={isPwClassroomMode}
                onClick={() => {
                  setTab('PW_BATCHES');
                  const firstPw = resources.find(isPwResource);
                  if (firstPw && !activePwContext) {
                    setSelectedId(firstPw.id);
                    setRestoredPos(0);
                  }
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                  isPwClassroomMode
                    ? 'bg-gradient-to-r from-[#F98F08] to-[#f59e0b] text-[#00205C] shadow-md'
                    : 'text-[#C7DCFF] hover:text-white hover:bg-[#102C5C]'
                }`}
              >
                <Layers className="h-4 w-4" />
                <span>PW Batch</span>
              </button>

              <button
                type="button"
                aria-pressed={tab === 'YOUTUBE'}
                onClick={() => {
                  setTab('YOUTUBE');
                  setActivePwContext(null);
                  const ytMatch = resources.find(isYouTubeResource);
                  if (ytMatch) {
                    setSelectedId(ytMatch.id);
                    setRestoredPos(0);
                  }
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                  tab === 'YOUTUBE'
                    ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-[0_0_16px_rgba(6,182,212,0.35)]'
                    : 'text-[#C7DCFF] hover:text-white hover:bg-[#102C5C]'
                }`}
              >
                <Tv className="h-4 w-4" />
                <span>YouTube</span>
              </button>
            </div>
          </div>

          {/* Quick Source Sub-bar: Secondary Library Filters + Active Lecture Switcher / Quick YouTube URL Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'All Lectures' },
                  { id: 'RECENT', label: 'Recent' },
                  { id: 'SUBJECT', label: 'By Subject' },
                  { id: 'CHAPTER', label: 'By Chapter' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTab(f.id)}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    tab === f.id
                      ? 'bg-[#3B82F6] text-white'
                      : 'border border-[#C5D7FF]/20 bg-[#071B45] text-[#C7DCFF] hover:border-[#06B6D4]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {tab === 'YOUTUBE' ? (
              <form
                onSubmit={(e) => void handleQuickYouTubeImport(e)}
                className="flex flex-wrap items-center gap-2 flex-1 lg:max-w-xl"
              >
                <input
                  type="url"
                  value={quickYtUrl}
                  onChange={(e) => setQuickYtUrl(e.target.value)}
                  placeholder="Paste YouTube URL..."
                  aria-label="YouTube lecture URL"
                  className="flex-1 min-w-[200px] rounded-xl border border-[#06B6D4]/40 bg-[#071B45] px-3 py-2 text-xs text-white placeholder:text-[#C5D7FF]/55"
                />
                <button
                  type="submit"
                  disabled={importingYt || !quickYtUrl.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-3.5 py-2 text-xs font-extrabold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {importingYt ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                  Load YouTube
                </button>
              </form>
            ) : (
              visibleLectures.length > 0 && (
                <label className="flex items-center gap-2 text-xs text-[#C7DCFF]">
                  <span className="shrink-0 font-semibold">Switch Lecture:</span>
                  <select
                    aria-label="Select active lecture in classroom"
                    value={activeLecture?.id ?? ''}
                    onChange={(e) => {
                      const chosen = resources.find((r) => r.id === e.target.value);
                      setActivePwContext(null);
                      setSelectedId(e.target.value);
                      setRestoredPos(0);
                      if (chosen && isYouTubeResource(chosen) && tab === 'PW_BATCHES') {
                        setTab('YOUTUBE');
                      }
                    }}
                    className="max-w-xs sm:max-w-sm rounded-xl border border-[#06B6D4]/35 bg-[#071B45] px-3 py-1.5 text-xs text-white"
                  >
                    {visibleLectures.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </label>
              )
            )}
          </div>

          {ytImportError && (
            <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs text-rose-200">
              {ytImportError}
            </div>
          )}
        </header>

        {error && (
          <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* ================= 2 & 3. MAIN PLAYER (CENTRE) + STUDY TIMER (RIGHT) ================= */}
        {activeLecture ? (
          <div className="space-y-5">
            {/* Active Lecture Context Pill Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#3B82F6]/30 bg-[#071B45] px-4 py-2 text-xs shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                {activePwContext || isPwResource(activeLecture) ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F98F08] px-2.5 py-0.5 text-[10px] font-extrabold text-[#00205C]">
                    PW Batch Lecture
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#3B82F6]/25 border border-[#06B6D4]/40 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200">
                    YouTube
                  </span>
                )}

                {activePwContext?.link.teacherName && (
                  <span className="text-[#F98F08] font-semibold">
                    Teacher: {activePwContext.link.teacherName}
                  </span>
                )}

                {activePwContext && (
                  <span className="rounded-full bg-[#102C5C] border border-white/15 px-2.5 py-0.5 text-[10px] text-[#C7DCFF]">
                    {activePwContext.batch.batchName}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeLecture.externalUrl && (
                  <a
                    href={activeLecture.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#C5D7FF]/25 bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-[#C7DCFF] hover:border-[#06B6D4] hover:text-white"
                  >
                    Open Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <Link
                  to={`/resources/${activeLecture.id}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#06B6D4]/40 bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1A6290]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#06B6D4]" />
                  Details
                </Link>
              </div>
            </div>

            {/* Responsive Split: Centre Video Player (lg:8 cols) + Right Study Timer & Progress (lg:4 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 space-y-4">
                <LectureVideoPlayer
                  ref={playerRef}
                  resource={activeLecture}
                  initialPositionSeconds={restoredPos}
                  teacherName={activePwContext?.link.teacherName ?? null}
                  knownDurationSeconds={
                    (activePwContext?.link.durationMinutes ?? 0) * 60
                  }
                  onDurationReady={(dur) =>
                    timerRef.current?.handleDurationReady(dur)
                  }
                  onPositionUpdate={(pos) =>
                    timerRef.current?.handlePositionUpdate(pos)
                  }
                  onPlay={(pos) => timerRef.current?.handleVideoPlay(pos)}
                  onPause={(pos) => timerRef.current?.handleVideoPause(pos)}
                  onEnded={() => timerRef.current?.handleVideoEnded()}
                  onSeek={(prevPos, newPos) =>
                    timerRef.current?.handleSeek(prevPos, newPos)
                  }
                />
              </div>

              <div id="progress" className="lg:col-span-4">
                <SmartLectureStudyTimer
                  ref={timerRef}
                  resourceId={activeLecture.id}
                  lectureTitle={activeLecture.title}
                  playerRef={playerRef}
                  telemetrySupported={telemetrySupported}
                  knownDurationMinutes={
                    activePwContext?.link.durationMinutes ?? null
                  }
                  initialSavedPositionSeconds={
                    activePwContext?.link.lastPositionSeconds ?? 0
                  }
                  onRestoredPosition={(pos) => setRestoredPos(pos)}
                  onProgressSynced={(snap) => {
                    if (activePwContext) {
                      setActivePwContext((prev) =>
                        prev
                          ? {
                              ...prev,
                              link: {
                                ...prev.link,
                                lastPositionSeconds: snap.lastPositionSeconds,
                                watchedSeconds: snap.actualStudySeconds,
                                isCompleted: snap.lectureCompleted,
                                progressMode: snap.progressMode,
                              },
                            }
                          : null,
                      );
                      void apiRequest(
                        `/integrations/pw/links/${activePwContext.link.id}`,
                        {
                          method: 'PATCH',
                          body: JSON.stringify({
                            lastPositionSeconds: snap.lastPositionSeconds,
                            watchedSeconds: snap.actualStudySeconds,
                            isCompleted: snap.lectureCompleted,
                            progressMode: snap.progressMode,
                          }),
                        },
                      )
                        .then(() => setPwRefreshSignal((n) => n + 1))
                        .catch(() => {});
                    }
                  }}
                />
              </div>
            </div>

            {/* ================= 4. INTERACTIVE LECTURE WORKSPACE TABS BELOW PLAYER ================= */}
            <LectureClassroomTabs
              activeLecture={activeLecture}
              activeLectureText={activeLectureText}
              transcriptSegments={transcriptSegments}
              hasTranscript={hasAccessibleTranscript}
              onLectureUpdated={handleActiveLectureUpdated}
              activeTab={classroomTab}
              onTabChange={setClassroomTab}
            />

            {/* Quick Deep Links to Full Dedicated Study Workspaces */}
            <div className="rounded-2xl border border-[#3B82F6]/30 bg-[#071B45] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-[#C7DCFF]">Open Full Tools:</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Detailed Notes',
                    to: `/ai/notes?resourceId=${activeLecture.id}&format=DETAILED`,
                  },
                  {
                    label: 'Short Notes',
                    to: `/ai/notes?resourceId=${activeLecture.id}&format=VERY_SHORT`,
                  },
                  {
                    label: 'Revision Notes',
                    to: `/ai/notes?resourceId=${activeLecture.id}&format=LAST_MINUTE_REVISION`,
                  },
                  {
                    label: 'Mind Maps',
                    to: `/ai/mind-maps?resourceId=${activeLecture.id}`,
                  },
                  {
                    label: 'Flashcards',
                    to: `/ai/flashcards?resourceId=${activeLecture.id}`,
                  },
                  {
                    label: 'Practice Qs',
                    to: `/ai/quizzes?resourceId=${activeLecture.id}`,
                  },
                  { label: 'DPPs', to: '/exams/dpp' },
                  { label: 'Chapter Test', to: '/exams/generator' },
                  {
                    label: 'Ask AI Doubts',
                    to: `/ai/tutor?resourceId=${activeLecture.id}`,
                  },
                ].map((tool) => (
                  <Link
                    key={tool.label}
                    to={tool.to}
                    className="rounded-xl border border-[#C5D7FF]/20 bg-[#102C5C] px-2.5 py-1 font-semibold text-white hover:border-[#06B6D4] transition"
                  >
                    {tool.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : loading ? (
          <div className="rounded-3xl bg-[#071B45] border border-[#06B6D4]/30 p-6 flex items-center justify-center gap-2 text-xs text-[#C7DCFF]">
            <Loader2 className="h-4 w-4 animate-spin text-[#06B6D4]" />
            Loading lectures...
          </div>
        ) : (
          <div className="rounded-3xl bg-[#071B45] border border-dashed border-[#06B6D4]/35 p-6 text-center space-y-2">
            <Video className="h-7 w-7 text-[#06B6D4] mx-auto" />
            <h2 className="text-sm sm:text-base font-extrabold text-white">
              {tab === 'YOUTUBE'
                ? 'Paste a YouTube URL above to begin'
                : 'Select a PW Batch lecture below or switch to YouTube'}
            </h2>
          </div>
        )}

        {/* ================= 5. SUBJECT / CHAPTER LECTURE SWITCHER GRID WHEN GROUPED ================= */}
        {visibleLectures.length > 0 &&
          (tab === 'SUBJECT' || tab === 'CHAPTER' || tab === 'ALL' || tab === 'RECENT' || tab === 'YOUTUBE') && (
            <section
              aria-label="Classroom Lecture Library"
              className="rounded-3xl bg-[#071B45] border border-[#3B82F6]/30 p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">
                  {tab === 'YOUTUBE'
                    ? 'YouTube Lectures in Classroom'
                    : tab === 'SUBJECT'
                      ? 'Lectures Grouped by Subject'
                      : tab === 'CHAPTER'
                        ? 'Lectures Grouped by Chapter'
                        : 'Available Classroom Lectures'}
                </h2>
                <span className="text-[11px] text-[#C7DCFF]">
                  {visibleLectures.length} lectures
                </span>
              </div>

              <div className="space-y-4">
                {groupedLectures.map(([groupName, groupItems]) => (
                  <div key={groupName} className="space-y-2">
                    {(tab === 'SUBJECT' || tab === 'CHAPTER') && (
                      <div className="text-xs font-bold text-cyan-300">
                        {groupName} ({groupItems.length})
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {groupItems.map((lec) => {
                        const isActive = lec.id === activeLecture?.id;
                        return (
                          <button
                            key={lec.id}
                            type="button"
                            onClick={() => {
                              setActivePwContext(null);
                              setSelectedId(lec.id);
                              setRestoredPos(0);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className={`text-left rounded-2xl border p-3.5 space-y-1.5 transition cursor-pointer ${
                              isActive
                                ? 'border-[#06B6D4] bg-[#102C5C] shadow-[0_0_16px_rgba(6,182,212,0.2)]'
                                : 'border-[#C5D7FF]/15 bg-[#0A2253] hover:border-[#3B82F6]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px]">
                              <span className="rounded-full bg-[#071B45] px-2 py-0.5 font-semibold text-cyan-200">
                                {isYouTubeResource(lec)
                                  ? 'YouTube'
                                  : isPwResource(lec)
                                    ? 'PW Batch'
                                    : lec.resourceType}
                              </span>
                              {lec.subjectName && (
                                <span className="text-[#C7DCFF] truncate">
                                  {lec.subjectName}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold text-white line-clamp-2">
                              {lec.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

        {/* ================= 6. MY PW BATCHES SECTION ================= */}
        {tab !== 'YOUTUBE' && (
          <MyPwBatchesSection
            activeLinkId={activePwContext?.link.id ?? null}
            onSelectLectureForPlayer={handleSelectPwForPlayer}
            refreshSignal={pwRefreshSignal}
          />
        )}

        {/* ================= 7. IMPORT LECTURE MATERIAL & SUBTITLE FALLBACK ================= */}
        <ImportLearningMaterialPanel
          compact
          onImported={(created) => {
            setResources((prev) => [
              created,
              ...prev.filter((item) => item.id !== created.id),
            ]);
            setActivePwContext(null);
            setSelectedId(created.id);
            setRestoredPos(0);
            if (isYouTubeResource(created)) {
              setTab('YOUTUBE');
            }
            void loadLectures();
          }}
        />
      </div>
    </AppShell>
  );
}
