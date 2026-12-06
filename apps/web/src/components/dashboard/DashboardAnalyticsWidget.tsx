import type {
  ComprehensiveAnalyticsDTO,
  RevisionCenterSummaryDTO,
  WeakTopicInsightDTO,
} from '@universal-ai-learning/shared';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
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
import { useLanguage } from '../../context/LanguageContext';
import type { LocalStudyTrackerState } from '../../lib/localStudyTracker';
import { plannerApi } from '../../lib/plannerApi';

interface DashboardAnalyticsWidgetProps {
  analytics: ComprehensiveAnalyticsDTO | null;
  tracker: LocalStudyTrackerState;
  scoreTrendData: Array<{ date: string; score: number }>;
  weakTopics?: WeakTopicInsightDTO[];
  revisions?: RevisionCenterSummaryDTO | null;
}

export function DashboardAnalyticsWidget({
  analytics,
  tracker,
  scoreTrendData,
  weakTopics: externalWeakTopics,
  revisions: externalRevisions,
}: DashboardAnalyticsWidgetProps) {
  const { lang, t } = useLanguage();
  const [weakTopics, setWeakTopics] = useState<WeakTopicInsightDTO[]>(
    externalWeakTopics ?? [],
  );
  const [revisions, setRevisions] = useState<RevisionCenterSummaryDTO | null>(
    externalRevisions ?? null,
  );

  useEffect(() => {
    let active = true;
    if (externalWeakTopics !== undefined) {
      setWeakTopics(externalWeakTopics);
    } else {
      plannerApi
        .getWeakTopics()
        .then((r) => {
          if (active) setWeakTopics(r.weakTopics);
        })
        .catch(() => {});
    }
    if (externalRevisions !== undefined) {
      setRevisions(externalRevisions);
    } else {
      plannerApi
        .getRevisionCenter()
        .then((r) => {
          if (active) setRevisions(r.summary);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [externalWeakTopics, externalRevisions]);

  const syllabusCompletedCount = tracker.syllabusCompletion.filter(
    (s) => s.completed,
  ).length;
  const chapterCompletionPercent =
    tracker.syllabusCompletion.length > 0
      ? Math.round((syllabusCompletedCount / tracker.syllabusCompletion.length) * 100)
      : 0;

  const weeklyChartData = useMemo(() => {
    const minutesByDate = new Map<string, number>();
    for (const d of tracker.dailyActivities) {
      minutesByDate.set(d.date.slice(0, 10), d.studyMinutes);
    }
    for (const d of analytics?.study.dailyTrend ?? []) {
      const key = d.date.slice(0, 10);
      minutesByDate.set(key, Math.max(minutesByDate.get(key) ?? 0, d.minutes));
    }

    const days: Array<{ day: string; date: string; hours: number; minutes: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const iso = dt.toISOString().slice(0, 10);
      const mins = minutesByDate.get(iso) ?? 0;
      days.push({
        day: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        date: iso,
        minutes: mins,
        hours: Number((mins / 60).toFixed(2)),
      });
    }
    return days;
  }, [analytics?.study.dailyTrend, tracker.dailyActivities]);

  const totalWeeklyMinutes = useMemo(() => {
    const fromChart = weeklyChartData.reduce((sum, d) => sum + d.minutes, 0);
    return Math.max(analytics?.study.weeklyMinutes ?? 0, fromChart);
  }, [analytics?.study.weeklyMinutes, weeklyChartData]);

  const weeklyHours = (totalWeeklyMinutes / 60).toFixed(1);

  const realAccuracy = (() => {
    if (analytics && analytics.practice.questionsAttempted > 0) {
      return `${analytics.practice.accuracyPercent}%`;
    }
    if (scoreTrendData.length > 0) {
      const avg = Math.round(
        scoreTrendData.reduce((s, p) => s + p.score, 0) / scoreTrendData.length,
      );
      return `${avg}%`;
    }
    return '—';
  })();

  const upcomingRevisionList = useMemo(() => {
    const due = [
      ...(revisions?.overdueList ?? []),
      ...(revisions?.todayList ?? []),
      ...(revisions?.upcomingList ?? []),
    ];
    if (due.length > 0) {
      return due.slice(0, 3).map((r) => ({
        id: r.id,
        title: r.topicName || r.title,
        subject: r.subjectName || 'Revision',
        dueLabel: r.dueAt.slice(0, 10),
      }));
    }
    return tracker.revisionSchedule
      .filter((r) => r.status !== 'REVIEWED')
      .slice(0, 3)
      .map((r) => ({
        id: r.id,
        title: r.topic,
        subject: r.subject,
        dueLabel: r.dueDate,
      }));
  }, [revisions, tracker.revisionSchedule]);

  return (
    <section
      aria-label="Study Analytics Overview"
      className="h-full rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-sm overflow-hidden flex flex-col justify-between transition hover:shadow-md"
    >
      <div>
        {/* Card Header */}
        <div className="bg-[#082B63] px-5 py-4 text-[#FFFFFF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#22B573] text-white">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                {t('studyAnalytics')}
              </h2>
              <p className="text-[11px] text-[#C7DCFF]">
                {lang === 'hi'
                  ? 'वास्तविक अध्ययन घंटे, सटीकता व रिवीजन'
                  : 'Verified study hours, accuracy & revision insights'}
              </p>
            </div>
          </div>

          <Link
            to="/progress"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#061D43] border border-white/20 px-3 py-2 text-xs font-bold text-white hover:bg-[#FF9418] hover:text-[#061D43] hover:border-[#FF9418] transition"
          >
            {t('openFullAnalytics')}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="p-5 space-y-4">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <Link
              to="/progress"
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 hover:border-[#FF9418] transition"
            >
              <div className="flex items-center gap-1 font-bold text-[#FF9418]">
                <Flame className="h-3.5 w-3.5" />
                Streak
              </div>
              <div className="mt-1 text-xl font-extrabold text-[#082B63] tabular-nums">
                {tracker.currentStreak}d
              </div>
              <div className="text-[10px] text-slate-500">
                Best {tracker.longestStreak}d
              </div>
            </Link>

            <Link
              to="/exams/analytics"
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 hover:border-[#082B63] transition"
            >
              <div className="flex items-center gap-1 font-bold text-[#082B63]">
                <TrendingUp className="h-3.5 w-3.5 text-[#FF9418]" />
                Test Accuracy
              </div>
              <div className="mt-1 text-xl font-extrabold text-[#082B63] tabular-nums">
                {realAccuracy}
              </div>
              <div className="text-[10px] text-slate-500">
                {analytics?.practice.questionsAttempted ?? 0} Qs solved
              </div>
            </Link>

            <Link
              to="/study-tracker"
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 hover:border-[#22B573] transition"
            >
              <div className="flex items-center gap-1 font-bold text-[#22B573]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Chapter Completion
              </div>
              <div className="mt-1 text-xl font-extrabold text-[#082B63] tabular-nums">
                {chapterCompletionPercent}%
              </div>
              <div className="text-[10px] text-slate-500">
                {syllabusCompletedCount}/{tracker.syllabusCompletion.length} done
              </div>
            </Link>

            <Link
              to="/progress"
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 hover:border-[#082B63] transition"
            >
              <div className="flex items-center gap-1 font-bold text-[#082B63]">
                <Clock className="h-3.5 w-3.5 text-[#22B573]" />
                Weekly Hours
              </div>
              <div className="mt-1 text-xl font-extrabold text-[#082B63] tabular-nums">
                {weeklyHours}h
              </div>
              <div className="text-[10px] text-slate-500">
                {totalWeeklyMinutes} mins
              </div>
            </Link>
          </div>

          {/* Weekly Study Hours Chart */}
          <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#082B63]">
                {lang === 'hi' ? 'साप्ताहिक अध्ययन चार्ट (घंटे)' : 'Weekly Study Hours Chart'}
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                Last 7 Days
              </span>
            </div>

            {totalWeeklyMinutes === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-center space-y-1.5">
                <p className="text-xs font-medium text-slate-600">
                  {lang === 'hi'
                    ? 'इस सप्ताह अभी तक कोई अध्ययन समय दर्ज नहीं है।'
                    : 'No study hours logged this week yet.'}
                </p>
                <Link
                  to="/study-tracker"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#FF9418] hover:underline"
                >
                  Log First Study Session <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: '#082B63', fontSize: 10, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#64748B', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={28}
                    />
                    <Tooltip
                      formatter={(val) => [`${val ?? 0} hrs`, 'Studied']}
                      contentStyle={{
                        borderRadius: 12,
                        borderColor: '#E2E8F0',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="hours"
                      fill="#FF9418"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Weak Topics & Upcoming Revision Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#082B63]">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#FF9418]" />
                  Weak Topics
                </span>
                <Link to="/planner/weak-topics" className="text-[11px] font-semibold text-[#082B63] hover:text-[#FF9418]">
                  View →
                </Link>
              </div>
              {weakTopics.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  No weak topics detected yet. Attempt quizzes to pinpoint focus areas.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {weakTopics.slice(0, 3).map((w) => (
                    <div
                      key={`${w.subjectName}-${w.topicName}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 border border-slate-200"
                    >
                      <span className="font-semibold text-[#082B63] truncate">
                        {w.topicName}
                      </span>
                      <span className="shrink-0 rounded bg-[#FF9418]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#082B63]">
                        {w.accuracyPercent !== null ? `${Math.round(w.accuracyPercent)}%` : `${w.missedCount} missed`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#082B63]">
                  <CalendarClock className="h-3.5 w-3.5 text-[#22B573]" />
                  Upcoming Revisions
                </span>
                <Link to="/planner/revisions" className="text-[11px] font-semibold text-[#082B63] hover:text-[#FF9418]">
                  Plan →
                </Link>
              </div>
              {upcomingRevisionList.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  No pending revisions due right now. Schedule spaced revisions in Planner.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {upcomingRevisionList.map((rev) => (
                    <div
                      key={rev.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 border border-slate-200"
                    >
                      <span className="font-semibold text-[#082B63] truncate">
                        {rev.title}
                      </span>
                      <span className="shrink-0 text-[10px] font-semibold text-[#22B573]">
                        {rev.dueLabel}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
