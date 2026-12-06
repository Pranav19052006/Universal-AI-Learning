import type { ExamCountdownDTO, LearningGoalDTO } from '@universal-ai-learning/shared';
import { Flag, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PlannerWorkspaceShell } from '../../components/PlannerWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { plannerApi } from '../../lib/plannerApi';

export function PlannerCountdownPage() {
  usePageMeta(
    'Examination Countdown',
    'Track days remaining until examination day, syllabus mastery, and preparation milestones.',
  );

  const [countdown, setCountdown] = useState<ExamCountdownDTO | null>(null);
  const [goals, setGoals] = useState<LearningGoalDTO[]>([]);
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [cRes, gRes] = await Promise.all([
        plannerApi.getCountdown(),
        plannerApi.listGoals(),
      ]);
      setCountdown(cRes.countdown);
      setGoals(gRes.goals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load countdown.');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleAddMilestone(e: FormEvent) {
    e.preventDefault();
    const activeGoal = goals[0];
    if (!activeGoal || !msTitle.trim() || !msDate) return;
    try {
      await plannerApi.createMilestone({
        goalId: activeGoal.id,
        title: msTitle.trim(),
        targetDate: msDate,
      });
      setMsTitle('');
      setMsDate('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add milestone.');
    }
  }

  return (
    <PlannerWorkspaceShell
      title="Examination Countdown & Milestones"
      subtitle="Live exam countdown synced with syllabus completion and major mock test checkpoints."
    >
      {error && (
        <div className="rounded-xl bg-red-500/20 px-4 py-2 text-xs text-red-200">{error}</div>
      )}

      {countdown && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#102C5C] border border-[#3B82F6]/40 p-6">
              <div className="text-xs font-bold uppercase text-[#3B82F6]">Days Remaining</div>
              <div className="mt-2 text-4xl font-extrabold text-white">
                {countdown.daysRemaining !== null ? countdown.daysRemaining : '—'}
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                {countdown.goalTitle} {countdown.examDate ? `• ${countdown.examDate}` : ''}
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 md:col-span-2 space-y-3">
              <div className="flex justify-between text-xs">
                <span className="font-bold text-white">Overall Syllabus Completion</span>
                <span className="font-bold text-[#3B82F6]">{countdown.completionPercent}%</span>
              </div>
              <div className="h-3 rounded-full bg-[#071B45] overflow-hidden">
                <div
                  className="h-full bg-[#3B82F6]"
                  style={{ width: `${countdown.completionPercent}%` }}
                />
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-xs pt-1">
                <div className="rounded-xl bg-[#071B45] p-2">
                  <div className="font-bold text-white">{countdown.notStartedCount}</div>
                  <div className="text-[11px] text-[#C5D7FF]">Not Started</div>
                </div>
                <div className="rounded-xl bg-[#071B45] p-2">
                  <div className="font-bold text-blue-300">{countdown.inProgressCount}</div>
                  <div className="text-[11px] text-[#C5D7FF]">In Progress</div>
                </div>
                <div className="rounded-xl bg-[#071B45] p-2">
                  <div className="font-bold text-emerald-300">{countdown.completedCount}</div>
                  <div className="text-[11px] text-[#C5D7FF]">Completed</div>
                </div>
                <div className="rounded-xl bg-[#071B45] p-2">
                  <div className="font-bold text-amber-300">{countdown.needsRevisionCount}</div>
                  <div className="text-[11px] text-[#C5D7FF]">Needs Revision</div>
                </div>
              </div>
            </div>
          </div>

          {goals.length > 0 && (
            <form
              onSubmit={handleAddMilestone}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 flex flex-wrap gap-2 text-xs"
            >
              <input
                type="text"
                value={msTitle}
                onChange={(e) => setMsTitle(e.target.value)}
                placeholder="Milestone (e.g., Complete Full Physics Mock #3)"
                required
                className="flex-1 min-w-[220px] rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
              <input
                type="date"
                value={msDate}
                onChange={(e) => setMsDate(e.target.value)}
                required
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#3B82F6] px-4 py-2 font-semibold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Add Milestone
              </button>
            </form>
          )}

          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2.5 text-xs">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Flag className="h-4 w-4 text-[#3B82F6]" />
              Upcoming Milestones ({countdown.milestones.length})
            </h2>
            {countdown.milestones.length === 0 ? (
              <p className="text-[#C5D7FF]">No exam milestones configured yet.</p>
            ) : (
              countdown.milestones.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#071B45] px-3.5 py-2.5 flex justify-between"
                >
                  <span className="font-semibold text-white">{m.title}</span>
                  <span className="text-[#3B82F6]">{m.targetDate}</span>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </PlannerWorkspaceShell>
  );
}
