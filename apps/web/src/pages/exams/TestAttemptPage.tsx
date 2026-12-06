import type { TestAttemptDTO } from '@universal-ai-learning/shared';
import { Clock, Flag, Loader2, Maximize2, Minimize2, Play, Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';

export function TestAttemptPage() {
  usePageMeta('Live CBT Examination', 'Timed computer-based test with question palette and server auto-submit.');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState<TestAttemptDTO | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [hasStartedAttempt, setHasStartedAttempt] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  useEffect(() => {
    if (!id) return;
    examApi
      .getAttempt(id)
      .then((res) => {
        const att = res.attempt;
        if (att.status !== 'IN_PROGRESS') {
          navigate(`/exams/attempts/${att.id}/result`, { replace: true });
          return;
        }
        setAttempt(att);
        const ansMap: Record<string, string> = {};
        const revMap: Record<string, boolean> = {};
        for (const r of att.responses) {
          if (r.selectedAnswer) ansMap[r.questionId] = r.selectedAnswer;
          if (r.isMarkedForReview) revMap[r.questionId] = true;
        }
        setAnswers(ansMap);
        setMarked(revMap);
        const diff = Math.max(0, Math.floor((new Date(att.endsAt).getTime() - Date.now()) / 1000));
        setSecondsLeft(diff);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load test.'));
  }, [id, navigate]);

  useEffect(() => {
    if (secondsLeft === null || !attempt) return;
    if (secondsLeft <= 0) {
      void handleFinalSubmit(true);
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s !== null ? Math.max(0, s - 1) : null));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft, attempt?.id]);

  const questions = attempt?.questions ?? [];
  const activeQ = questions[currentIdx];

  const sections = useMemo(() => attempt?.configSnapshot.sections ?? [], [attempt]);

  async function persistQuestionState(
    questionId: string,
    selectedAnswer: string | null,
    isMarkedForReview: boolean,
  ) {
    if (!attempt) return;
    setSaving(true);
    try {
      const res = await examApi.saveResponse(attempt.id, {
        questionId,
        selectedAnswer,
        isMarkedForReview,
      });
      if (res.autoSubmittedAttempt) {
        navigate(`/exams/attempts/${attempt.id}/result`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save response.');
    } finally {
      setSaving(false);
    }
  }

  async function handleFinalSubmit(forceAutoSubmit = false) {
    if (!attempt || submitting) return;
    setSubmitting(true);
    try {
      const payload = questions.map((q) => ({
        questionId: q.id,
        selectedAnswer: answers[q.id] ?? null,
        isMarkedForReview: Boolean(marked[q.id]),
      }));
      await examApi.submitAttempt(attempt.id, {
        forceAutoSubmit,
        responses: payload,
      });
      navigate(`/exams/attempts/${attempt.id}/result`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
      setSubmitting(false);
    }
  }

  function formatTimer(secs: number | null): string {
    if (secs === null) return '--:--';
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    return hrs > 0
      ? `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function toggleMultiOption(questionId: string, key: string) {
    const existing = (answers[questionId] ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    const next = existing.includes(key)
      ? existing.filter((k) => k !== key)
      : [...existing, key];
    const joined = next.sort().join(',');
    setAnswers((p) => ({ ...p, [questionId]: joined }));
  }

  if (!attempt || !activeQ) {
    return (
      <div className="min-h-screen bg-[#071B45] text-white flex items-center justify-center p-6">
        {error ? (
          <div className="rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-[#C5D7FF]">
            <Loader2 className="h-4 w-4 animate-spin" /> Preparing exam environment...
          </div>
        )}
      </div>
    );
  }

  const hasSavedProgress = attempt.responses.some(
    (r) => Boolean(r.selectedAnswer?.trim()) || r.isMarkedForReview,
  );

  if (!hasStartedAttempt && !hasSavedProgress) {
    return (
      <div className="min-h-screen bg-[#071B45] text-white flex items-center justify-center p-6">
        <div className="max-w-2xl w-full rounded-2xl border border-[#C5D7FF]/25 bg-[#102C5C] p-6 sm:p-8 space-y-5 shadow-2xl">
          <div className="border-b border-[#C5D7FF]/20 pb-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#3B82F6]">
              UNIVERSAL AI LEARNING • CBT Exam Briefing
            </div>
            <h1 className="mt-1 text-2xl font-bold text-white">{attempt.title}</h1>
            <p className="text-sm text-[#C5D7FF]">{attempt.examName}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
            <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-3">
              <div className="text-[#C5D7FF]">Duration</div>
              <div className="mt-1 text-base font-bold text-white">
                {attempt.configSnapshot.durationMinutes} min
              </div>
            </div>
            <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-3">
              <div className="text-[#C5D7FF]">Questions</div>
              <div className="mt-1 text-base font-bold text-white">{questions.length}</div>
            </div>
            <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-3">
              <div className="text-[#C5D7FF]">Max Marks</div>
              <div className="mt-1 text-base font-bold text-white">
                {attempt.configSnapshot.totalMarks}
              </div>
            </div>
            <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-3">
              <div className="text-[#C5D7FF]">Marking</div>
              <div className="mt-1 text-base font-bold text-emerald-300">
                +{attempt.configSnapshot.positiveMarks} / −{attempt.configSnapshot.negativeMarks}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-4 space-y-2 text-xs text-[#C5D7FF]">
            <div className="font-bold text-white">Examination Instructions</div>
            <ul className="list-disc list-inside space-y-1">
              <li>
                Correct answers earn +{attempt.configSnapshot.positiveMarks} marks; incorrect
                attempted responses deduct {attempt.configSnapshot.negativeMarks} marks. Unanswered
                questions score 0.
              </li>
              <li>
                Use the Question Palette to jump between questions and mark tricky items for review.
              </li>
              <li>
                Your answers auto-save on change, and the test auto-submits cleanly when time expires.
              </li>
              {attempt.configSnapshot.instructions && <li>{attempt.configSnapshot.instructions}</li>}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/exams/mock-tests')}
              className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-4 py-2.5 text-xs font-semibold text-[#C5D7FF] hover:text-white cursor-pointer"
            >
              Back to Mock Tests
            </button>
            <button
              type="button"
              onClick={() => {
                setHasStartedAttempt(true);
                document.documentElement.requestFullscreen?.().catch(() => {});
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <Play className="h-4 w-4" />
              Begin Timed Test (Full Screen)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#071B45] text-white flex flex-col">
      <header className="border-b border-[#C5D7FF]/20 bg-[#102C5C] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-white">{attempt.title}</div>
          <div className="text-xs text-[#C5D7FF]">
            {attempt.examName} • +{attempt.configSnapshot.positiveMarks} / -
            {attempt.configSnapshot.negativeMarks}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-xs text-[#C5D7FF] hover:text-white cursor-pointer"
            title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit FS' : 'Full Screen'}</span>
          </button>
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/50 px-3 py-1.5 text-sm font-mono font-bold text-white">
            <Clock className="h-4 w-4 text-[#3B82F6]" />
            {formatTimer(secondsLeft)}
          </div>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
          >
            Submit Test
          </button>
        </div>
      </header>

      {sections.length > 0 && (
        <div className="border-b border-[#C5D7FF]/15 bg-[#0A2150] px-4 sm:px-6 py-2 flex items-center gap-2 overflow-x-auto text-xs">
          <span className="text-[#C5D7FF] font-semibold">Sections:</span>
          {sections.map((s) => (
            <span
              key={s.id}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1 text-white"
            >
              {s.title} (+{s.positiveMarks}/-{s.negativeMarks})
            </span>
          ))}
        </div>
      )}

      <main className="mx-auto max-w-7xl w-full flex-1 px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#C5D7FF]">
              <span className="font-bold text-[#3B82F6]">
                Question {currentIdx + 1} of {questions.length} • {activeQ.questionType}
              </span>
              <span>{activeQ.difficulty}</span>
            </div>

            <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-4 text-sm leading-relaxed text-white">
              <MathText text={activeQ.stemMarkdown} />
            </div>

            {activeQ.questionType === 'MCQ_MULTI' ? (
              <div className="space-y-2 text-xs">
                {activeQ.options.map((opt) => {
                  const selectedSet = (answers[activeQ.id] ?? '').split(',');
                  const checked = selectedSet.includes(opt.optionKey);
                  return (
                    <label
                      key={opt.optionKey}
                      className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer select-none ${
                        checked
                          ? 'border-[#3B82F6] bg-[#071B45] text-white'
                          : 'border-[#C5D7FF]/20 bg-[#071B45]/50 text-[#C5D7FF]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMultiOption(activeQ.id, opt.optionKey)}
                      />
                      <span>
                        <strong>{opt.optionKey}.</strong>{' '}
                        <MathText text={opt.optionText} inline />
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : activeQ.options.length > 0 ? (
              <div className="space-y-2 text-xs">
                {activeQ.options.map((opt) => (
                  <label
                    key={opt.optionKey}
                    className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer select-none ${
                      answers[activeQ.id] === opt.optionKey
                        ? 'border-[#3B82F6] bg-[#071B45] text-white'
                        : 'border-[#C5D7FF]/20 bg-[#071B45]/50 text-[#C5D7FF]'
                    }`}
                  >
                    <input
                      type="radio"
                      name={activeQ.id}
                      value={opt.optionKey}
                      checked={answers[activeQ.id] === opt.optionKey}
                      onChange={(e) =>
                        setAnswers((p) => ({ ...p, [activeQ.id]: e.target.value }))
                      }
                    />
                    <span>
                      <strong>{opt.optionKey}.</strong>{' '}
                      <MathText text={opt.optionText} inline />
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <textarea
                rows={activeQ.questionType === 'DESCRIPTIVE' || activeQ.questionType === 'CODING' ? 6 : 2}
                value={answers[activeQ.id] ?? ''}
                onChange={(e) =>
                  setAnswers((p) => ({ ...p, [activeQ.id]: e.target.value }))
                }
                placeholder="Type your numerical, short, or descriptive answer..."
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 p-3 text-sm text-white"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#C5D7FF]/15 text-xs">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !marked[activeQ.id];
                  setMarked((p) => ({ ...p, [activeQ.id]: next }));
                  void persistQuestionState(activeQ.id, answers[activeQ.id] ?? null, next);
                }}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 cursor-pointer ${
                  marked[activeQ.id]
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-[#C5D7FF]/25 text-[#C5D7FF]'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {marked[activeQ.id] ? 'Marked' : 'Mark for Review'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAnswers((p) => {
                    const copy = { ...p };
                    delete copy[activeQ.id];
                    return copy;
                  });
                  void persistQuestionState(activeQ.id, null, Boolean(marked[activeQ.id]));
                }}
                className="rounded-xl border border-[#C5D7FF]/25 px-3 py-2 text-[#C5D7FF] hover:text-white cursor-pointer"
              >
                Clear Response
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void persistQuestionState(
                    activeQ.id,
                    answers[activeQ.id] ?? null,
                    Boolean(marked[activeQ.id]),
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl bg-[#3B82F6] px-3 py-2 font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Save Answer
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3.5 py-2 text-white disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentIdx >= questions.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3.5 py-2 text-white disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-4 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">Question Palette</h2>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const hasAnswer = Boolean(answers[q.id]?.trim());
              const isMarked = Boolean(marked[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                    currentIdx === idx
                      ? 'border-white ring-2 ring-[#3B82F6] '
                      : 'border-[#C5D7FF]/25 '
                  }${
                    isMarked
                      ? 'bg-amber-500/30 text-amber-100'
                      : hasAnswer
                        ? 'bg-emerald-600/80 text-white'
                        : 'bg-[#071B45] text-[#C5D7FF]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="space-y-1 text-[11px] text-[#C5D7FF]">
            <div>Green: Answered ({Object.values(answers).filter((v) => v?.trim()).length})</div>
            <div>Amber: Marked for Review ({Object.values(marked).filter(Boolean).length})</div>
            <div>
              Navy: Unanswered (
              {Math.max(
                0,
                questions.length - Object.values(answers).filter((v) => v?.trim()).length,
              )}
              )
            </div>
          </div>
        </aside>
      </main>

      {confirmOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/30 p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold text-white">Confirm Final Submission</h3>
            <p className="text-xs text-[#C5D7FF]">
              Answered: {Object.values(answers).filter((v) => v?.trim()).length} / {questions.length}. Once submitted, your objective and subjective responses will be evaluated immediately.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl border border-[#C5D7FF]/25 px-4 py-2 text-xs text-white cursor-pointer"
              >
                Continue Test
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalSubmit(false)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Confirm & Evaluate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
