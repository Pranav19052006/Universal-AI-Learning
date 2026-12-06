import type {
  AIQuizQuestionType,
  DocumentExportType,
  GeneratedQuizDTO,
  LearningResourceDTO,
} from '@universal-ai-learning/shared';
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Loader2,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { DocumentExportModal } from '../../components/DocumentExportModal';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi } from '../../lib/aiApi';
import { apiRequest } from '../../lib/apiClient';
import { studyTrackerApi } from '../../lib/studyTrackerApi';

function parseSelectedKeys(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function AIQuizzesPage() {
  usePageMeta(
    'AI Quiz Generator',
    'Generate configurable single/multi-correct AI practice quizzes with negative marking, timer, separate answer key, and PDF/PPTX/DOCX export.',
  );
  const [searchParams] = useSearchParams();

  const [quizzes, setQuizzes] = useState<GeneratedQuizDTO[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuizDTO | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);

  const [resourceId, setResourceId] = useState(() => searchParams.get('resourceId') ?? '');
  const [topicPrompt, setTopicPrompt] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [chapterTitle, setChapterTitle] = useState('');
  const [questionType, setQuestionType] = useState<AIQuizQuestionType>(
    () => (searchParams.get('qType') as AIQuizQuestionType) || 'MIXED',
  );
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [questionCount, setQuestionCount] = useState(5);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(10);
  const [positiveMarks, setPositiveMarks] = useState(4);
  const [negativeMarks, setNegativeMarks] = useState(1);

  const [activeTab, setActiveTab] = useState<'ATTEMPT' | 'ANSWER_KEY'>('ATTEMPT');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportType, setExportType] = useState<DocumentExportType>('MCQ_QUESTION_PAPER');

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function selectQuiz(quiz: GeneratedQuizDTO, resetTimer = true) {
    setActiveQuiz(quiz);
    const initial: Record<string, string> = {};
    for (const q of quiz.questions ?? []) {
      initial[q.id] = q.userAnswer ?? '';
    }
    setAnswers(initial);
    setActiveTab(quiz.completedAt ? 'ANSWER_KEY' : 'ATTEMPT');
    if (resetTimer) {
      if (!quiz.completedAt && quiz.timeLimitMinutes) {
        setSecondsLeft(quiz.timeLimitMinutes * 60);
      } else {
        setSecondsLeft(null);
      }
    }
  }

  async function loadQuizzes() {
    try {
      const list = await aiApi.listQuizzes();
      setQuizzes(list);
      if (list.length > 0 && !activeQuiz) selectQuiz(list[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI quizzes.');
    }
  }

  useEffect(() => {
    void loadQuizzes();
    apiRequest<LearningResourceDTO[]>('/resources?limit=30')
      .then(setResources)
      .catch(() => setResources([]));
  }, []);

  // Countdown timer for unsubmitted timed quiz
  useEffect(() => {
    if (!activeQuiz || activeQuiz.completedAt || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      if (!submitting) {
        void submitCurrentQuiz();
      }
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuiz?.id, activeQuiz?.completedAt, secondsLeft, submitting]);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res = await aiApi.generateQuiz({
        resourceId: resourceId || null,
        topicPrompt: topicPrompt.trim() || undefined,
        subjectName: subjectName.trim() || undefined,
        chapterTitle: chapterTitle.trim() || undefined,
        questionType,
        difficulty,
        questionCount,
        timeLimitMinutes,
        positiveMarks,
        negativeMarks,
      });
      selectQuiz(res.quiz, true);
      await loadQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate quiz.');
    } finally {
      setGenerating(false);
    }
  }

  async function submitCurrentQuiz() {
    if (!activeQuiz || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = (activeQuiz.questions ?? []).map((q) => ({
        questionId: q.id,
        answer: answers[q.id] ?? '',
      }));
      const res = await aiApi.submitQuiz(activeQuiz.id, payload);
      selectQuiz(res.quiz, false);
      setSecondsLeft(null);
      setActiveTab('ANSWER_KEY');
      const qs = res.quiz.questions ?? [];
      const wrong = qs.filter((q) => q.isCorrect === false);
      await studyTrackerApi
        .recordActivity({
          minutes: Math.max(10, qs.length * 2),
          topic: res.quiz.chapterTitle || topicPrompt.trim() || res.quiz.title,
        })
        .catch(() => {});
      if (wrong.length > 0) {
        await studyTrackerApi
          .addMistakes(
            wrong.map((q) => ({
              prompt: q.stem,
              topic: res.quiz.chapterTitle || topicPrompt.trim() || res.quiz.title,
              yourAnswer: answers[q.id] || 'Skipped',
              correctAnswer: q.correctAnswer,
              explanation: q.explanation,
            })),
          )
          .catch(() => {});
      }
      await loadQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to grade quiz.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitQuiz(e: FormEvent) {
    e.preventDefault();
    await submitCurrentQuiz();
  }

  async function handleDeleteQuiz(id: string) {
    try {
      await aiApi.deleteQuiz(id);
      if (activeQuiz?.id === id) setActiveQuiz(null);
      await loadQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete quiz.');
    }
  }

  const scoreSummary = useMemo(() => {
    if (!activeQuiz) return null;
    const qs = activeQuiz.questions ?? [];
    const pos = activeQuiz.positiveMarks ?? 1;
    const neg = activeQuiz.negativeMarks ?? 0;
    const correct = qs.filter((q) => q.isCorrect === true).length;
    const wrongAnswered = qs.filter(
      (q) => q.isCorrect === false && (q.userAnswer ?? '').trim().length > 0,
    ).length;
    const rawScore = Number((correct * pos - wrongAnswered * neg).toFixed(2));
    const maxScore = Number((qs.length * pos).toFixed(2));
    return { correct, wrongAnswered, rawScore, maxScore, pos, neg };
  }, [activeQuiz]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <AIWorkspaceShell
      title="AI Quiz & Question Paper Generator"
      subtitle="Configure single/multiple-correct MCQs, marks scheme, and timer — attempt cleanly without answer leaks, then review or export separate Answer Keys."
    >
      {/* Explicit PYQ vs AI-Generated source distinction */}
      <div className="rounded-xl border border-[#3B82F6]/35 bg-[#102C5C] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-[#C5D7FF]">
          <strong className="text-white">Source Distinction:</strong> Quizzes generated here are{' '}
          <span className="text-blue-300 font-semibold">
            AI-Generated Practice &amp; Expected Questions
          </span>
          . Verified Previous Year Questions (with exam &amp; year citations) live in the PYQ Bank.
        </div>
        <Link
          to="/exams/pyqs"
          className="rounded-lg border border-[#3B82F6]/50 bg-[#071B45] px-3 py-1 font-semibold text-white hover:bg-[#3B82F6]"
        >
          Open Verified Official PYQs →
        </Link>
      </div>

      <form
        onSubmit={handleGenerate}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <label className="md:col-span-3 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">Source Resource (Optional)</span>
            <select
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            >
              <option value="">Generate from topic prompt</option>
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
          <label className="md:col-span-4 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">Topic / Focus Prompt</span>
            <input
              type="text"
              value={topicPrompt}
              onChange={(e) => setTopicPrompt(e.target.value)}
              placeholder="e.g., Rotational Mechanics & Moment of Inertia"
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white placeholder:text-[#C5D7FF]/50"
            />
          </label>
          <label className="md:col-span-2 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">Subject</span>
            <input
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="Physics"
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white placeholder:text-[#C5D7FF]/50"
            />
          </label>
          <label className="md:col-span-3 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">Chapter Title</span>
            <input
              type="text"
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              placeholder="Chapter 5"
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white placeholder:text-[#C5D7FF]/50"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-12 gap-3 items-end">
          <label className="md:col-span-3 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">Question Type</span>
            <select
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value as AIQuizQuestionType)}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
            >
              <option value="MIXED">Mixed Question Paper</option>
              <option value="MCQ_SINGLE">Single-Correct MCQ</option>
              <option value="MCQ_MULTI">Multiple-Correct MCQ</option>
              <option value="ASSERTION_REASON">Assertion &amp; Reason</option>
              <option value="TRUE_FALSE">True / False</option>
              <option value="FILL_BLANK">Fill in the Blank</option>
              <option value="SHORT_ANSWER">Short Answer</option>
              <option value="DESCRIPTIVE">Descriptive</option>
              <option value="NUMERICAL">Numerical</option>
              <option value="CODING">Coding</option>
            </select>
          </label>
          <label className="md:col-span-2 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">Difficulty</span>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-2 text-white"
            >
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </label>
          <label className="md:col-span-1 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">Count</span>
            <input
              type="number"
              min={1}
              max={30}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
            />
          </label>
          <label className="md:col-span-2 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">Timer (Min)</span>
            <input
              type="number"
              min={1}
              max={180}
              value={timeLimitMinutes}
              onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
            />
          </label>
          <label className="md:col-span-1 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">+Marks</span>
            <input
              type="number"
              step="0.5"
              min={0.5}
              max={20}
              value={positiveMarks}
              onChange={(e) => setPositiveMarks(Number(e.target.value))}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-2 text-white"
            />
          </label>
          <label className="md:col-span-1 space-y-1 text-xs">
            <span className="text-[#C5D7FF]">−Neg</span>
            <input
              type="number"
              step="0.25"
              min={0}
              max={10}
              value={negativeMarks}
              onChange={(e) => setNegativeMarks(Number(e.target.value))}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-2 text-white"
            />
          </label>
          <button
            type="submit"
            disabled={generating || (!resourceId && !topicPrompt.trim())}
            className="col-span-2 md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Generate
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-4 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-white">Practice Quizzes ({quizzes.length})</h2>
          {quizzes.length === 0 ? (
            <p className="text-xs text-[#C5D7FF]/80">No generated quizzes yet.</p>
          ) : (
            quizzes.map((q) => (
              <div
                key={q.id}
                className={`rounded-xl border p-3 flex items-start justify-between gap-2 ${
                  activeQuiz?.id === q.id
                    ? 'border-[#3B82F6] bg-[#071B45]'
                    : 'border-[#C5D7FF]/15 bg-[#071B45]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectQuiz(q, true)}
                  className="text-left flex-1 cursor-pointer"
                >
                  <div className="text-xs font-semibold text-white">{q.title}</div>
                  <div className="mt-0.5 text-[11px] text-[#C5D7FF]">
                    {q.questionCount} Qs • {q.questionType}
                    {q.timeLimitMinutes ? ` • ${q.timeLimitMinutes}m` : ''}
                    {q.lastScore !== null ? ` • Score: ${q.lastScore}%` : ''}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label="Delete quiz"
                  onClick={() => void handleDeleteQuiz(q.id)}
                  className="text-[#C5D7FF]/70 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </aside>

        <section className="lg:col-span-8 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
          {!activeQuiz ? (
            <p className="text-sm text-[#C5D7FF]">Generate or pick a quiz to start practicing.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C5D7FF]/15 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-block rounded-md bg-blue-500/20 border border-[#3B82F6]/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C5D7FF]">
                      AI-Generated Practice (Not Official PYQ)
                    </span>
                    {activeQuiz.subjectName && (
                      <span className="rounded-md bg-[#071B45] px-2 py-0.5 text-[10px] text-[#C5D7FF]">
                        {activeQuiz.subjectName}
                      </span>
                    )}
                    {activeQuiz.chapterTitle && (
                      <span className="rounded-md bg-[#071B45] px-2 py-0.5 text-[10px] text-[#C5D7FF]">
                        {activeQuiz.chapterTitle}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-white">{activeQuiz.title}</h2>
                  <p className="text-[11px] text-[#C5D7FF]">
                    Scheme: +{activeQuiz.positiveMarks ?? 1} / −{activeQuiz.negativeMarks ?? 0}
                    {activeQuiz.timeLimitMinutes
                      ? ` • Duration: ${activeQuiz.timeLimitMinutes} min`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {secondsLeft !== null && !activeQuiz.completedAt && (
                    <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-amber-400/50 px-3 py-1.5 text-xs font-bold text-amber-300">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTimer(secondsLeft)}
                    </div>
                  )}
                  {scoreSummary && activeQuiz.completedAt && (
                    <div className="rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3.5 py-1.5 text-xs font-bold text-white">
                      {scoreSummary.rawScore} / {scoreSummary.maxScore} ({activeQuiz.lastScore}%)
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setExportType('MCQ_QUESTION_PAPER');
                      setExportModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-xs text-white hover:border-[#3B82F6] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Export Paper
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportType('ANSWER_KEY_SOLUTIONS');
                      setExportModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-xs text-emerald-300 hover:border-emerald-400 cursor-pointer"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Export Key
                  </button>
                </div>
              </div>

              {/* Separate Practice Attempt vs Answer Key & Solutions tabs */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('ATTEMPT')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    activeTab === 'ATTEMPT'
                      ? 'bg-[#3B82F6] text-white'
                      : 'border border-[#C5D7FF]/25 bg-[#071B45] text-[#C5D7FF]'
                  }`}
                >
                  Practice Paper
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ANSWER_KEY')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    activeTab === 'ANSWER_KEY'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-[#C5D7FF]/25 bg-[#071B45] text-[#C5D7FF]'
                  }`}
                >
                  {activeQuiz.completedAt
                    ? 'Answer Key & Detailed Solutions'
                    : 'Reveal Answer Key'}
                </button>
              </div>

              {activeTab === 'ATTEMPT' ? (
                <form onSubmit={handleSubmitQuiz} className="space-y-4">
                  {(activeQuiz.questions ?? []).map((q, idx) => {
                    const isMulti = q.questionType === 'MCQ_MULTI';
                    const selectedSet = parseSelectedKeys(answers[q.id] ?? '');

                    return (
                      <div
                        key={q.id}
                        className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#3B82F6]">
                            Q{idx + 1} • {q.questionType.replace(/_/g, ' ')} • {q.difficulty}
                          </span>
                          {activeQuiz.completedAt && q.isCorrect !== null && (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                q.isCorrect ? 'text-emerald-300' : 'text-red-300'
                              }`}
                            >
                              {q.isCorrect ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                                </>
                              ) : (
                                <>
                                  <XCircle className="h-3.5 w-3.5" /> Incorrect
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
                            {q.options.map((opt) => {
                              const checked = isMulti
                                ? selectedSet.includes(opt.key)
                                : answers[q.id] === opt.key;
                              return (
                                <label
                                  key={opt.key}
                                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer select-none ${
                                    checked
                                      ? 'border-[#3B82F6] bg-[#102C5C] text-white'
                                      : 'border-[#C5D7FF]/20 text-[#C5D7FF]'
                                  }`}
                                >
                                  <input
                                    type={isMulti ? 'checkbox' : 'radio'}
                                    name={q.id}
                                    value={opt.key}
                                    checked={checked}
                                    onChange={() => {
                                      if (isMulti) {
                                        const next = checked
                                          ? selectedSet.filter((k) => k !== opt.key)
                                          : [...selectedSet, opt.key].sort();
                                        setAnswers((prev) => ({
                                          ...prev,
                                          [q.id]: next.join(','),
                                        }));
                                      } else {
                                        setAnswers((prev) => ({
                                          ...prev,
                                          [q.id]: opt.key,
                                        }));
                                      }
                                    }}
                                  />
                                  <span>
                                    <strong>{opt.key}.</strong>{' '}
                                    <MathText text={opt.text} inline />
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        ) : (
                          <textarea
                            rows={2}
                            value={answers[q.id] ?? ''}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Type your answer..."
                            className="w-full rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                          />
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
                  >
                    {submitting ? 'Grading...' : 'Submit & Grade Answers'}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="overflow-x-auto rounded-xl border border-[#C5D7FF]/20">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#071B45] text-[#C5D7FF]">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Type</th>
                          <th className="px-3 py-2">Correct Answer</th>
                          <th className="px-3 py-2">Your Answer</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#C5D7FF]/10 bg-[#051434] text-white">
                        {(activeQuiz.questions ?? []).map((q, idx) => (
                          <tr key={q.id}>
                            <td className="px-3 py-2 font-bold">Q{idx + 1}</td>
                            <td className="px-3 py-2 text-[#C5D7FF]">{q.questionType}</td>
                            <td className="px-3 py-2 font-semibold text-emerald-300">
                              {q.correctAnswer}
                            </td>
                            <td className="px-3 py-2">{q.userAnswer || '—'}</td>
                            <td className="px-3 py-2">
                              {q.isCorrect === true
                                ? 'Correct'
                                : q.isCorrect === false
                                  ? 'Incorrect'
                                  : 'Unattempted'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {(activeQuiz.questions ?? []).map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[#C5D7FF]/15 bg-[#071B45] p-4 space-y-1.5 text-xs"
                    >
                      <div className="font-bold text-white">
                        Q{idx + 1}. <MathText text={q.stem} inline />
                      </div>
                      <div className="text-emerald-300 font-semibold">
                        Answer Key: <MathText text={q.correctAnswer} inline />
                      </div>
                      <div className="text-[#C5D7FF] leading-relaxed">
                        <MathText text={q.explanation} />
                      </div>
                      {q.sourceReference && (
                        <div className="text-[11px] text-[#93C5FD]">
                          Reference: {q.sourceReference}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {activeQuiz && (
        <DocumentExportModal
          isOpen={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          defaultExportType={exportType}
          sourceId={activeQuiz.id}
          defaultTitle={activeQuiz.title}
          defaultChapterTitle={activeQuiz.chapterTitle ?? activeQuiz.title}
          defaultSubjectName={activeQuiz.subjectName ?? ''}
        />
      )}
    </AIWorkspaceShell>
  );
}
