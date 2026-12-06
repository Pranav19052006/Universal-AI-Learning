import type { ComprehensiveAnalyticsDTO } from '@universal-ai-learning/shared';
import { Info, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PlannerWorkspaceShell } from '../../components/PlannerWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { plannerApi } from '../../lib/plannerApi';

export function PlannerAnalyticsPage() {
  usePageMeta(
    'Student Analytics Dashboard',
    'Unified study hours, practice accuracy, exam score progression & revision retention metrics.',
  );

  const [analytics, setAnalytics] = useState<ComprehensiveAnalyticsDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    plannerApi
      .getAnalytics()
      .then((res) => setAnalytics(res.analytics))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analytics.'));
  }, []);

  return (
    <PlannerWorkspaceShell
      title="Comprehensive Student Analytics"
      subtitle="Real database metrics unifying Study Planner sessions, Question Bank practice, Mock Examinations, and Spaced Revision."
    >
      {error && (
        <div className="rounded-xl bg-red-500/20 px-4 py-2 text-xs text-red-200">{error}</div>
      )}

      {!analytics ? (
        <div className="flex items-center gap-2 text-sm text-[#C5D7FF]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading student analytics...
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 rounded-xl border border-[#3B82F6]/35 bg-[#102C5C] px-4 py-2.5 text-xs text-[#C5D7FF]">
            <Info className="h-4 w-4 text-[#3B82F6] shrink-0" />
            {analytics.honestyNotice}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-[#C5D7FF]">Study Time (Daily / Weekly / Monthly)</div>
              <div className="mt-1 text-lg font-bold text-white">
                {analytics.study.dailyMinutes}m / {analytics.study.weeklyMinutes}m /{' '}
                {analytics.study.monthlyMinutes}m
              </div>
              <div className="mt-1 text-[#C5D7FF]">
                {analytics.study.completedTasks} done • {analytics.study.pendingTasks} pending •{' '}
                {analytics.study.consistencyDays} active days
              </div>
            </div>
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-[#C5D7FF]">Practice Accuracy</div>
              <div className="mt-1 text-lg font-bold text-white">
                {analytics.practice.accuracyPercent}%
              </div>
              <div className="mt-1 text-[#C5D7FF]">
                {analytics.practice.correctAnswers}/{analytics.practice.questionsAttempted} correct •{' '}
                {analytics.practice.avgTimePerQuestionSeconds}s/Q
              </div>
            </div>
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-[#C5D7FF]">Mock Examinations</div>
              <div className="mt-1 text-lg font-bold text-white">
                {analytics.examination.mockTestsCompleted} Tests
              </div>
              <div className="mt-1 text-[#C5D7FF]">
                Avg Score:{' '}
                {analytics.examination.avgScorePercent !== null
                  ? `${analytics.examination.avgScorePercent}%`
                  : '—'}
              </div>
            </div>
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-[#C5D7FF]">Spaced Revision</div>
              <div className="mt-1 text-lg font-bold text-white">
                {analytics.revision.revisionAccuracyPercent}% Retention
              </div>
              <div className="mt-1 text-[#C5D7FF]">
                {analytics.revision.topicsRevised} revised • {analytics.revision.overdueRevisions} overdue •{' '}
                {analytics.revision.repeatedMistakesCount} repeated mistakes
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <h2 className="text-sm font-bold text-white mb-3">Daily Study Minutes Trend</h2>
              {analytics.study.dailyTrend.length === 0 ? (
                <p className="text-xs text-[#C5D7FF]">Complete a study session to view your trend.</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.study.dailyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(197,215,255,0.15)" />
                      <XAxis dataKey="date" stroke="#C5D7FF" fontSize={11} />
                      <YAxis stroke="#C5D7FF" fontSize={11} />
                      <Tooltip />
                      <Bar dataKey="minutes" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <h2 className="text-sm font-bold text-white mb-3">Mock Exam Score Progression (%)</h2>
              {analytics.examination.scoreProgression.length === 0 ? (
                <p className="text-xs text-[#C5D7FF]">Take a mock exam to plot score progression.</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.examination.scoreProgression}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(197,215,255,0.15)" />
                      <XAxis dataKey="title" stroke="#C5D7FF" fontSize={11} />
                      <YAxis stroke="#C5D7FF" fontSize={11} domain={[0, 100]} />
                      <Tooltip />
                      <Line type="monotone" dataKey="scorePercent" stroke="#3B82F6" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </PlannerWorkspaceShell>
  );
}
