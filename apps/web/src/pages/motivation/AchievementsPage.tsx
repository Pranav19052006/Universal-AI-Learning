import type {
  AchievementDTO,
  StudentPointsDTO,
} from '@universal-ai-learning/shared';
import { Award, CheckCircle2, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function AchievementsPage() {
  const [achievements, setAchievements] = useState<AchievementDTO[]>([]);
  const [points, setPoints] = useState<StudentPointsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    engagementApi
      .listAchievements()
      .then((res) => {
        setAchievements(res.achievements);
        setPoints(res.points);
      })
      .catch((err) =>
        setError(
          err instanceof ApiError ? err.message : 'Unable to evaluate achievements.',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  const earnedCount = achievements.filter((a) => a.earned).length;

  return (
    <EngagementShell
      section="motivation"
      title="Achievements & Verified Badges"
      subtitle="Badges unlock automatically only after real database milestones are completed—duplicate awards are blocked."
    >
      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {points && (
        <div className="mb-6 rounded-2xl bg-[#102C5C] border border-[#3B82F6]/40 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#C5D7FF]">Verified Progress Score</div>
            <div className="text-2xl font-bold text-white">
              {points.totalPoints} Points · Level {points.level}
            </div>
          </div>
          <div className="text-sm text-[#C5D7FF]">
            Unlocked <strong className="text-white">{earnedCount}</strong> of{' '}
            <strong className="text-white">{achievements.length}</strong> milestones
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl bg-[#102C5C] p-8 text-sm text-[#C5D7FF]">
          Verifying achievement evidence...
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((a) => {
            const pct = Math.min(
              100,
              Math.round((a.currentProgress / Math.max(1, a.threshold)) * 100),
            );
            return (
              <div
                key={a.id}
                className={`rounded-2xl border p-5 space-y-3 ${
                  a.earned
                    ? 'bg-[#102C5C] border-emerald-400/50'
                    : 'bg-[#102C5C]/70 border-[#C5D7FF]/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    {a.earned ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <Lock className="h-5 w-5 text-[#C5D7FF]/70" />
                    )}
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#3B82F6]">
                      {a.category}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#071B45] px-2.5 py-0.5 text-xs font-semibold text-white">
                    <Award className="h-3.5 w-3.5 text-[#3B82F6]" />+{a.points}
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-semibold text-white">{a.title}</h2>
                  <p className="mt-1 text-xs text-[#C5D7FF]">{a.description}</p>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-[#C5D7FF] mb-1">
                    <span>
                      Progress: {a.currentProgress} / {a.threshold}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#071B45] overflow-hidden">
                    <div
                      className={`h-full ${
                        a.earned ? 'bg-emerald-400' : 'bg-[#3B82F6]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {a.earnedAt && (
                  <div className="text-[11px] text-emerald-300">
                    Unlocked on {new Date(a.earnedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </EngagementShell>
  );
}
