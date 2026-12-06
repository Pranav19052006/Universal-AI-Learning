import type { ExamPerformanceAnalyticsDTO } from '@universal-ai-learning/shared';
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
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';

export function PerformanceAnalyticsPage() {
  usePageMeta(
    'Exam Performance Analytics',
    'Track accuracy, subject & topic strengths/weaknesses, and score progression.',
  );

  const [analytics, setAnalytics] = useState<ExamPerformanceAnalyticsDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    examApi
      .getAnalytics()
      .then((res) => setAnalytics(res.analytics))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analytics.'));
  }, []);

  return (
    <ExamWorkspaceShell
      title="Examination Performance Analytics"
      subtitle="Data-backed insights across mock tests, DPPs, topic accuracy, and mistake frequency."
    >
      {error && (
        <div className="rounded-xl bg-red-500/20 p-4 text-xs text-red-200">{error}</div>
      )}

      {!analytics ? (
        <div className="flex items-center gap-2 text-sm text-[#C5D7FF]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading performance analytics...
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 rounded-xl border border-[#3B82F6]/35 bg-[#102C5C] px-4 py-2.5 text-xs text-[#C5D7FF]">
            <Info className="h-4 w-4 text-[#3B82F6] shrink-0" />
            {analytics.comparativeNotice}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-xs text-[#C5D7FF]">Mock Tests</div>
              <div className="mt-1 text-xl font-bold text-white">{analytics.totalTests}</div>
            </div>
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-xs text-[#C5D7FF]">DPPs Completed</div>
              <div className="mt-1 text-xl font-bold text-white">{analytics.totalDpps}</div>
            </div>
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-xs text-[#C5D7FF]">Overall Accuracy</div>
              <div className="mt-1 text-xl font-bold text-white">
                {analytics.overallAccuracyPercent}%
              </div>
            </div>
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-xs text-[#C5D7FF]">Attempted Qs</div>
              <div className="mt-1 text-xl font-bold text-white">
                {analytics.totalQuestionsAttempted}
              </div>
            </div>
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
              <div className="text-xs text-[#C5D7FF]">Avg Time / Q</div>
              <div className="mt-1 text-xl font-bold text-white">
                {analytics.avgTimePerQuestionSeconds}s
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <h2 className="text-sm font-bold text-white mb-3">Score Progression (%)</h2>
              {analytics.scoreProgression.length === 0 ? (
                <p className="text-xs text-[#C5D7FF]">Complete a mock test to plot progression.</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.scoreProgression}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(197,215,255,0.15)" />
                      <XAxis dataKey="title" stroke="#C5D7FF" fontSize={11} />
                      <YAxis stroke="#C5D7FF" fontSize={11} />
                      <Tooltip />
                      <Line type="monotone" dataKey="scorePercent" stroke="#3B82F6" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <h2 className="text-sm font-bold text-white mb-3">Subject Performance (%)</h2>
              {analytics.subjectPerformance.length === 0 ? (
                <p className="text-xs text-[#C5D7FF]">No subject attempts recorded yet.</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.subjectPerformance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(197,215,255,0.15)" />
                      <XAxis dataKey="subjectName" stroke="#C5D7FF" fontSize={11} />
                      <YAxis stroke="#C5D7FF" fontSize={11} domain={[0, 100]} />
                      <Tooltip />
                      <Bar dataKey="accuracyPercent" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2">
              <h2 className="text-sm font-bold text-emerald-300">Strong Topics</h2>
              <p className="text-[#C5D7FF]">
                {analytics.strongTopics.length > 0
                  ? analytics.strongTopics.join(', ')
                  : 'Complete more tests to identify strong topics (>=75% accuracy).'}
              </p>
              <h2 className="pt-2 text-sm font-bold text-amber-300">Weak Topics Needing Revision</h2>
              <p className="text-[#C5D7FF]">
                {analytics.weakTopics.length > 0
                  ? analytics.weakTopics.join(', ')
                  : 'No weak topics (<60%) flagged yet.'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2">
              <h2 className="text-sm font-bold text-white">Frequently Missed Concepts</h2>
              {analytics.frequentlyIncorrectConcepts.length === 0 ? (
                <p className="text-[#C5D7FF]">No repeated mistakes logged.</p>
              ) : (
                analytics.frequentlyIncorrectConcepts.map((c) => (
                  <div key={c.questionId} className="rounded-lg bg-[#071B45] p-2.5 text-[#C5D7FF]">
                    <div className="font-semibold text-white">{c.stem}</div>
                    <div>
                      {c.topicName} • Missed {c.timesMissed}x
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </ExamWorkspaceShell>
  );
}
