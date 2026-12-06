import type { MotivationDashboardDTO } from '@universal-ai-learning/shared';
import { Award, Flame, HeartHandshake, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function MotivationDashboardPage() {
  const [data, setData] = useState<MotivationDashboardDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await engagementApi.getMotivationDashboard();
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load motivation summary.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  const chartData = data
    ? [
        { metric: 'Sessions', count: data.weeklySummary.sessionsCount },
        { metric: 'Tasks Done', count: data.weeklySummary.completedTasks },
        { metric: 'Revisions', count: data.weeklySummary.revisionsCompleted },
        { metric: 'Mocks Done', count: data.weeklySummary.testsCompleted },
      ]
    : [];

  return (
    <EngagementShell
      section="motivation"
      title="Motivation & Milestone Hub"
      subtitle="Grounded encouragement and weekly progress summaries generated exclusively from your verified learning activity."
    >
      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="rounded-2xl bg-[#102C5C] p-8 text-sm text-[#C5D7FF]">
          Calculating verified progress highlights...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl bg-[#102C5C] border border-[#3B82F6]/40 p-6 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
                <Sparkles className="h-4 w-4" />
                Daily Focus Reflection
              </div>
              <p className="text-lg font-semibold text-white">{data.dailyMessage}</p>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <HeartHandshake className="h-4 w-4" />
                Growth Note for Difficult Topics
              </div>
              <p className="text-sm text-[#C5D7FF] leading-relaxed">
                {data.encouragementNote}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <div className="text-xs text-[#C5D7FF]">Active Streak</div>
              <div className="mt-1 flex items-center gap-2 text-2xl font-bold text-white">
                <Flame className="h-6 w-6 text-amber-400" />
                {data.streak.currentStreak} days
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                Longest: {data.streak.longestStreak} days
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <div className="text-xs text-[#C5D7FF]">Learning Points</div>
              <div className="mt-1 text-2xl font-bold text-white">
                {data.points.totalPoints} pts
              </div>
              <div className="mt-1 text-xs text-[#3B82F6]">
                Level {data.points.level}
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <div className="text-xs text-[#C5D7FF]">Weekly Study Minutes</div>
              <div className="mt-1 text-2xl font-bold text-white">
                {data.weeklySummary.studyMinutes} mins
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                Across {data.weeklySummary.sessionsCount} logged sessions
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <div className="text-xs text-[#C5D7FF]">Verified Achievements</div>
              <div className="mt-1 flex items-center gap-2 text-2xl font-bold text-white">
                <Award className="h-6 w-6 text-[#3B82F6]" />
                {data.recentAchievements.length}
              </div>
              <Link
                to="/motivation/achievements"
                className="mt-1 inline-block text-xs text-[#3B82F6] hover:underline"
              >
                Inspect all badges →
              </Link>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <h2 className="text-base font-semibold text-white mb-4">
                7-Day Verified Activity Overview
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E3A7A" />
                    <XAxis dataKey="metric" stroke="#C5D7FF" fontSize={12} />
                    <YAxis stroke="#C5D7FF" fontSize={12} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#071B45',
                        borderColor: '#3B82F6',
                        color: '#FFF',
                      }}
                    />
                    <Bar dataKey="count" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
              <h2 className="text-base font-semibold text-white">
                Personal Milestones
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.milestoneHighlights.map((m) => (
                  <div
                    key={m.title}
                    className="rounded-xl bg-[#071B45] p-3.5 border border-[#C5D7FF]/15"
                  >
                    <div className="text-xs font-semibold text-white">{m.title}</div>
                    <div className="mt-1 text-xs text-[#C5D7FF]">{m.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </EngagementShell>
  );
}
