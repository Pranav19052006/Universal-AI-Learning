import type {
  RevisionCenterSummaryDTO,
  RevisionRating,
  RevisionScheduleDTO,
} from '@universal-ai-learning/shared';
import { Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PlannerWorkspaceShell } from '../../components/PlannerWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { plannerApi } from '../../lib/plannerApi';

const RATINGS: Array<{ rating: RevisionRating; label: string; style: string }> = [
  { rating: 'AGAIN', label: 'Again', style: 'bg-red-600 hover:bg-red-500 text-white' },
  { rating: 'DIFFICULT', label: 'Difficult', style: 'bg-amber-600 hover:bg-amber-500 text-white' },
  { rating: 'GOOD', label: 'Good', style: 'bg-[#3B82F6] hover:bg-blue-500 text-white' },
  { rating: 'EASY', label: 'Easy', style: 'bg-emerald-600 hover:bg-emerald-500 text-white' },
];

export function PlannerRevisionCentrePage() {
  usePageMeta(
    'Smart Revision Centre',
    'Spaced repetition queue uniting flashcards, incorrect questions, bookmarks & weak topics.',
  );

  const [summary, setSummary] = useState<RevisionCenterSummaryDTO | null>(null);
  const [tab, setTab] = useState<'TODAY' | 'OVERDUE' | 'UPCOMING' | 'FORGOTTEN'>('TODAY');
  const [title, setTitle] = useState('');
  const [topicName, setTopicName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const res = await plannerApi.getRevisionCenter();
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load revision schedule.');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleScheduleManual(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await plannerApi.scheduleRevision({
        title: title.trim(),
        topicName: topicName.trim() || null,
        dueInDays: 0,
      });
      setTitle('');
      setTopicName('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule revision item.');
    }
  }

  async function handleRate(id: string, rating: RevisionRating) {
    try {
      await plannerApi.rateRevision(id, rating);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record revision rating.');
    }
  }

  const activeList: RevisionScheduleDTO[] = !summary
    ? []
    : tab === 'TODAY'
      ? summary.todayList
      : tab === 'OVERDUE'
        ? summary.overdueList
        : tab === 'UPCOMING'
          ? summary.upcomingList
          : summary.repeatedlyForgotten;

  return (
    <PlannerWorkspaceShell
      title="Smart Spaced Revision Centre"
      subtitle="Deduplicated revision queue synced from Part 7 flashcards, Part 8 missed questions, and bookmarks."
    >
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="text-[#C5D7FF]">Due Today</div>
            <div className="mt-1 text-xl font-bold text-white">{summary.todayList.length}</div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-red-400/30 p-4">
            <div className="text-red-200">Overdue</div>
            <div className="mt-1 text-xl font-bold text-red-300">{summary.overdueList.length}</div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="text-[#C5D7FF]">Upcoming</div>
            <div className="mt-1 text-xl font-bold text-white">{summary.upcomingList.length}</div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="text-[#C5D7FF]">Completed Cycle</div>
            <div className="mt-1 text-xl font-bold text-emerald-300">{summary.completedList.length}</div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="text-[#C5D7FF]">Revision Accuracy</div>
            <div className="mt-1 text-xl font-bold text-white">{summary.revisionAccuracyPercent}%</div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleScheduleManual}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 flex flex-wrap gap-2 text-xs"
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add custom concept or formula for spaced revision..."
          required
          className="flex-1 min-w-[220px] rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
        />
        <input
          type="text"
          value={topicName}
          onChange={(e) => setTopicName(e.target.value)}
          placeholder="Topic (optional)"
          className="w-48 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-xl bg-[#3B82F6] px-4 py-2 font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Schedule Today
        </button>
      </form>

      {error && (
        <div className="rounded-xl bg-red-500/20 px-4 py-2 text-xs text-red-200">{error}</div>
      )}

      <div className="flex flex-wrap gap-2 text-xs">
        {(
          [
            ['TODAY', `Today (${summary?.todayList.length ?? 0})`],
            ['OVERDUE', `Overdue (${summary?.overdueList.length ?? 0})`],
            ['UPCOMING', `Upcoming (${summary?.upcomingList.length ?? 0})`],
            ['FORGOTTEN', `Repeatedly Forgotten (${summary?.repeatedlyForgotten.length ?? 0})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-xl px-3.5 py-2 font-semibold cursor-pointer ${
              tab === k ? 'bg-[#3B82F6] text-white' : 'bg-[#102C5C] text-[#C5D7FF]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {activeList.length === 0 ? (
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
            No revision items in this queue.
          </div>
        ) : (
          activeList.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div>
                <div className="text-[11px] font-bold uppercase text-[#3B82F6]">
                  {item.sourceKind} • Interval {item.intervalDays}d • Reps {item.repetitions}
                </div>
                <div className="mt-1 text-sm font-bold text-white">
                  <MathText text={item.title} inline />
                </div>
                <div className="text-xs text-[#C5D7FF]">
                  {item.subjectName ?? 'General'} • Due {new Date(item.dueAt).toLocaleDateString()}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {RATINGS.map((r) => (
                  <button
                    key={r.rating}
                    type="button"
                    onClick={() => void handleRate(item.id, r.rating)}
                    className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${r.style}`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </PlannerWorkspaceShell>
  );
}
