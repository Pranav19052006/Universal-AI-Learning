import { type GeneratedQuizDTO } from '@universal-ai-learning/shared';
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { MathText } from '../components/MathText';
import { usePageMeta } from '../hooks/usePageMeta';
import { aiApi } from '../lib/aiApi';
import { apiRequest } from '../lib/apiClient';
import {
  getStudiedTopicsLast7Days,
  loadStudyTracker,
} from '../lib/localStudyTracker';
import { studyTrackerApi } from '../lib/studyTrackerApi';

export function WeeklyTestPage() {
  usePageMeta(
    '7-Day Weekly Test & Weak-Topic Analysis',
    'Automatically prepares a weekly test every 7 days from topics actually studied on this device.',
  );

  const initialSummary = useMemo(() => getStudiedTopicsLast7Days(), []);
  const tracker = useMemo(() => loadStudyTracker(), []);

  const [customTopics, setCustomTopics] = useState(
    initialSummary.studiedTopics.join(', '),
  );
  const [questionCount, setQuestionCount] = useState(8);
  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuizDTO | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [preparing, setPreparing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function handlePrepareTest(e?: FormEvent) {
    e?.preventDefault();
    const topics = customTopics
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (topics.length === 0) {
      setError(
        'Study at least one lecture/topic or enter studied topics (comma separated) to generate your 7-day weekly test.',
      );
      return;
    }

    setPreparing(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await apiRequest<{ quiz: GeneratedQuizDTO }>(
        '/ai/weekly-test/prepare',
        {
          method: 'POST',
          body: JSON.stringify({
            studiedTopics: topics,
            weakTopics: initialSummary.weakTopics,
            mistakeSummaries: initialSummary.mistakeSummaries,
            questionCount,
            preferredLanguage: tracker.profile.preferredLanguage || 'English',
          }),
        },
      );
      setActiveQuiz(res.quiz);
      setAnswers({});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to prepare weekly test right now.',
      );
    } finally {
      setPreparing(false);
    }
  }

  async function handleSubmitTest(e: FormEvent) {
    e.preventDefault();
    if (!activeQuiz) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await aiApi.submitQuiz(
        activeQuiz.id,
        (activeQuiz.questions ?? []).map((q) => ({
          questionId: q.id,
          answer: answers[q.id] ?? '',
        })),
      );
      setActiveQuiz(res.quiz);
      const qs = res.quiz.questions ?? [];
      const wrong = qs.filter((q) => q.isCorrect === false);
      const topicsList = customTopics
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const resolvedTopics = topicsList.length > 0 ? topicsList : ['Weekly Revision'];

      if (wrong.length > 0) {
        await studyTrackerApi.addMistakes(
          wrong.map((w) => ({
            topic: resolvedTopics[0] ?? 'Weekly Weak Topic',
            subject: 'Weekly Review',
            prompt: w.stem,
            yourAnswer: answers[w.id] ?? 'Skipped',
            correctAnswer: w.correctAnswer,
            explanation: w.explanation ?? null,
          })),
        );
      }

      await studyTrackerApi.recordWeeklyTestResult({
        title: res.quiz.title,
        weekStartDate: new Date(Date.now() - 7 * 86400000)
          .toISOString()
          .slice(0, 10),
        topicsTested: resolvedTopics,
        weakTopics:
          Number(res.quiz.lastScore ?? 0) < 70 ? resolvedTopics.slice(0, 5) : [],
        totalQuestions: qs.length,
        correctCount: qs.filter((q) => q.isCorrect === true).length,
        accuracyPercent: Math.round(Number(res.quiz.lastScore ?? 0)),
      });

      setSavedNotice(
        `Saved weekly test score (${res.quiz.lastScore ?? 0}%). ${wrong.length} missed question(s) added to your Mistake Notebook.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to grade weekly test.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell
      surface="navy"
      title="7-Day Weekly Assessment"
      subtitle="Targeted weekly assessment generated from topics you actually studied."
      headerSlot={
        <Link
          to="/study-tracker"
          className="rounded-xl bg-[#00205C] border border-white/25 px-3 py-2 text-xs font-semibold text-white"
        >
          Study Tracker &amp; Mistakes
        </Link>
      }
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-2xl bg-[#102C5C] border-2 border-orange-400/45 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-orange-500/20 px-3 py-1 text-xs font-bold text-orange-200">
                <CalendarClock className="h-3.5 w-3.5 text-orange-400" />
                {initialSummary.weeklyTestDue
                  ? '7-Day Test Window Ready'
                  : `Last test ${initialSummary.daysSinceLastWeeklyTest ?? 0} day(s) ago`}
              </div>
              <h1 className="mt-2 text-2xl font-extrabold">
                7-Day Weekly Revision Test
              </h1>
              <p className="text-xs text-[#C5D7FF] mt-1">
                Prepared automatically from the topics you studied over the past 7 days
                plus open weak topics from your local Mistake Notebook.
              </p>
            </div>
          </div>

          <form onSubmit={handlePrepareTest} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <label className="sm:col-span-3 space-y-1 text-xs">
                <span className="text-[#C5D7FF]">
                  Studied Topics (Last 7 Days)
                </span>
                <input
                  type="text"
                  value={customTopics}
                  onChange={(e) => setCustomTopics(e.target.value)}
                  placeholder="e.g. Electrostatics, Gauss Law, Thermodynamics"
                  className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3.5 py-2 text-sm text-white"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#C5D7FF]">Questions</span>
                <input
                  type="number"
                  min={3}
                  max={20}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3.5 py-2 text-sm text-white"
                />
              </label>
            </div>

            {initialSummary.weakTopics.length > 0 && (
              <div className="text-xs text-amber-200">
                Weak-topic focus included:{' '}
                <strong>{initialSummary.weakTopics.join(', ')}</strong>
              </div>
            )}

            <button
              type="submit"
              disabled={preparing}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-blue-600 px-5 py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {preparing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {preparing ? 'Preparing Weekly Test...' : 'Prepare Weekly Test Now'}
            </button>
          </form>
        </section>

        {error && (
          <div className="rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-3 text-xs text-red-100">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-3 text-xs text-emerald-100">
            {savedNotice}
          </div>
        )}

        {activeQuiz && (
          <form
            onSubmit={handleSubmitTest}
            className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5D7FF]/15 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-orange-300">
                  AI-Generated Weekly Assessment (Not Official PYQ)
                </span>
                <h2 className="text-lg font-bold">{activeQuiz.title}</h2>
              </div>
              {activeQuiz.lastScore !== null && (
                <div className="rounded-xl bg-[#071B45] border border-orange-400/50 px-3.5 py-1.5 text-sm font-bold text-orange-300">
                  Score: {activeQuiz.lastScore}%
                </div>
              )}
            </div>

            {(activeQuiz.questions ?? []).map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#3B82F6]">
                    Q{idx + 1} • {q.questionType} • {q.difficulty}
                  </span>
                  {q.isCorrect !== null && (
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        q.isCorrect ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      {q.isCorrect ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" /> Logged to Mistakes
                        </>
                      )}
                    </span>
                  )}
                </div>

                <div className="text-sm text-white">
                  <MathText text={q.stem} />
                </div>

                {q.options && q.options.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => (
                      <label
                        key={opt.key}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer select-none ${
                          answers[q.id] === opt.key
                            ? 'border-[#3B82F6] bg-[#102C5C] text-white'
                            : 'border-[#C5D7FF]/20 text-[#C5D7FF]'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          value={opt.key}
                          checked={answers[q.id] === opt.key}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                        />
                        <span>
                          <strong>{opt.key}.</strong> <MathText text={opt.text} inline />
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    rows={2}
                    value={answers[q.id] ?? ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Write your solution..."
                    className="w-full rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                  />
                )}

                {activeQuiz.completedAt && (
                  <div className="rounded-lg bg-[#102C5C] p-3 text-xs space-y-1">
                    <div className="font-bold text-emerald-300">
                      Answer: <MathText text={q.correctAnswer} inline />
                    </div>
                    <div className="text-[#C5D7FF]">
                      <MathText text={q.explanation} />
                    </div>
                  </div>
                )}
              </div>
            ))}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              {submitting ? 'Grading...' : 'Submit Weekly Test & Save Analysis'}
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
