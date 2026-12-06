import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Flame,
  Plus,
  Trophy,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { MathText } from '../components/MathText';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  exportStudyBackupJson,
  getStudiedTopicsLast7Days,
  importStudyBackupJson,
  loadStudyTracker,
  type LocalStudyTrackerState,
} from '../lib/localStudyTracker';
import { studyTrackerApi } from '../lib/studyTrackerApi';

type TrackerTab =
  | 'ACTIVITIES'
  | 'MISTAKES'
  | 'SYLLABUS'
  | 'REVISIONS'
  | 'WEEKLY_HISTORY'
  | 'BACKUP';

export function StudyTrackerPage() {
  usePageMeta(
    'Local Study Tracker & Backup',
    'Track daily study time, streaks, completed lectures, mistake notebook, syllabus, revision schedule, and device-local backups.',
  );

  const [tracker, setTracker] = useState<LocalStudyTrackerState>(() =>
    loadStudyTracker(),
  );
  const [tab, setTab] = useState<TrackerTab>('ACTIVITIES');

  const [logMinutes, setLogMinutes] = useState('45');
  const [logTopic, setLogTopic] = useState('');

  const [sylSubject, setSylSubject] = useState('Physics');
  const [sylChapter, setSylChapter] = useState('');
  const [sylTopic, setSylTopic] = useState('');

  const [mistakePrompt, setMistakePrompt] = useState('');
  const [mistakeTopic, setMistakeTopic] = useState('');
  const [mistakeNote, setMistakeNote] = useState('');

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(true);

  const loadFromServer = useCallback(async () => {
    setSyncing(true);
    try {
      const { trackerState } = await studyTrackerApi.fetchSnapshot();
      setTracker(trackerState);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to load your Study Tracker right now.',
      );
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void loadFromServer();
  }, [loadFromServer]);

  const weeklySummary = getStudiedTopicsLast7Days();
  const syllabusDone = tracker.syllabusCompletion.filter((s) => s.completed).length;
  const syllabusPct =
    tracker.syllabusCompletion.length > 0
      ? Math.round((syllabusDone / tracker.syllabusCompletion.length) * 100)
      : 0;

  async function handleLogStudy(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { trackerState } = await studyTrackerApi.recordActivity({
        minutes: Math.max(1, Number(logMinutes) || 30),
        topic: logTopic.trim() || 'Self Study',
      });
      setTracker(trackerState);
      setLogTopic('');
      setStatusMsg('Saved study activity & updated streak.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to save study activity.',
      );
    }
  }

  async function handleAddSyllabusTopic(e: FormEvent) {
    e.preventDefault();
    if (!sylTopic.trim()) return;
    setErrorMsg(null);
    try {
      const { trackerState } = await studyTrackerApi.addSyllabusTopic({
        subject: sylSubject.trim() || 'General',
        chapter: sylChapter.trim() || 'Core',
        topic: sylTopic.trim(),
      });
      setTracker(trackerState);
      setSylChapter('');
      setSylTopic('');
      setStatusMsg('Added syllabus topic.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save syllabus topic.',
      );
    }
  }

  async function toggleSyllabus(id: string) {
    setErrorMsg(null);
    try {
      const { trackerState } = await studyTrackerApi.toggleSyllabusTopic(id);
      setTracker(trackerState);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update syllabus status.',
      );
    }
  }

  async function handleAddManualMistake(e: FormEvent) {
    e.preventDefault();
    if (!mistakePrompt.trim()) return;
    setErrorMsg(null);
    try {
      const { trackerState } = await studyTrackerApi.addMistakes([
        {
          prompt: mistakePrompt.trim(),
          subject: 'Self Review',
          topic: mistakeTopic.trim() || 'General',
          yourAnswer: 'Logged manually',
          correctAnswer: 'See notes',
          explanation: mistakeNote.trim() || 'Review concept carefully',
        },
      ]);
      setTracker(trackerState);
      setMistakePrompt('');
      setMistakeTopic('');
      setMistakeNote('');
      setStatusMsg('Saved mistake note.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save mistake note.',
      );
    }
  }

  async function toggleMistakeReviewed(id: string) {
    setErrorMsg(null);
    try {
      const { trackerState } = await studyTrackerApi.toggleMistakeReviewed(id);
      setTracker(trackerState);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update mistake status.',
      );
    }
  }

  async function markRevisionDone(id: string) {
    setErrorMsg(null);
    try {
      const { trackerState } = await studyTrackerApi.toggleRevisionItem(id);
      setTracker(trackerState);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update revision item.',
      );
    }
  }

  function handleExportJson() {
    const json = exportStudyBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ual-study-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported local study data as JSON.');
  }

  async function handleImportJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      setTracker(importStudyBackupJson(text));
      setStatusMsg('Restored local study backup JSON.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid backup JSON.');
    }
  }

  return (
    <AppShell
      surface="navy"
      headerSlot={
        <Link
          to="/weekly-test"
          className="rounded-xl bg-[#F98F08] hover:bg-[#fb9f2b] px-3.5 py-2 text-xs font-extrabold text-[#00205C]"
        >
          7-Day Weekly Test
        </Link>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold text-white">Study Tracker</h1>
            <p className="text-xs text-[#C5D7FF]">
              Track your study sessions, daily streaks, completed lectures, mistakes, and syllabus progress.
            </p>
          </div>
          {syncing && (
            <span className="text-xs text-[#3B82F6]">Syncing study progress...</span>
          )}
        </div>
        {/* Metrics Banner */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#102C5C] border border-orange-400/35 p-4">
            <div className="flex items-center gap-2 text-xs text-orange-300 font-semibold">
              <Flame className="h-4 w-4 text-orange-400" /> Current / Longest Streak
            </div>
            <div className="mt-1.5 text-2xl font-extrabold">
              {tracker.currentStreak}d <span className="text-sm text-[#C5D7FF]">/ {tracker.longestStreak}d</span>
            </div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="flex items-center gap-2 text-xs text-[#C5D7FF] font-semibold">
              <BookOpen className="h-4 w-4 text-[#3B82F6]" /> Lectures Completed
            </div>
            <div className="mt-1.5 text-2xl font-extrabold">
              {tracker.lecturesCompleted.length}
            </div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="flex items-center gap-2 text-xs text-[#C5D7FF] font-semibold">
              <ClipboardList className="h-4 w-4 text-[#3B82F6]" /> Open Mistakes
            </div>
            <div className="mt-1.5 text-2xl font-extrabold">
              {tracker.mistakeNotebook.filter((m) => !m.reviewed).length}
            </div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="flex items-center gap-2 text-xs text-[#C5D7FF] font-semibold">
              <Trophy className="h-4 w-4 text-orange-400" /> Syllabus Done
            </div>
            <div className="mt-1.5 text-2xl font-extrabold">{syllabusPct}%</div>
          </div>
        </section>

        {statusMsg && (
          <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-2.5 text-xs text-emerald-100">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-2.5 text-xs text-red-100">
            {errorMsg}
          </div>
        )}

        {/* Tab Bar */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['ACTIVITIES', 'Daily Study & Lectures'],
              ['MISTAKES', `Mistake Notebook (${tracker.mistakeNotebook.length})`],
              ['SYLLABUS', `Syllabus (${syllabusDone}/${tracker.syllabusCompletion.length})`],
              ['REVISIONS', `Revision Schedule (${tracker.revisionSchedule.length})`],
              ['WEEKLY_HISTORY', `Weekly Tests (${tracker.weeklyTestResults.length})`],
              ['BACKUP', 'Export / Backup JSON'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer border ${
                tab === k
                  ? 'bg-gradient-to-r from-orange-500 to-blue-600 text-white border-transparent'
                  : 'bg-[#102C5C] text-[#C5D7FF] border-[#C5D7FF]/20 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'ACTIVITIES' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
              <h2 className="text-base font-bold">Log Daily Study Session</h2>
              <form onSubmit={handleLogStudy} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    min={1}
                    max={600}
                    value={logMinutes}
                    onChange={(e) => setLogMinutes(e.target.value)}
                    placeholder="Minutes"
                    className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
                  />
                  <input
                    type="text"
                    value={logTopic}
                    onChange={(e) => setLogTopic(e.target.value)}
                    placeholder="Topic studied (feeds 7-day Weekly Test)"
                    className="sm:col-span-2 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B82F6] hover:bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Save Study Log
                </button>
              </form>

              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-bold uppercase text-[#C5D7FF]">
                  Recent Daily Activity ({tracker.dailyActivities.length})
                </h3>
                {tracker.dailyActivities.length === 0 ? (
                  <p className="text-xs text-[#C5D7FF]">
                    No sessions logged yet today. Log minutes or complete a lecture/quiz.
                  </p>
                ) : (
                  tracker.dailyActivities.slice(0, 10).map((d) => (
                    <div
                      key={d.date}
                      className="rounded-xl bg-[#071B45] p-3 text-xs flex flex-wrap justify-between gap-2"
                    >
                      <span className="font-bold text-white">{d.date}</span>
                      <span className="text-[#C5D7FF]">
                        {d.studyMinutes} mins • {d.lecturesCount} lectures • {d.quizzesCount} practice
                      </span>
                      {d.topicsStudied.length > 0 && (
                        <div className="w-full text-[11px] text-orange-300">
                          Topics: {d.topicsStudied.join(', ')}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
              <h2 className="text-base font-bold">
                Lectures Completed ({tracker.lecturesCompleted.length})
              </h2>
              {tracker.lecturesCompleted.length === 0 ? (
                <p className="text-xs text-[#C5D7FF]">
                  Mark any imported YouTube or PW lecture as completed from the Dashboard
                  or Library to track it here.
                </p>
              ) : (
                tracker.lecturesCompleted.slice(0, 12).map((l) => (
                  <div key={l.id} className="rounded-xl bg-[#071B45] p-3 text-xs space-y-1">
                    <div className="font-bold text-white">{l.title}</div>
                    <div className="text-[#C5D7FF]">
                      {l.subject} • {l.topic} • {l.completedAt.slice(0, 10)}
                    </div>
                  </div>
                ))
              )}

              <h3 className="text-sm font-bold pt-2">
                Recent Practice Attempts ({tracker.practiceAttempts.length})
              </h3>
              {tracker.practiceAttempts.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-[#071B45] p-3 text-xs flex justify-between items-center"
                >
                  <div>
                    <div className="font-bold text-white">{p.title}</div>
                    <div className="text-[#C5D7FF]">
                      {p.correctCount}/{p.totalQuestions} correct • {p.createdAt.slice(0, 10)}
                    </div>
                  </div>
                  <span className="font-extrabold text-orange-300">{p.scorePercent}%</span>
                </div>
              ))}
            </section>
          </div>
        )}

        {tab === 'MISTAKES' && (
          <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
            <h2 className="text-base font-bold">Mistake Notebook</h2>
            <form onSubmit={handleAddManualMistake} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={mistakeTopic}
                onChange={(e) => setMistakeTopic(e.target.value)}
                placeholder="Topic (e.g. Rotational Motion)"
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={mistakePrompt}
                onChange={(e) => setMistakePrompt(e.target.value)}
                placeholder="Question / mistake summary"
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={mistakeNote}
                  onChange={(e) => setMistakeNote(e.target.value)}
                  placeholder="Correct takeaway"
                  className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-orange-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </form>

            {tracker.mistakeNotebook.length === 0 ? (
              <p className="text-xs text-[#C5D7FF]">
                Wrong quiz answers are automatically captured here for revision.
              </p>
            ) : (
              <div className="space-y-2.5">
                {tracker.mistakeNotebook.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-bold text-orange-300">
                        {m.subject} • {m.topic}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleMistakeReviewed(m.id)}
                        className={`rounded-lg px-2.5 py-0.5 font-bold cursor-pointer ${
                          m.reviewed
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {m.reviewed ? 'Reviewed' : 'Mark Reviewed'}
                      </button>
                    </div>
                    <div className="text-white font-semibold">
                      <MathText text={m.questionStem} />
                    </div>
                    <div className="text-[#C5D7FF]">
                      Your Answer: {m.userAnswer} • Correct:{' '}
                      <MathText text={m.correctAnswer} inline />
                    </div>
                    <div className="text-[#C5D7FF]/90">
                      <MathText text={m.explanation} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'SYLLABUS' && (
          <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
            <h2 className="text-base font-bold">Syllabus Completion ({syllabusPct}%)</h2>
            <form onSubmit={handleAddSyllabusTopic} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={sylSubject}
                onChange={(e) => setSylSubject(e.target.value)}
                placeholder="Subject"
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={sylChapter}
                onChange={(e) => setSylChapter(e.target.value)}
                placeholder="Chapter"
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={sylTopic}
                onChange={(e) => setSylTopic(e.target.value)}
                placeholder="Topic title"
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                + Add Topic
              </button>
            </form>

            <div className="space-y-2">
              {tracker.syllabusCompletion.map((s) => (
                <label
                  key={s.id}
                  className="rounded-xl bg-[#071B45] p-3 flex items-center justify-between gap-3 text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={s.completed}
                      onChange={() => toggleSyllabus(s.id)}
                      className="h-4 w-4 accent-[#3B82F6]"
                    />
                    <div>
                      <span className="font-bold text-orange-300 mr-2">
                        {s.subject} • {s.chapter}
                      </span>
                      <span className={s.completed ? 'line-through text-[#C5D7FF]/60' : 'text-white'}>
                        {s.topic}
                      </span>
                    </div>
                  </div>
                  {s.completed && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
                </label>
              ))}
            </div>
          </section>
        )}

        {tab === 'REVISIONS' && (
          <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#3B82F6]" />
              Local Revision Schedule
            </h2>
            {tracker.revisionSchedule.length === 0 ? (
              <p className="text-xs text-[#C5D7FF]">
                Completed lectures and quiz mistakes automatically schedule revisions here.
              </p>
            ) : (
              tracker.revisionSchedule.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl bg-[#071B45] p-3.5 text-xs flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-white">{r.topic}</div>
                    <div className="text-[#C5D7FF]">
                      {r.subject} • Due {r.dueDate} • {r.sourceLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => markRevisionDone(r.id)}
                    className={`rounded-lg px-3 py-1 font-bold cursor-pointer ${
                      r.status === 'REVIEWED'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'bg-orange-500 text-white'
                    }`}
                  >
                    {r.status === 'REVIEWED' ? 'Reviewed' : 'Mark Reviewed'}
                  </button>
                </div>
              ))
            )}
          </section>
        )}

        {tab === 'WEEKLY_HISTORY' && (
          <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">7-Day Weekly Test History</h2>
              <Link
                to="/weekly-test"
                className="rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-bold text-white"
              >
                {weeklySummary.weeklyTestDue ? 'Prepare Weekly Test Now' : 'Open Weekly Test'}
              </Link>
            </div>
            {tracker.weeklyTestResults.length === 0 ? (
              <p className="text-xs text-[#C5D7FF]">
                No weekly tests recorded yet. Click &ldquo;Prepare Weekly Test Now&rdquo;.
              </p>
            ) : (
              tracker.weeklyTestResults.map((w) => (
                <div key={w.id} className="rounded-xl bg-[#071B45] p-4 text-xs space-y-1">
                  <div className="flex justify-between font-bold text-white">
                    <span>{w.title}</span>
                    <span className="text-orange-300">{w.scorePercent}%</span>
                  </div>
                  <div className="text-[#C5D7FF]">
                    Window: {w.weekStart} → {w.weekEnd} • Topics: {w.topicsCovered.join(', ')}
                  </div>
                  {w.weakTopics.length > 0 && (
                    <div className="text-amber-200">
                      Weak topics flagged: {w.weakTopics.join(', ')}
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        )}

        {tab === 'BACKUP' && (
          <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 space-y-4">
            <h2 className="text-base font-bold">Export / Restore Device-Local Study Data</h2>
            <p className="text-xs text-[#C5D7FF] max-w-2xl">
              Because login accounts are disabled, all streaks, study logs, mistake
              notebooks, syllabus checkboxes, and weekly test results are stored locally on
              this browser/device. No automatic cross-device cloud sync is active; export
              a JSON backup anytime to save or move your progress.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Export JSON Backup
              </button>
              <label className="inline-flex items-center gap-2 rounded-xl bg-[#071B45] border border-[#C5D7FF]/30 px-4 py-2.5 text-xs font-bold text-white hover:border-[#3B82F6] cursor-pointer">
                <Upload className="h-4 w-4 text-orange-400" />
                Restore JSON Backup
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportJson(e)}
                  className="hidden"
                />
              </label>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
