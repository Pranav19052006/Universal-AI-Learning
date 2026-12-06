import type {
  ComprehensiveAnalyticsDTO,
  RevisionCenterSummaryDTO,
  StudySessionDTO,
  TestAttemptDTO,
  WeakTopicInsightDTO,
} from '@universal-ai-learning/shared';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import { useLanguage } from '../context/LanguageContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { examApi } from '../lib/examApi';
import { loadStudyTracker } from '../lib/localStudyTracker';
import { plannerApi } from '../lib/plannerApi';
import { studyTrackerApi } from '../lib/studyTrackerApi';

export function StudyProgressPage() {
  usePageMeta(
    'My Progress & Study Analytics — VIDYA × VIGYAN',
    'Verified real-activity analytics: weekly study hours, daily study streak, test accuracy, chapter completion, weak topics, and upcoming revisions.',
  );

  const { lang } = useLanguage();
  const [analytics, setAnalytics] = useState<ComprehensiveAnalyticsDTO | null>(null);
  const [weakTopics, setWeakTopics] = useState<WeakTopicInsightDTO[]>([]);
  const [revisions, setRevisions] = useState<RevisionCenterSummaryDTO | null>(null);
  const [sessions, setSessions] = useState<StudySessionDTO[]>([]);
  const [attempts, setAttempts] = useState<TestAttemptDTO[]>([]);
  const [tracker, setTracker] = useState(() => loadStudyTracker());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      plannerApi
        .getAnalytics()
        .then((r) => r.analytics)
        .catch(() => null),
      plannerApi
        .getWeakTopics()
        .then((r) => r.weakTopics)
        .catch(() => []),
      plannerApi
        .getRevisionCenter()
        .then((r) => r.summary)
        .catch(() => null),
      plannerApi
        .listSessions()
        .then((r) => r.sessions)
        .catch(() => []),
      examApi
        .listAttempts()
        .then((r) => r.attempts ?? [])
        .catch(() => []),
      studyTrackerApi
        .fetchSnapshot()
        .then((s) => s.trackerState)
        .catch(() => loadStudyTracker()),
    ])
      .then(([a, w, rev, sess, att, trk]) => {
        if (!active) return;
        setAnalytics(a);
        setWeakTopics(w);
        setRevisions(rev);
        setSessions(sess);
        setAttempts(att);
        setTracker(trk);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const completedAttempts = useMemo(
    () => attempts.filter((a) => a.status !== 'IN_PROGRESS' && a.resultReport),
    [attempts],
  );

  const testAccuracy = useMemo(() => {
    if (completedAttempts.length === 0 && tracker.weeklyTestResults.length === 0) {
      return analytics && analytics.practice.questionsAttempted > 0
        ? analytics.practice.accuracyPercent
        : null;
    }
    const vals = [
      ...completedAttempts.map(
        (a) => a.resultReport?.accuracyPercent ?? a.resultReport?.percentageScore ?? 0,
      ),
      ...tracker.weeklyTestResults.map((w) => w.scorePercent),
    ];
    return Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
  }, [completedAttempts, tracker.weeklyTestResults, analytics]);

  const weeklyHoursChart = useMemo(() => {
    const byDay = new Map<string, number>();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      byDay.set(d, 0);
    }
    for (const d of analytics?.study.dailyTrend ?? []) {
      if (byDay.has(d.date)) {
        byDay.set(d.date, Math.max(byDay.get(d.date) ?? 0, d.minutes));
      }
    }
    for (const s of sessions) {
      const key = s.startedAt.slice(0, 10);
      if (byDay.has(key)) {
        byDay.set(key, (byDay.get(key) ?? 0) + s.durationMinutes);
      }
    }
    for (const l of tracker.dailyActivities) {
      if (byDay.has(l.date)) {
        byDay.set(l.date, Math.max(byDay.get(l.date) ?? 0, l.studyMinutes));
      }
    }
    return Array.from(byDay.entries()).map(([date, mins]) => ({
      date: date.slice(5),
      hours: Number((mins / 60).toFixed(2)),
    }));
  }, [analytics, sessions, tracker.dailyActivities]);

  const completedChapters = tracker.syllabusCompletion.filter((s) => s.completed).length;
  const pendingChapters = tracker.syllabusCompletion.filter((s) => !s.completed).length;
  const totalChapters = completedChapters + pendingChapters;
  const chapterPct =
    totalChapters > 0 ? Math.round((completedChapters / totalChapters) * 100) : 0;

  const upcomingRevisions = [
    ...(revisions?.overdueList ?? []),
    ...(revisions?.todayList ?? []),
    ...(revisions?.upcomingList ?? []),
  ];

  return (
    <AppShell
      surface="light"
      title={lang === 'hi' ? 'मेरी प्रगति व अध्ययन विश्लेषण' : 'My Progress & Study Analytics'}
      subtitle={
        lang === 'hi'
          ? 'केवल आपकी वास्तविक गतिविधि से प्राप्त सटीक आंकड़े — कोई काल्पनिक डेटा नहीं।'
          : 'Verified learning analytics computed strictly from your recorded study sessions, tests, syllabus, and revisions.'
      }
      headerSlot={
        <Link
          to="/study-tracker"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00205C] px-4 py-2 text-xs font-bold text-white hover:bg-[#1A6290]"
        >
          <Clock className="h-3.5 w-3.5 text-[#F98F08]" />
          Log Study Activity
        </Link>
      }
    >
      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-sm text-[#1A6290]">
          Loading your study progress...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Metric Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1A6290]">
                <Clock className="h-4 w-4" />
                Weekly Study Hours
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#00205C]">
                {((analytics?.study.weeklyMinutes ?? 0) / 60).toFixed(1)}h
              </div>
              <div className="text-[11px] text-slate-500">
                {analytics?.study.weeklyMinutes ?? 0} mins recorded
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#F98F08]">
                <Flame className="h-4 w-4" />
                Daily Study Streak
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#00205C]">
                {tracker.currentStreak} days
              </div>
              <div className="text-[11px] text-slate-500">
                Longest: {tracker.longestStreak} days
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#287747]">
                <TrendingUp className="h-4 w-4" />
                Test Accuracy
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#00205C]">
                {testAccuracy !== null ? `${testAccuracy}%` : 'No attempts yet'}
              </div>
              <div className="text-[11px] text-slate-500">
                {completedAttempts.length + tracker.weeklyTestResults.length} completed tests
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#287747]">
                <CheckCircle2 className="h-4 w-4" />
                Completed Chapters
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#00205C]">
                {completedChapters}
              </div>
              <div className="text-[11px] text-slate-500">{chapterPct}% complete</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#461D02]">
                <BookOpen className="h-4 w-4 text-[#F98F08]" />
                Pending Chapters
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#00205C]">
                {pendingChapters}
              </div>
              <div className="text-[11px] text-slate-500">
                {revisions?.todayList.length ?? 0} due today
              </div>
            </div>
          </div>

          {/* Weekly Study Hours Chart + Chapter Completion Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#00205C] flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#1A6290]" />
                  Weekly Study Hours (Last 7 Days)
                </h2>
              </div>
              {weeklyHoursChart.every((d) => d.hours === 0) ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F4F7FC] p-6 text-xs text-[#1A6290]">
                  No study hours logged in the last 7 days yet. Watch a lecture with the Smart Study Timer or log a session in Study Tracker to view your chart.
                </div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeklyHoursChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="date" tick={{ fill: '#1A6290', fontSize: 11 }} />
                      <YAxis tick={{ fill: '#1A6290', fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="hours" fill="#1A6290" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              <h2 className="text-base font-extrabold text-[#00205C] flex items-center gap-2">
                <Award className="h-4 w-4 text-[#F98F08]" />
                Subject-wise &amp; Syllabus Performance
              </h2>
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold text-[#00205C]">
                  <span>Completed vs Pending Chapters</span>
                  <span>
                    {completedChapters} / {totalChapters} ({chapterPct}%)
                  </span>
                </div>
                <div className="h-3 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#287747] rounded-full"
                    style={{ width: `${chapterPct}%` }}
                  />
                </div>
              </div>

              {(analytics?.practice.subjectPerformance ?? []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F4F7FC] p-4 text-xs text-[#1A6290]">
                  No subject-level attempts recorded yet. Practice DPPs or Mock Tests to populate real subject accuracy bars.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(analytics?.practice.subjectPerformance ?? []).map((sub) => (
                    <div
                      key={sub.subjectName}
                      className="rounded-xl border border-slate-200 bg-[#F4F7FC] px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex justify-between font-bold text-[#00205C]">
                        <span>{sub.subjectName}</span>
                        <span>
                          {sub.accuracyPercent}% accuracy ({sub.correct}/{sub.total})
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-white overflow-hidden">
                        <div
                          className="h-full bg-[#1A6290]"
                          style={{
                            width: `${Math.min(100, Math.max(5, sub.accuracyPercent))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Weak Topics & Upcoming Revisions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#00205C] flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#F98F08]" />
                  Weak Topics ({weakTopics.length})
                </h2>
                <Link
                  to="/planner/weak-topics"
                  className="text-xs font-bold text-[#1A6290] hover:underline"
                >
                  Open Queue →
                </Link>
              </div>
              {weakTopics.length === 0 ? (
                <p className="text-xs text-[#1A6290]">
                  No weak topics flagged from tests yet. Keep practising DPPs and mock exams!
                </p>
              ) : (
                <div className="space-y-2">
                  {weakTopics.slice(0, 6).map((w) => (
                    <div
                      key={w.topicKey}
                      className="flex items-center justify-between rounded-xl border border-[#F98F08]/30 bg-[#FFF6E8] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#00205C]">{w.topicName}</div>
                        <div className="text-[11px] text-[#461D02]">
                          {w.subjectName} • {w.reason}
                        </div>
                      </div>
                      <span className="font-extrabold text-[#F98F08]">
                        {w.accuracyPercent !== null ? `${Math.round(w.accuracyPercent)}%` : `${w.missedCount} missed`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#00205C] flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-[#287747]" />
                  Upcoming Revisions ({upcomingRevisions.length} queued)
                </h2>
                <Link
                  to="/planner/revisions"
                  className="text-xs font-bold text-[#287747] hover:underline"
                >
                  Open Revision Centre →
                </Link>
              </div>
              {upcomingRevisions.length === 0 ? (
                <p className="text-xs text-[#1A6290]">
                  No revisions scheduled yet. Schedule spaced repetitions inside Revision Planner.
                </p>
              ) : (
                <div className="space-y-2">
                  {upcomingRevisions.slice(0, 6).map((rev) => (
                    <div
                      key={rev.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F4F7FC] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#00205C]">{rev.title}</div>
                        <div className="text-[11px] text-[#1A6290]">
                          {rev.subjectName ?? 'General'} • Interval {rev.intervalDays}d
                        </div>
                      </div>
                      <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#00205C]">
                        {rev.dueAt.slice(0, 10)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
