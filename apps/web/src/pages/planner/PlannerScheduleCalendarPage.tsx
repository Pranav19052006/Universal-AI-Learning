import type {
  StudyActivityType,
  StudyPlanTaskDTO,
  StudySessionDTO,
} from '@universal-ai-learning/shared';
import { CheckCircle2, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PlannerWorkspaceShell } from '../../components/PlannerWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { plannerApi } from '../../lib/plannerApi';

export function PlannerScheduleCalendarPage({
  viewMode,
}: {
  viewMode: 'DAILY' | 'WEEKLY' | 'MONTHLY';
}) {
  const titles = {
    DAILY: 'Daily Study Schedule & Session Logger',
    WEEKLY: 'Weekly Study Calendar',
    MONTHLY: 'Monthly Study Calendar',
  };
  usePageMeta(titles[viewMode], 'Track scheduled tasks, navigate dates & log focused study sessions.');

  const [tasks, setTasks] = useState<StudyPlanTaskDTO[]>([]);
  const [sessions, setSessions] = useState<StudySessionDTO[]>([]);
  const [anchorDate, setAnchorDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [subjectName, setSubjectName] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [activityType, setActivityType] = useState<StudyActivityType>('LEARN_CONCEPT');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [pRes, sRes] = await Promise.all([
        plannerApi.listPlans(),
        plannerApi.listSessions(),
      ]);
      setTasks(pRes.plans.flatMap((p) => p.tasks));
      setSessions(sRes.sessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load schedule.');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function shiftDate(days: number) {
    const d = new Date(anchorDate);
    d.setUTCDate(d.getUTCDate() + days);
    setAnchorDate(d.toISOString().slice(0, 10));
  }

  async function handleLogSession(e: FormEvent) {
    e.preventDefault();
    if (!subjectName.trim() || !topicTitle.trim()) return;
    try {
      await plannerApi.logSession({
        subjectName: subjectName.trim(),
        topicTitle: topicTitle.trim(),
        activityType,
        durationMinutes,
      });
      setTopicTitle('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log session.');
    }
  }

  const visibleDays: string[] = [];
  if (viewMode === 'DAILY') {
    visibleDays.push(anchorDate);
  } else if (viewMode === 'WEEKLY') {
    const start = new Date(anchorDate);
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      visibleDays.push(d.toISOString().slice(0, 10));
    }
  } else {
    const start = new Date(anchorDate);
    start.setUTCDate(1);
    const month = start.getUTCMonth();
    while (start.getUTCMonth() === month) {
      visibleDays.push(start.toISOString().slice(0, 10));
      start.setUTCDate(start.getUTCDate() + 1);
    }
  }

  return (
    <PlannerWorkspaceShell
      title={titles[viewMode]}
      subtitle="Navigate your study calendar, mark tasks complete/missed cleanly, and record live study sessions."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftDate(viewMode === 'DAILY' ? -1 : viewMode === 'WEEKLY' ? -7 : -30)}
            className="rounded-lg bg-[#071B45] p-2 text-white cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={anchorDate}
            onChange={(e) => setAnchorDate(e.target.value)}
            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-1.5 text-white"
          />
          <button
            type="button"
            onClick={() => shiftDate(viewMode === 'DAILY' ? 1 : viewMode === 'WEEKLY' ? 7 : 30)}
            className="rounded-lg bg-[#071B45] p-2 text-white cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <span className="text-[#C5D7FF]">
          Showing {visibleDays.length} day(s) starting {visibleDays[0]}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/20 px-4 py-2 text-xs text-red-200">{error}</div>
      )}

      <div
        className={`grid gap-3 ${
          viewMode === 'DAILY'
            ? 'grid-cols-1'
            : viewMode === 'WEEKLY'
              ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
              : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-7'
        }`}
      >
        {visibleDays.map((dayIso) => {
          const dayTasks = tasks.filter((t) => t.scheduledDate === dayIso);
          return (
            <div
              key={dayIso}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-3.5 space-y-2 text-xs"
            >
              <div className="font-bold text-white border-b border-[#C5D7FF]/15 pb-1.5 flex justify-between">
                <span>{dayIso}</span>
                <span className="text-[#3B82F6]">{dayTasks.length} tasks</span>
              </div>
              {dayTasks.length === 0 ? (
                <div className="text-[11px] text-[#C5D7FF]/60">Rest / buffer day</div>
              ) : (
                dayTasks.map((t) => (
                  <div key={t.id} className="rounded-xl bg-[#071B45] p-2.5 space-y-1.5">
                    <div className="font-semibold text-white">{t.topicTitle}</div>
                    <div className="text-[11px] text-[#C5D7FF]">
                      {t.subjectName} • {t.estimatedMinutes}m • {t.activityType.replace(/_/g, ' ')}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await plannerApi.updateTask(t.id, {
                            status: t.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED',
                          });
                          await loadAll();
                        }}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                          t.status === 'COMPLETED'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#102C5C] text-[#C5D7FF]'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {t.status}
                      </button>
                      {t.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await plannerApi.updateTask(t.id, { status: 'MISSED' });
                            await loadAll();
                          }}
                          className="rounded-md border border-amber-400/40 px-2 py-0.5 text-[10px] text-amber-200 cursor-pointer"
                        >
                          Mark Missed
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>

      {viewMode === 'DAILY' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <form
            onSubmit={handleLogSession}
            className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-white">Log Study Session Manually</h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="Subject (e.g. Physics)"
                required
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Topic studied"
                required
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as StudyActivityType)}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              >
                <option value="LEARN_CONCEPT">Learn Concept</option>
                <option value="WATCH_LECTURE">Watch Lecture</option>
                <option value="READ_NOTES">Read Notes</option>
                <option value="SOLVE_PRACTICE">Solve Practice</option>
                <option value="COMPLETE_DPP">Complete DPP</option>
                <option value="TAKE_MOCK_TEST">Take Mock Test</option>
                <option value="REVISE_CHAPTER">Revise Chapter</option>
                <option value="REVIEW_MISTAKES">Review Mistakes</option>
              </select>
              <input
                type="number"
                min={5}
                max={600}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[#3B82F6] px-4 py-2 font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Record Session
            </button>
          </form>

          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2">
            <h2 className="text-sm font-bold text-white">Recent Study Sessions ({sessions.length})</h2>
            {sessions.slice(0, 6).map((s) => (
              <div key={s.id} className="rounded-xl bg-[#071B45] p-2.5 flex justify-between">
                <div>
                  <div className="font-semibold text-white">{s.topicTitle}</div>
                  <div className="text-[#C5D7FF]">{s.subjectName} • {s.activityType}</div>
                </div>
                <span className="font-bold text-[#3B82F6]">{s.durationMinutes}m</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </PlannerWorkspaceShell>
  );
}
