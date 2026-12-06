import type {
  AdaptiveRescheduleProposalDTO,
  StudyAssistantResponseDTO,
  StudyPlanDTO,
  StudyPlanKind,
  StudyReminderDTO,
} from '@universal-ai-learning/shared';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MathText } from '../../components/MathText';
import { PlannerWorkspaceShell } from '../../components/PlannerWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { plannerApi } from '../../lib/plannerApi';

export function PlannerDashboardPage() {
  usePageMeta(
    'Smart Study Planner Dashboard',
    'Personalized adaptive study plans, AI study assistant, reminders & syllabus progress.',
  );

  const [plans, setPlans] = useState<StudyPlanDTO[]>([]);
  const [reminders, setReminders] = useState<StudyReminderDTO[]>([]);
  const [proposal, setProposal] = useState<AdaptiveRescheduleProposalDTO | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [planKind, setPlanKind] = useState<StudyPlanKind>('WEEKLY');
  const [daysCount, setDaysCount] = useState(7);
  const [useAi, setUseAi] = useState(false);

  const [assistantQuestion, setAssistantQuestion] = useState('');
  const [assistantReply, setAssistantReply] = useState<StudyAssistantResponseDTO | null>(null);
  const [askingAssistant, setAskingAssistant] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [pRes, rRes] = await Promise.all([
        plannerApi.listPlans(),
        plannerApi.listReminders(),
      ]);
      setPlans(pRes.plans);
      setReminders(rRes.reminders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load planner data.');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleGeneratePlan(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      await plannerApi.generatePlan({
        planKind,
        daysCount,
        useAiSuggestions: useAi,
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate study plan.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleProposeAdaptation(planId: string) {
    setError(null);
    try {
      const res = await plannerApi.adaptPlan(planId, false);
      setProposal(res.proposal);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate schedule adaptation.');
    }
  }

  async function handleConfirmAdaptation() {
    if (!proposal) return;
    try {
      await plannerApi.adaptPlan(proposal.planId, true);
      setProposal(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply adaptive reschedule.');
    }
  }

  async function handleAskAssistant(q?: string) {
    const prompt = (q ?? assistantQuestion).trim();
    if (!prompt) return;
    setAskingAssistant(true);
    setError(null);
    try {
      const res = await plannerApi.askAssistant(prompt, true);
      setAssistantReply(res.reply);
      if (!q) setAssistantQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Study Assistant unavailable.');
    } finally {
      setAskingAssistant(false);
    }
  }

  return (
    <PlannerWorkspaceShell
      title="Smart Study Planner Dashboard"
      subtitle="Generate realistic daily, weekly & monthly schedules capped by your real study hours, adapt missed tasks safely, and query your AI Study Assistant."
    >
      <form
        onSubmit={handleGeneratePlan}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs"
      >
        <label className="md:col-span-4 space-y-1">
          <span className="text-[#C5D7FF]">Plan Horizon &amp; Type</span>
          <select
            value={planKind}
            onChange={(e) => {
              const val = e.target.value as StudyPlanKind;
              setPlanKind(val);
              setDaysCount(val === 'DAILY' ? 1 : val === 'MONTHLY' ? 30 : 7);
            }}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            <option value="DAILY">Daily Plan (1 Day)</option>
            <option value="WEEKLY">Weekly Plan (7 Days)</option>
            <option value="MONTHLY">Monthly Plan (30 Days)</option>
            <option value="EXAM_PREP">Examination Preparation Plan</option>
            <option value="CHAPTER_SCHEDULE">Chapter Completion Schedule</option>
            <option value="REVISION_SCHEDULE">Revision Schedule</option>
            <option value="MOCK_SCHEDULE">Mock Test Schedule</option>
          </select>
        </label>
        <label className="md:col-span-2 space-y-1">
          <span className="text-[#C5D7FF]">Days</span>
          <input
            type="number"
            min={1}
            max={30}
            value={daysCount}
            onChange={(e) => setDaysCount(Number(e.target.value))}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <label className="md:col-span-3 flex items-center gap-2 text-[#C5D7FF] pb-2 cursor-pointer">
          <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
          Include AI Task Suggestions
        </label>
        <button
          type="submit"
          disabled={generating}
          className="md:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate Study Plan
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      {proposal && (
        <div className="rounded-2xl border border-amber-400/50 bg-amber-500/15 p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-amber-200">
            <AlertTriangle className="h-4 w-4" />
            Adaptive Schedule Adjustment Confirmation
          </div>
          <p className="text-white">{proposal.reasonSummary}</p>
          {proposal.proposedChanges.length > 0 && (
            <ul className="space-y-1 text-[#C5D7FF]">
              {proposal.proposedChanges.map((c) => (
                <li key={c.taskId}>
                  • <strong>{c.topicTitle}</strong>: {c.fromDate} → {c.toDate} ({c.action})
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            {proposal.requiresConfirmation && (
              <button
                type="button"
                onClick={() => void handleConfirmAdaptation()}
                className="rounded-xl bg-[#3B82F6] px-4 py-2 font-semibold text-white cursor-pointer"
              >
                Confirm &amp; Reschedule
              </button>
            )}
            <button
              type="button"
              onClick={() => setProposal(null)}
              className="rounded-xl border border-[#C5D7FF]/25 px-4 py-2 text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Active Study Plans ({plans.length})</h2>
            <Link to="/planner/goals" className="text-xs text-[#3B82F6] hover:underline">
              Configure Goal &amp; Daily Hours →
            </Link>
          </div>

          {plans.length === 0 ? (
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
              No study plans yet. Configure your study goal &amp; daily hours, then click Generate Study Plan above.
            </div>
          ) : (
            plans.map((plan) => {
              const completed = plan.tasks.filter((t) => t.status === 'COMPLETED').length;
              return (
                <div
                  key={plan.id}
                  className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="rounded-md bg-[#071B45] px-2 py-0.5 text-[10px] font-bold text-[#3B82F6]">
                        {plan.planKind} • {plan.dailyTargetMinutes}m/day cap
                      </span>
                      <h3 className="mt-1 text-base font-bold text-white">{plan.title}</h3>
                      <p className="text-xs text-[#C5D7FF]">
                        {plan.startDate} → {plan.targetDate} • {completed}/{plan.tasks.length} tasks done
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleProposeAdaptation(plan.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#3B82F6]/40 bg-[#071B45] px-3 py-1.5 text-xs text-white hover:bg-[#3B82F6] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Adapt Missed
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(plan.id)}
                        className="rounded-xl border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20 cursor-pointer"
                        aria-label="Delete plan"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {plan.explanation && (
                    <div className="text-xs text-[#C5D7FF] bg-[#071B45]/60 rounded-xl p-2.5">
                      <MathText text={plan.explanation} />
                    </div>
                  )}

                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1 text-xs">
                    {plan.tasks.slice(0, 8).map((task) => (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold text-white">{task.topicTitle}</span>
                          <div className="text-[11px] text-[#C5D7FF]">
                            {task.scheduledDate} • {task.subjectName} • {task.estimatedMinutes}m •{' '}
                            {task.activityType.replace(/_/g, ' ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await plannerApi.updateTask(task.id, {
                              status: task.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED',
                            });
                            await loadAll();
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                            task.status === 'COMPLETED'
                              ? 'bg-emerald-600 text-white'
                              : 'border border-[#C5D7FF]/25 text-[#C5D7FF]'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {task.status}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </section>

        <aside className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#3B82F6]" />
              AI Study Assistant (Record-Grounded)
            </h2>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {[
                'What should I study today?',
                'Which chapters are my weakest?',
                'Am I on track for my examination?',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleAskAssistant(q)}
                  className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1 text-[#C5D7FF] hover:text-white cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAskAssistant();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={assistantQuestion}
                onChange={(e) => setAssistantQuestion(e.target.value)}
                placeholder="Ask about your study progress..."
                className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={askingAssistant}
                className="rounded-xl bg-[#3B82F6] px-3 py-2 text-white cursor-pointer"
              >
                {askingAssistant ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>

            {assistantReply && (
              <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-3.5 text-xs space-y-2">
                <div className="text-[10px] font-bold uppercase text-[#3B82F6]">
                  {assistantReply.usedAi ? 'VIDYA Grounded Assistant' : 'Live Record Synthesis'}
                </div>
                <div className="text-white">
                  <MathText text={assistantReply.answerMarkdown} />
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Bell className="h-4 w-4 text-[#3B82F6]" />
              Scheduled Study Reminders ({reminders.length})
            </h2>
            {reminders.length === 0 ? (
              <p className="text-xs text-[#C5D7FF]">No reminder events logged yet.</p>
            ) : (
              reminders.slice(0, 5).map((r) => (
                <div key={r.id} className="rounded-xl bg-[#071B45] p-3 text-xs">
                  <div className="font-semibold text-white">{r.title}</div>
                  <div className="text-[#C5D7FF] mt-0.5">{r.body}</div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {confirmDeleteId && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/30 p-6 max-w-sm w-full space-y-4">
            <h3 className="text-base font-bold text-white">Delete Study Plan?</h3>
            <p className="text-xs text-[#C5D7FF]">
              This will permanently remove this schedule and its pending tasks.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="rounded-xl border border-[#C5D7FF]/25 px-4 py-2 text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await plannerApi.deletePlan(confirmDeleteId);
                  setConfirmDeleteId(null);
                  await loadAll();
                }}
                className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white cursor-pointer"
              >
                Delete Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </PlannerWorkspaceShell>
  );
}
