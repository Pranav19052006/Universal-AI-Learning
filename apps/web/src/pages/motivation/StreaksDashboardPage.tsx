import type {
  StudentPointsDTO,
  StudentStreakDTO,
} from '@universal-ai-learning/shared';
import { CalendarCheck, Flame, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function StreaksDashboardPage() {
  const [streak, setStreak] = useState<StudentStreakDTO | null>(null);
  const [points, setPoints] = useState<StudentPointsDTO | null>(null);
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
  );
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadStreaks() {
    setLoading(true);
    setError(null);
    try {
      const res = await engagementApi.getStreaks();
      setStreak(res.streak);
      setPoints(res.points);
      setTimezone(res.streak.timezone);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load streak stats.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStreaks();
  }, []);

  async function handleCheckin() {
    setCheckingIn(true);
    setMessage(null);
    setError(null);
    try {
      const res = await engagementApi.checkinStreak(timezone);
      setStreak(res.streak);
      setPoints(res.points);
      setMessage(
        res.newlyUnlockedCodes.length > 0
          ? `Activity logged for ${res.streak.timezone}! Unlocked: ${res.newlyUnlockedCodes.join(', ')}`
          : `Today's learning activity verified in ${res.streak.timezone}.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Check-in failed.');
    } finally {
      setCheckingIn(false);
    }
  }

  return (
    <EngagementShell
      section="motivation"
      title="Learning Streak Dashboard"
      subtitle="Timezone-accurate calendar streaks that handle consecutive study days and missed days fairly."
    >
      {message && (
        <div className="mb-4 rounded-xl bg-emerald-950/60 border border-emerald-400/40 p-3 text-sm text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading || !streak || !points ? (
        <div className="rounded-2xl bg-[#102C5C] p-8 text-sm text-[#C5D7FF]">
          Loading streak calendar data...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#102C5C] border border-[#3B82F6]/40 p-6">
              <div className="flex items-center gap-2 text-xs text-[#C5D7FF]">
                <Flame className="h-4 w-4 text-amber-400" />
                Current Streak
              </div>
              <div className="mt-2 text-3xl font-bold text-white">
                {streak.currentStreak} Days
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                Last active date: {streak.lastActivityDateKey ?? 'Not recorded yet'}
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6">
              <div className="flex items-center gap-2 text-xs text-[#C5D7FF]">
                <Trophy className="h-4 w-4 text-[#3B82F6]" />
                Longest Streak
              </div>
              <div className="mt-2 text-3xl font-bold text-white">
                {streak.longestStreak} Days
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                Total active days: {streak.totalActiveDays}
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6">
              <div className="text-xs text-[#C5D7FF]">Level Progress</div>
              <div className="mt-2 text-3xl font-bold text-white">
                Level {points.level}
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                {points.totalPoints} / {points.nextLevelPoints} points to next level
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-white">
              <CalendarCheck className="h-5 w-5 text-[#3B82F6]" />
              Timezone-Safe Activity Check-In
            </div>
            <p className="text-xs text-[#C5D7FF]">
              Streaks evaluate calendar days in your active IANA timezone so travel or
              daylight saving changes never cause duplicate counts or false breaks.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                aria-label="Student IANA timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
              />
              <button
                type="button"
                onClick={() => void handleCheckin()}
                disabled={checkingIn}
                className="rounded-xl bg-[#3B82F6] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
              >
                {checkingIn ? 'Recording...' : 'Record Active Study Day'}
              </button>
            </div>
          </div>
        </div>
      )}
    </EngagementShell>
  );
}
