import type {
  ComprehensiveAnalyticsDTO,
  DocumentExportHistoryDTO,
  ExamCountdownDTO,
  GeneratedNoteDTO,
  LearningGoalDTO,
  LearningResourceDTO,
  MindMapDTO,
  TestAttemptDTO,
} from '@universal-ai-learning/shared';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Brain,
  ClipboardCheck,
  Clock,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Flame,
  FolderKanban,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Link2,
  ListChecks,
  Network,
  Play,
  PlaySquare,
  Sparkles,
  Timer,
  TrendingUp,
  Youtube,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import { DailyMotivationCard } from '../components/DailyMotivationCard';
import { ExamCountdownCard } from '../components/ExamCountdownCard';
import { DashboardAnalyticsWidget } from '../components/dashboard/DashboardAnalyticsWidget';
import { DashboardLectureCard } from '../components/dashboard/DashboardLectureCard';
import { DashboardNotesPrepCard } from '../components/dashboard/DashboardNotesPrepCard';
import { DashboardTutorWidget } from '../components/dashboard/DashboardTutorWidget';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { aiApi } from '../lib/aiApi';
import { apiRequest } from '../lib/apiClient';
import { examApi } from '../lib/examApi';
import { exportApi } from '../lib/exportApi';
import { loadStudyTracker } from '../lib/localStudyTracker';
import { plannerApi } from '../lib/plannerApi';
import { studyTrackerApi } from '../lib/studyTrackerApi';

function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (parsed.searchParams.has('v')) {
      return parsed.searchParams.get('v');
    }
    const shortsMatch = /\/shorts\/([a-zA-Z0-9_-]+)/.exec(parsed.pathname);
    return shortsMatch?.[1] ?? null;
  } catch {
    return null;
  }
}

