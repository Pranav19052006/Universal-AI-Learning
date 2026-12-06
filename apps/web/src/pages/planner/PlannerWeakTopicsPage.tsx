import type { WeakTopicInsightDTO } from '@universal-ai-learning/shared';
import { CalendarPlus, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PlannerWorkspaceShell } from '../../components/PlannerWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { plannerApi } from '../../lib/plannerApi';

export function PlannerWeakTopicsPage() {
  usePageMeta(
    'Weak Topics Dashboard',
    'Evidence-based weak topic identification from tests, mistakes, solving speed & revisions.',
  );

  const [topics, setTopics] = useState<WeakTopicInsightDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [scheduledNotice, setScheduledNotice] = useState<string | null>(null);

  useEffect(() => {
    plannerApi
      .getWeakTopics()
      .then((res) => setTopics(res.weakTopics))
      .catch(() => setTopics([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PlannerWorkspaceShell
      title="Weak Topic Detection & Action Plan"
      subtitle="Combines repeated mistakes, accuracy < 65%, slow solving speed, and overdue revisions—with explicit confidence thresholds for small sample sizes."
    >
      {scheduledNotice && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs text-emerald-200">
          {scheduledNotice}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#C5D7FF]">
          <Loader2 className="h-4 w-4 animate-spin" /> Analyzing weak topics...
        </div>
      ) : topics.length === 0 ? (
        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
          No weak topics flagged yet. Complete mock tests, DPPs, or difficulty ratings to build evidence.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {topics.map((t) => (
            <div
              key={t.topicKey}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#3B82F6]">{t.subjectName}</span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    t.confidence === 'HIGH'
                      ? 'bg-red-500/20 text-red-200'
                      : t.confidence === 'MODERATE'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-slate-500/20 text-[#C5D7FF]'
                  }`}
                >
                  {t.confidence} CONFIDENCE
                </span>
              </div>
              <h2 className="text-base font-bold text-white">{t.topicName}</h2>
              <p className="text-[#C5D7FF]">{t.reason}</p>
              <div className="rounded-xl bg-[#071B45] p-3 space-y-1 text-[#C5D7FF]">
                <div>
                  Accuracy: <strong className="text-white">{t.accuracyPercent !== null ? `${t.accuracyPercent}%` : '—'}</strong> • Missed:{' '}
                  <strong className="text-white">{t.missedCount}x</strong> • Avg Time:{' '}
                  <strong className="text-white">{t.avgTimeSeconds !== null ? `${t.avgTimeSeconds}s` : '—'}</strong>
                </div>
                <div className="text-emerald-200">Action: {t.recommendedAction}</div>
                <div>Suggested Revision Date: {t.suggestedRevisionDate}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await plannerApi.scheduleRevision({
                    sourceKind: 'WEAK_TOPIC',
                    title: `Weak Topic Focus: ${t.topicName}`,
                    subjectName: t.subjectName,
                    topicName: t.topicName,
                    dueInDays: 0,
                  });
                  setScheduledNotice(`Added "${t.topicName}" to today's Revision Centre.`);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 font-semibold text-white cursor-pointer"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Add to Today&apos;s Revision
              </button>
            </div>
          ))}
        </div>
      )}
    </PlannerWorkspaceShell>
  );
}