export function DashboardPage() {
  usePageMeta(
    'Main Study Dashboard — VIDYA × VIGYAN',
    'Personalized VIDYA × VIGYAN dashboard for lectures, AI notes, mind maps, flashcards, PYQs, mock tests, countdown, motivation, and analytics.',
  );

  const { profile } = useAuth();
  const { t, lang } = useLanguage();

  const [tracker, setTracker] = useState(() => loadStudyTracker());
  const [countdown, setCountdown] = useState<ExamCountdownDTO | null>(null);
  const [goals, setGoals] = useState<LearningGoalDTO[]>([]);
  const [analytics, setAnalytics] = useState<ComprehensiveAnalyticsDTO | null>(null);
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [exportHistory, setExportHistory] = useState<DocumentExportHistoryDTO[]>([]);
  const [savedNotes, setSavedNotes] = useState<GeneratedNoteDTO[]>([]);
  const [savedMindMaps, setSavedMindMaps] = useState<MindMapDTO[]>([]);
  const [testAttempts, setTestAttempts] = useState<TestAttemptDTO[]>([]);

  const refreshAll = useCallback(async () => {
    await Promise.allSettled([
      studyTrackerApi
        .fetchSnapshot()
        .then(({ trackerState }) => setTracker(trackerState))
        .catch(() => setTracker(loadStudyTracker())),
      plannerApi
        .getCountdown()
        .then((res) => setCountdown(res.countdown))
        .catch(() => setCountdown(null)),
      plannerApi
        .listGoals()
        .then((res) => setGoals(res.goals))
        .catch(() => setGoals([])),
      plannerApi
        .getAnalytics()
        .then((res) => setAnalytics(res.analytics))
        .catch(() => setAnalytics(null)),
      apiRequest<LearningResourceDTO[]>('/resources?limit=20')
        .then(setResources)
        .catch(() => setResources([])),
      exportApi
        .listHistory()
        .then((res) => setExportHistory(res.history ?? []))
        .catch(() => setExportHistory([])),
      aiApi
        .listNotes()
        .then((list) => setSavedNotes(list.slice(0, 5)))
        .catch(() => setSavedNotes([])),
      aiApi
        .listMindMaps()
        .then((list) => setSavedMindMaps(list.slice(0, 5)))
        .catch(() => setSavedMindMaps([])),
      examApi
        .listAttempts()
        .then((res) => setTestAttempts((res.attempts ?? []).slice(0, 8)))
        .catch(() => setTestAttempts([])),
    ]);
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const lectureResources = useMemo(
    () =>
      resources.filter(
        (r) =>
          r.resourceType === 'YOUTUBE_LINK' ||
          r.resourceType === 'WEBSITE_LINK' ||
          Boolean(r.externalUrl),
      ),
    [resources],
  );
  const latestLecture = lectureResources[0] ?? resources[0] ?? null;
  const latestYtId = extractYouTubeId(latestLecture?.externalUrl);

  const syllabusCompletedCount = tracker.syllabusCompletion.filter((s) => s.completed).length;
  const chapterCompletionPercent =
    tracker.syllabusCompletion.length > 0
      ? Math.round((syllabusCompletedCount / tracker.syllabusCompletion.length) * 100)
      : 0;

  const scoreTrendData = useMemo(() => {
    const attemptPoints = testAttempts
      .filter((a) => a.status !== 'IN_PROGRESS' && a.resultReport)
      .map((a) => ({
        date: a.submittedAt ? a.submittedAt.slice(0, 10) : a.startedAt.slice(0, 10),
        label: a.title.slice(0, 18),
        score: a.resultReport?.percentageScore ?? a.resultReport?.accuracyPercent ?? 0,
      }));
    const weeklyPoints = tracker.weeklyTestResults.map((w) => ({
      date: w.completedAt.slice(0, 10),
      label: w.title.slice(0, 18),
      score: w.scorePercent,
    }));
    return [...attemptPoints, ...weeklyPoints]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10);
  }, [testAttempts, tracker.weeklyTestResults]);

  const weeklyHours = ((analytics?.study.weeklyMinutes ?? 0) / 60).toFixed(1);
  const realAccuracy =
    scoreTrendData.length > 0
      ? `${Math.round(
          scoreTrendData.reduce((s, p) => s + p.score, 0) / scoreTrendData.length,
        )}%`
      : '—';

  const lectureSubLinks = [
    {
      label: lang === 'hi' ? 'जारी रखें' : 'Continue Learning',
      to: latestLecture ? `/resources/${latestLecture.id}` : '/lectures',
      icon: Play,
    },
    {
      label: lang === 'hi' ? 'मेरे बैच' : 'My Batches',
      to: '/integrations/pw',
      icon: Layers,
    },
    {
      label: lang === 'hi' ? 'YouTube लेक्चर' : 'YouTube Lectures',
      to: '/lectures?filter=YOUTUBE',
      icon: Youtube,
    },
    {
      label: lang === 'hi' ? 'हाल के लेक्चर' : 'Recent Lectures',
      to: '/lectures?filter=RECENT',
      icon: Clock,
    },
    {
      label: lang === 'hi' ? 'विषय-वार' : 'Subject-wise Lectures',
      to: '/lectures?group=SUBJECT',
      icon: BookOpen,
    },
    {
      label: lang === 'hi' ? 'अध्याय-वार' : 'Chapter-wise Lectures',
      to: '/lectures?group=CHAPTER',
      icon: FolderKanban,
    },
    {
      label: lang === 'hi' ? 'लेक्चर प्रगति' : 'Lecture Progress',
      to: '/lectures#progress',
      icon: TrendingUp,
    },
    {
      label: lang === 'hi' ? 'स्मार्ट स्टडी टाइमर' : 'Smart Study Timer',
      to: latestLecture ? `/resources/${latestLecture.id}#smart-timer` : '/lectures',
      icon: Timer,
    },
    {
      label: lang === 'hi' ? 'AI डाउट सहायक' : 'AI Doubt Assistant',
      to: latestLecture ? `/ai/tutor?resourceId=${latestLecture.id}` : '/ai/tutor',
      icon: Brain,
    },
  ];

  const prepShortcuts = [
    { label: 'Upload PDF', to: '/study-prep?action=upload&type=pdf', icon: FileText },
    { label: 'Upload PPT/PPTX', to: '/study-prep?action=upload&type=ppt', icon: FileSpreadsheet },
    { label: 'Upload DOCX', to: '/study-prep?action=upload&type=docx', icon: FileCode2 },
    { label: 'Upload Images', to: '/study-prep?action=upload&type=image', icon: ImageIcon },
    { label: 'Paste Content / URL', to: '/study-prep?action=url', icon: Link2 },
    { label: 'AI Detailed Notes', to: '/ai/notes?format=DETAILED', icon: FileText },
    { label: 'Short Notes', to: '/ai/notes?format=VERY_SHORT', icon: Sparkles },
    { label: 'Revision Notes', to: '/ai/notes?format=LAST_MINUTE_REVISION', icon: ListChecks },
    { label: 'Last-Minute Notes', to: '/ai/notes?format=LAST_MINUTE_REVISION', icon: Clock },
    { label: 'Formula Sheets', to: '/ai/notes?format=FORMULA_SHEET', icon: BookOpenCheck },
    { label: 'Mind Maps', to: '/ai/mind-maps', icon: Network },
    { label: 'Flashcards', to: '/ai/flashcards', icon: Layers },
    { label: 'Weekly Recap', to: '/study-prep?tab=recap&range=weekly', icon: BarChart3 },
    { label: 'Monthly Recap', to: '/study-prep?tab=recap&range=monthly', icon: BarChart3 },
    { label: 'PYQs', to: '/exams/pyqs', icon: BookOpen },
    { label: 'DPPs', to: '/exams/dpp', icon: Flame },
    { label: 'Expected Questions', to: '/ai/quizzes', icon: Sparkles },
    { label: 'Generate Tests', to: '/exams/mock-tests', icon: ClipboardCheck },
    { label: 'PDF Export', to: '/study-prep?tab=export&format=pdf', icon: Download },
    { label: 'PPT Export', to: '/study-prep?tab=export&format=pptx', icon: Download },
  ];

  const activeExamTitle =
    profile?.targetExamName?.trim() ||
    countdown?.goalTitle?.trim() ||
    goals[0]?.targetTitle?.trim() ||
    profile?.learningInterests?.[0]?.trim() ||
    null;
  const dailyStudyMinutes = profile?.dailyStudyMinutes || 90;
  const studentDisplayName = profile?.fullName?.trim() || 'Guest Learner';

  return (
    <AppShell surface="light">
      {/* Mountain-Climbing Welcome Banner */}
      <section
        aria-label="Student Welcome Banner"
        className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-[#FFFFFF] shadow-[0_10px_30px_-10px_rgba(8,43,99,0.10)]"
      >
        <div className="relative flex flex-col md:min-h-[224px] lg:min-h-[268px] md:justify-center">
          {/* Left Section — Dynamic Student Profile Information */}
          <div className="relative z-10 w-full px-6 pt-6 pb-4 sm:px-7 sm:pt-7 md:w-[50%] md:px-7 md:py-7 lg:w-[48%] lg:px-10 lg:py-9">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#082B63]/10 bg-[#082B63]/[0.05] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#082B63]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FF9418]" aria-hidden="true" />
              <span>{t('poweredBy')}</span>
            </div>

            <h1 className="mt-3 text-2xl sm:text-[1.75rem] lg:text-[2.125rem] font-extrabold tracking-tight text-[#082B63] leading-[1.15]">
              {t('welcome')}, {studentDisplayName}{' '}
              <span aria-hidden="true">👋</span>
            </h1>

            <p className="mt-2 text-sm sm:text-[15px] lg:text-base font-semibold text-[#1A6290]">
              {activeExamTitle
                ? `${activeExamTitle} • ${dailyStudyMinutes} min/day`
                : `${dailyStudyMinutes} min/day`}
            </p>

            <div
              className="my-4 h-px w-full max-w-[280px] bg-gradient-to-r from-[#FF9418]/55 via-slate-200 to-transparent"
              aria-hidden="true"
            />

            <p className="text-sm sm:text-[15px] italic font-medium text-slate-600">
              {lang === 'hi'
                ? 'हर एक कदम आपको आपके लक्ष्य के और करीब ले जाता है।'
                : 'Every step takes you closer to your goal.'}
            </p>
          </div>

          {/* Right Section (Desktop/Tablet) & Bottom Section (Mobile) — Mountain Climber Artwork */}
          <div className="relative h-44 w-full shrink-0 sm:h-52 md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[58%] lg:w-[58%]">
            <img
              src="/welcome-mountain-banner.jpg"
              alt="Mountaineer climbing toward an orange summit flag at sunrise"
              loading="eager"
              decoding="async"
              className="h-full w-full object-cover object-[64%_20%] select-none"
            />
            <div
              className="pointer-events-none hidden md:block absolute inset-y-0 left-0 w-36 lg:w-52 bg-gradient-to-r from-[#FFFFFF] via-[#FFFFFF]/80 to-transparent"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none md:hidden absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#FFFFFF] to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* Row 1: Exam Countdown Card + AI Motivational Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <ExamCountdownCard
            countdown={countdown}
            activeGoal={goals[0] ?? null}
            completedStudyMinutes={Math.max(
              analytics?.study.dailyMinutes ?? 0,
              tracker.dailyActivities.find(
                (d) => d.date.slice(0, 10) === new Date().toISOString().slice(0, 10),
              )?.studyMinutes ?? 0,
            )}
            dailyTargetMinutes={profile?.dailyStudyMinutes ?? 90}
            onUpdated={refreshAll}
          />
        </div>
        <div className="lg:col-span-5 flex flex-col">
          <DailyMotivationCard />
        </div>
      </div>

      {/* Row 2: Lecture Card (Left) + Notes & Exam Preparation 4x5 Grid (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        <DashboardLectureCard
          latestLecture={latestLecture}
          totalLecturesCount={lectureResources.length}
          completedLecturesCount={tracker.lecturesCompleted.length}
          onStudyLogged={refreshAll}
        />
        <DashboardNotesPrepCard
          savedNotesCount={savedNotes.length}
          savedMindMapsCount={savedMindMaps.length}
          exportsCount={exportHistory.length}
        />
      </div>

      {/* Row 3: AI Doubt Tutor (Left) + Study Analytics Chart & Insights (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        <DashboardTutorWidget />
        <DashboardAnalyticsWidget
          analytics={analytics}
          tracker={tracker}
          scoreTrendData={scoreTrendData}
        />
      </div>

      {/* Recent Test Trends, Downloads, Saved Notes & Mind Maps */}
      <section
        aria-label="Recent Study Activity and Saved Materials"
        className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#FF9418]" />
                <h3 className="text-sm font-bold text-[#082B63]">
                  Test History &amp; Score Trends
                </h3>
              </div>
              <Link to="/exams/analytics" className="text-xs font-semibold text-[#082B63] hover:text-[#FF9418]">
                Exam Analytics →
              </Link>
            </div>
            {scoreTrendData.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-600">
                Attempt a Mock Test, DPP, or Weekly Test to track verified accuracy trends.
              </div>
            ) : (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scoreTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" />
                    <XAxis dataKey="date" tick={{ fill: '#082B63', fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#082B63', fontSize: 10 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#FF9418"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#082B63' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Download className="h-4 w-4 text-[#22B573]" />
                <h3 className="text-sm font-bold text-[#082B63]">
                  Document Download History ({exportHistory.length})
                </h3>
              </div>
              <Link to="/ai/notes" className="text-xs font-semibold text-[#082B63] hover:text-[#FF9418]">
                Export Notes / Papers →
              </Link>
            </div>
            {exportHistory.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-600">
                No PDF, PPTX, or DOCX documents exported yet. Open Notes, Mind Maps, Flashcards, or Mock Exams to export.
              </div>
            ) : (
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {exportHistory.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#082B63] truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.format} • {item.exportType.replace(/_/g, ' ')} •{' '}
                        {Math.max(1, Math.round(item.fileSizeBytes / 1024))} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void exportApi.redownload(item)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-[#082B63] hover:bg-[#082B63] hover:text-white transition cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      Download
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#082B63]" />
                <h3 className="text-sm font-bold text-[#082B63]">
                  Saved Notes ({savedNotes.length})
                </h3>
              </div>
              <Link to="/ai/notes" className="text-xs font-semibold text-[#082B63] hover:text-[#FF9418]">
                Open Notes Workspace →
              </Link>
            </div>
            {savedNotes.length === 0 ? (
              <p className="text-xs text-slate-600">
                No saved AI notes yet. Generate Full, Short, Revision, or Formula notes.
              </p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {savedNotes.map((n) => (
                  <Link
                    key={n.id}
                    to="/ai/notes"
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 hover:border-[#FF9418] transition"
                  >
                    <span className="font-semibold text-[#082B63] truncate">{n.title}</span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {n.noteFormat.replace(/_/g, ' ')}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-[#FF9418]" />
                <h3 className="text-sm font-bold text-[#082B63]">
                  Saved Mind Maps ({savedMindMaps.length})
                </h3>
              </div>
              <Link to="/ai/mind-maps" className="text-xs font-semibold text-[#082B63] hover:text-[#FF9418]">
                Open Mind Maps →
              </Link>
            </div>
            {savedMindMaps.length === 0 ? (
              <p className="text-xs text-slate-600">
                No saved Mind Maps yet. Create interactive chapter maps and export PNG/PDF/PPTX.
              </p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {savedMindMaps.map((m) => (
                  <Link
                    key={m.id}
                    to="/ai/mind-maps"
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 hover:border-[#FF9418] transition"
                  >
                    <span className="font-semibold text-[#082B63] truncate">{m.title}</span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {m.updatedAt.slice(0, 10)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
