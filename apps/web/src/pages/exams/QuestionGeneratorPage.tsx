import type {
  ConfigurableExamDTO,
  ExamQuestionType,
  LearningResourceDTO,
  QuestionAttemptFeedbackDTO,
  QuestionDTO,
  QuestionGenerationBatchDTO,
  QuestionGeneratorDifficultyMode,
  QuestionGeneratorFocusMode,
  QuestionGeneratorSourceMode,
} from '@universal-ai-learning/shared';
import {
  Bookmark,
  CheckCircle2,
  Flag,
  Loader2,
  Play,
  Plus,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { lectureApi, questionsApi, testsApi } from '../../services/api';

const PRESET_EXAMS = [
  'NEET',
  'JEE Main',
  'JEE Advanced',
  'UPSC',
  'SSC',
  'Banking',
  'GATE',
  'CBSE / ICSE',
  'College Exams',
];

const SUBJECT_OPTIONS = [
  'Physics',
  'Chemistry',
  'Biology',
  'Mathematics',
  'Computer Science',
  'General Studies & Polity',
  'Quantitative Aptitude',
  'English & Comprehension',
];

const QUESTION_TYPE_OPTIONS: Array<{ value: ExamQuestionType; label: string }> = [
  { value: 'MCQ_SINGLE', label: 'MCQ (Single)' },
  { value: 'MCQ_MULTI', label: 'Multiple Correct' },
  { value: 'ASSERTION_REASON', label: 'Assertion & Reason' },
  { value: 'TRUE_FALSE', label: 'True / False' },
  { value: 'MATCH_FOLLOWING', label: 'Match the Following' },
  { value: 'FILL_BLANK', label: 'Fill in the Blanks' },
  { value: 'NUMERICAL', label: 'Numerical' },
  { value: 'INTEGER', label: 'Integer Type' },
  { value: 'SHORT_ANSWER', label: 'Short Answer' },
  { value: 'LONG_ANSWER', label: 'Long Answer' },
];

const QUICK_COUNTS = [5, 10, 20, 30, 50, 100];

export function QuestionGeneratorPage() {
  usePageMeta(
    'Generate Questions — VIDYA × VIGYAN',
    'AI Question Generator for NEET, JEE, UPSC, GATE, CBSE/ICSE, and College exams with saved practice sets, interactive checking, and CBT launch.',
  );

  const navigate = useNavigate();
  const [configs, setConfigs] = useState<ConfigurableExamDTO[]>([]);
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [batches, setBatches] = useState<QuestionGenerationBatchDTO[]>([]);

  // Configuration Form State
  const [selectedConfigId, setSelectedConfigId] = useState<string>('');
  const [customExamName, setCustomExamName] = useState<string>('NEET');
  const [subjectName, setSubjectName] = useState<string>('Physics');
  const [customSubject, setCustomSubject] = useState<string>('');
  const [chapterInput, setChapterInput] = useState<string>('');
  const [chapters, setChapters] = useState<string[]>(['Electrostatics']);
  const [topicInput, setTopicInput] = useState<string>('');
  const [topics, setTopics] = useState<string[]>(['Gauss Law']);
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [difficultyMode, setDifficultyMode] =
    useState<QuestionGeneratorDifficultyMode>('MEDIUM');
  const [questionTypes, setQuestionTypes] = useState<ExamQuestionType[]>([
    'MCQ_SINGLE',
    'ASSERTION_REASON',
  ]);
  const [sourceMode, setSourceMode] =
    useState<QuestionGeneratorSourceMode>('AI_GENERATED');
  const [focusMode, setFocusMode] = useState<QuestionGeneratorFocusMode>('GENERAL');
  const [resourceId, setResourceId] = useState<string>('');
  const [createPracticeTest, setCreatePracticeTest] = useState<boolean>(false);

  // Generated Output State
  const [activeBatch, setActiveBatch] = useState<QuestionGenerationBatchDTO | null>(null);
  const [questions, setQuestions] = useState<QuestionDTO[]>([]);
  const [practiceMockTestId, setPracticeMockTestId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Per-question interactive state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<
    Record<string, QuestionAttemptFeedbackDTO>
  >({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});

  async function loadInitial() {
    const [cfgRes, resList, batchRes] = await Promise.all([
      questionsApi.listConfigs().catch(() => ({ exams: [] })),
      lectureApi.listResources({ limit: 30 }).catch(() => []),
      questionsApi.listGenerationBatches().catch(() => ({ batches: [] })),
    ]);
    setConfigs(cfgRes.exams);
    if (cfgRes.exams.length > 0) {
      setSelectedConfigId(cfgRes.exams[0].id);
    }
    setResources(resList);
    setBatches(batchRes.batches);
    if (batchRes.batches.length > 0 && !activeBatch) {
      await loadBatch(batchRes.batches[0].id);
    }
  }

  async function loadBatch(batchId: string) {
    try {
      const detail = await questionsApi.getGenerationBatch(batchId);
      setActiveBatch(detail.batch);
      setQuestions(detail.questions);
      setPracticeMockTestId(null);
      setAnswers({});
      setFeedbackMap({});
    } catch {
      // ignore if batch missing
    }
  }

  useEffect(() => {
    void loadInitial();
  }, []);

  function addChapter() {
    const clean = chapterInput.trim();
    if (!clean || chapters.includes(clean)) return;
    setChapters((prev) => [...prev, clean]);
    setChapterInput('');
  }

  function addTopic() {
    const clean = topicInput.trim();
    if (!clean || topics.includes(clean)) return;
    setTopics((prev) => [...prev, clean]);
    setTopicInput('');
  }

  function toggleType(qt: ExamQuestionType) {
    setQuestionTypes((prev) => {
      if (prev.includes(qt)) {
        return prev.length > 1 ? prev.filter((item) => item !== qt) : prev;
      }
      return [...prev, qt];
    });
  }

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const effectiveSubject =
        subjectName === 'CUSTOM' ? customSubject.trim() || 'General Studies' : subjectName;
      const effectiveChapters = chapterInput.trim()
        ? Array.from(new Set([...chapters, chapterInput.trim()]))
        : chapters;
      const effectiveTopics = topicInput.trim()
        ? Array.from(new Set([...topics, topicInput.trim()]))
        : topics;

      const res = await questionsApi.generateQuestions({
        examId: selectedConfigId === 'CUSTOM' ? null : selectedConfigId || null,
        customExamName:
          selectedConfigId === 'CUSTOM' || !selectedConfigId
            ? customExamName.trim() || 'Custom Exam'
            : undefined,
        subjectName: effectiveSubject,
        chapters: effectiveChapters,
        topics: effectiveTopics,
        questionCount,
        difficultyMode,
        questionTypes,
        sourceMode,
        focusMode,
        resourceId: resourceId || null,
        saveToBank: true,
        createPracticeTest,
      });

      setActiveBatch(res.batch);
      setQuestions(res.questions);
      setPracticeMockTestId(res.practiceMockTestId ?? null);
      if (res.notes) setNotice(res.notes);
      setAnswers({});
      setFeedbackMap({});
      const listRes = await questionsApi.listGenerationBatches();
      setBatches(listRes.batches);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate question set right now.',
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleCheckAnswer(q: QuestionDTO) {
    const ans = (answers[q.id] ?? '').trim();
    if (!ans) return;
    setCheckingId(q.id);
    try {
      const res = await questionsApi.checkGeneratedQuestionAnswer(q.id, { answer: ans });
      setFeedbackMap((prev) => ({ ...prev, [q.id]: res.feedback }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate answer.');
    } finally {
      setCheckingId(null);
    }
  }

  async function handleBookmark(questionId: string) {
    try {
      await questionsApi.bookmarkQuestion({ questionId });
      setBookmarkedIds((prev) => ({ ...prev, [questionId]: true }));
    } catch {
      // ignore
    }
  }

  async function handleReportSubmit(questionId: string) {
    if (!reportReason.trim()) return;
    try {
      const res = await questionsApi.reportQuestion(questionId, {
        reason: reportReason.trim(),
      });
      setQuestions((prev) =>
        prev.map((item) => (item.id === questionId ? res.question : item)),
      );
      setReportTargetId(null);
      setReportReason('');
    } catch {
      // ignore
    }
  }

  async function handleLaunchPracticeTest() {
    if (!practiceMockTestId) return;
    try {
      const started = await testsApi.startAttempt({ mockTestId: practiceMockTestId });
      navigate(`/exams/attempt/${started.attempt.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not launch CBT test.');
    }
  }

  return (
    <ExamWorkspaceShell
      title="AI Question Generator"
      subtitle="Build custom NEET, JEE, UPSC, GATE, Board, or College practice sets with strict separation between AI Practice Questions and Verified PYQs."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#F98F08]" />
              Configure Question Set
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Target Exam</span>
              <select
                value={selectedConfigId}
                onChange={(e) => setSelectedConfigId(e.target.value)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              >
                {configs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value="CUSTOM">Other / Custom Exam</option>
              </select>
            </label>

            {(selectedConfigId === 'CUSTOM' || configs.length === 0) && (
              <label className="space-y-1">
                <span className="text-[#C5D7FF]">Preset / Custom Exam Name</span>
                <input
                  list="preset-exams-list"
                  type="text"
                  value={customExamName}
                  onChange={(e) => setCustomExamName(e.target.value)}
                  className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
                />
                <datalist id="preset-exams-list">
                  {PRESET_EXAMS.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
            )}

            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Subject</span>
              <select
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                <option value="CUSTOM">Custom Subject...</option>
              </select>
            </label>

            {subjectName === 'CUSTOM' && (
              <label className="space-y-1">
                <span className="text-[#C5D7FF]">Custom Subject Name</span>
                <input
                  type="text"
                  required
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="e.g., Data Structures"
                  className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
                />
              </label>
            )}
          </div>

          {/* Multi-Chapter Input */}
          <div className="space-y-1.5">
            <span className="text-[#C5D7FF]">Chapters (Multiple Allowed)</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={chapterInput}
                onChange={(e) => setChapterInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addChapter();
                  }
                }}
                placeholder="Add chapter (e.g., Current Electricity)"
                className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
              <button
                type="button"
                onClick={addChapter}
                className="rounded-xl bg-[#1A6290] px-3 py-2 text-white font-semibold hover:bg-[#3B82F6] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {chapters.map((ch) => (
                <span
                  key={ch}
                  className="inline-flex items-center gap-1 rounded-full bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-0.5 text-[11px] text-white"
                >
                  {ch}
                  <button
                    type="button"
                    onClick={() =>
                      setChapters((prev) => prev.filter((item) => item !== ch))
                    }
                    className="text-[#C5D7FF] hover:text-rose-300 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Topics Input */}
          <div className="space-y-1.5">
            <span className="text-[#C5D7FF]">Topics / Custom Topic</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTopic();
                  }
                }}
                placeholder="Add topic (e.g., Electric Flux)"
                className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
              <button
                type="button"
                onClick={addTopic}
                className="rounded-xl bg-[#1A6290] px-3 py-2 text-white font-semibold hover:bg-[#3B82F6] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {topics.map((tp) => (
                <span
                  key={tp}
                  className="inline-flex items-center gap-1 rounded-full bg-[#071B45] border border-emerald-400/30 px-2.5 py-0.5 text-[11px] text-emerald-200"
                >
                  {tp}
                  <button
                    type="button"
                    onClick={() =>
                      setTopics((prev) => prev.filter((item) => item !== tp))
                    }
                    className="hover:text-rose-300 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Question Count & Difficulty */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[#C5D7FF]">Question Count</span>
              <input
                type="number"
                min={1}
                max={100}
                value={questionCount}
                onChange={(e) =>
                  setQuestionCount(Math.max(1, Math.min(100, Number(e.target.value) || 5)))
                }
                className="w-20 rounded-lg bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-1 text-center text-white"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_COUNTS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestionCount(cnt)}
                  className={`rounded-lg px-2.5 py-1 font-semibold border cursor-pointer ${
                    questionCount === cnt
                      ? 'bg-[#F98F08] border-[#F98F08] text-[#00205C]'
                      : 'bg-[#071B45] border-[#C5D7FF]/20 text-[#C5D7FF]'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Difficulty</span>
              <select
                value={difficultyMode}
                onChange={(e) =>
                  setDifficultyMode(e.target.value as QuestionGeneratorDifficultyMode)
                }
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              >
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
                <option value="MIXED">Mixed</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Focus Mode</span>
              <select
                value={focusMode}
                onChange={(e) =>
                  setFocusMode(e.target.value as QuestionGeneratorFocusMode)
                }
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              >
                <option value="GENERAL">Balanced Concept + Practice</option>
                <option value="NCERT">NCERT Line-by-Line Focus</option>
                <option value="CONCEPTUAL_APPLICATION">Conceptual Application</option>
                <option value="NUMERICAL_STEPWISE">Stepwise Numericals</option>
                <option value="EXAM_PATTERN">Exam Pattern Simulation</option>
              </select>
            </label>
          </div>

          {/* Question Source Distinction */}
          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">Question Source Mode</span>
            <select
              value={sourceMode}
              onChange={(e) =>
                setSourceMode(e.target.value as QuestionGeneratorSourceMode)
              }
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            >
              <option value="AI_GENERATED">
                AI Practice Questions (Original AI Practice)
              </option>
              <option value="VERIFIED_PYQ">
                Verified PYQs Only (From Question Bank)
              </option>
              <option value="HYBRID">
                Hybrid Mix (Verified PYQs + AI Practice)
              </option>
            </select>
          </label>

          {/* Multiple Question Types */}
          <div className="space-y-1.5">
            <span className="text-[#C5D7FF]">Question Types (Select one or more)</span>
            <div className="grid grid-cols-2 gap-1.5">
              {QUESTION_TYPE_OPTIONS.map((qt) => {
                const selected = questionTypes.includes(qt.value);
                return (
                  <button
                    key={qt.value}
                    type="button"
                    onClick={() => toggleType(qt.value)}
                    className={`rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium border cursor-pointer ${
                      selected
                        ? 'bg-[#3B82F6]/25 border-[#3B82F6] text-white'
                        : 'bg-[#071B45] border-[#C5D7FF]/20 text-[#C5D7FF]'
                    }`}
                  >
                    {selected ? '✓ ' : ''}
                    {qt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Study Resource Grounding */}
          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">
              Ground in Uploaded Study Material (Optional)
            </span>
            <select
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            >
              <option value="">Generate from syllabus &amp; topics</option>
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-[#C5D7FF]">
            <input
              type="checkbox"
              checked={createPracticeTest}
              onChange={(e) => setCreatePracticeTest(e.target.checked)}
              className="rounded border-[#C5D7FF]/40"
            />
            Also assemble a timed CBT Practice Test for this set
          </label>

          {error && (
            <div className="rounded-xl bg-rose-950/70 border border-rose-400/40 p-3 text-rose-200">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl bg-amber-950/60 border border-amber-400/40 p-3 text-amber-200">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full rounded-xl bg-[#F98F08] hover:bg-amber-500 py-2.5 text-sm font-extrabold text-[#00205C] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Questions...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Question Set
              </>
            )}
          </button>
        </form>

        {/* Right Panel: Recent Batches + Generated Questions Workspace */}
        <section className="lg:col-span-7 space-y-4">
          {batches.length > 0 && (
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-2">
              <div className="text-xs font-bold text-[#C5D7FF]">
                Saved Generated Question Sets ({batches.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {batches.slice(0, 8).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => void loadBatch(b.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs border cursor-pointer text-left ${
                      activeBatch?.id === b.id
                        ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                        : 'bg-[#071B45] border-[#C5D7FF]/20 text-[#C5D7FF] hover:text-white'
                    }`}
                  >
                    <div className="font-semibold truncate max-w-[200px]">{b.title}</div>
                    <div className="text-[10px] opacity-80">
                      {b.questionCount} Qs · {b.sourceMode.replace(/_/g, ' ')}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {practiceMockTestId && (
            <div className="rounded-2xl bg-emerald-950/60 border border-emerald-400/40 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-emerald-100">
                <div className="font-bold text-sm">Practice CBT Test Ready!</div>
                <div>Launch this generated set in the timed CBT exam simulator.</div>
              </div>
              <button
                type="button"
                onClick={() => void handleLaunchPracticeTest()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-[#00205C] hover:bg-emerald-400 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                Start Practice Test
              </button>
            </div>
          )}

          {questions.length === 0 ? (
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-8 text-center text-sm text-[#C5D7FF]">
              Configure your exam, subject, chapters, and question types on the left, then click{' '}
              <strong className="text-white">Generate Question Set</strong>.
            </div>
          ) : (
            <div className="space-y-3">
              {questions.map((q, idx) => {
                const feedback = feedbackMap[q.id];
                const isMcqLike = q.options.length > 0;
                return (
                  <article
                    key={q.id}
                    className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#071B45] px-2 py-0.5 font-bold text-white">
                          Q{idx + 1}
                        </span>
                        <span className="rounded-md bg-blue-500/20 px-2 py-0.5 text-blue-200 font-semibold">
                          {q.questionType.replace(/_/g, ' ')}
                        </span>
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-amber-200 font-semibold">
                          {q.difficulty}
                        </span>
                        {q.isPyq ? (
                          <span className="rounded-md bg-emerald-500/25 px-2 py-0.5 text-emerald-200 font-semibold">
                            Verified PYQ {q.pyqYear ?? ''}
                          </span>
                        ) : (
                          <span className="rounded-md bg-purple-500/25 px-2 py-0.5 text-purple-200 font-semibold">
                            AI Practice Question
                          </span>
                        )}
                        {q.isFlaggedIncorrect && (
                          <span className="rounded-md bg-rose-500/25 px-2 py-0.5 text-rose-200 font-semibold">
                            Reported
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleBookmark(q.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 cursor-pointer ${
                            bookmarkedIds[q.id] || q.isBookmarked
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-[#C5D7FF]/20 text-[#C5D7FF] hover:text-white'
                          }`}
                        >
                          <Bookmark className="h-3 w-3" />
                          {bookmarkedIds[q.id] || q.isBookmarked ? 'Saved' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setReportTargetId((cur) => (cur === q.id ? null : q.id))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#C5D7FF]/20 px-2 py-1 text-[#C5D7FF] hover:text-rose-200 cursor-pointer"
                        >
                          <Flag className="h-3 w-3" />
                          Report
                        </button>
                      </div>
                    </div>

                    <div className="text-sm font-medium text-white leading-relaxed">
                      <MathText text={q.stemMarkdown} />
                    </div>

                    {isMcqLike ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt) => {
                          const currentVal = answers[q.id] ?? '';
                          const isMulti = q.questionType === 'MCQ_MULTI';
                          const selectedKeys = currentVal
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          const isSelected = isMulti
                            ? selectedKeys.includes(opt.optionKey)
                            : currentVal === opt.optionKey;

                          return (
                            <button
                              key={opt.optionKey}
                              type="button"
                              onClick={() => {
                                if (isMulti) {
                                  const next = selectedKeys.includes(opt.optionKey)
                                    ? selectedKeys.filter((k) => k !== opt.optionKey)
                                    : [...selectedKeys, opt.optionKey];
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: next.join(','),
                                  }));
                                } else {
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: opt.optionKey,
                                  }));
                                }
                              }}
                              className={`rounded-xl border px-3 py-2 text-left cursor-pointer transition ${
                                isSelected
                                  ? 'bg-[#3B82F6]/25 border-[#3B82F6] text-white'
                                  : 'bg-[#071B45] border-[#C5D7FF]/20 text-[#C5D7FF] hover:border-[#3B82F6]/60'
                              }`}
                            >
                              <span className="font-bold mr-1.5 text-white">
                                {opt.optionKey}.
                              </span>
                              <MathText text={opt.optionText} inline />
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={answers[q.id] ?? ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Type your answer..."
                        className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                      />
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={checkingId === q.id || !(answers[q.id] ?? '').trim()}
                        onClick={() => void handleCheckAnswer(q)}
                        className="rounded-xl bg-[#3B82F6] hover:bg-blue-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        {checkingId === q.id ? 'Checking...' : 'Check Answer'}
                      </button>
                    </div>

                    {reportTargetId === q.id && (
                      <div className="rounded-xl bg-[#071B45] border border-rose-400/30 p-3 flex flex-wrap gap-2 text-xs">
                        <input
                          type="text"
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          placeholder="Describe factual or formatting issue..."
                          className="flex-1 rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-1 text-white"
                        />
                        <button
                          type="button"
                          onClick={() => void handleReportSubmit(q.id)}
                          className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white cursor-pointer"
                        >
                          Submit Flag
                        </button>
                      </div>
                    )}

                    {feedback && (
                      <div
                        className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                          feedback.isCorrect
                            ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-100'
                            : 'bg-rose-950/60 border-rose-400/40 text-rose-100'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          {feedback.isCorrect ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                          ) : (
                            <XCircle className="h-4 w-4 text-rose-300" />
                          )}
                          <span>
                            {feedback.isCorrect
                              ? 'Correct!'
                              : `Incorrect — Expected Answer: ${feedback.correctAnswerKey}`}
                          </span>
                          {feedback.addedToMistakeBank && (
                            <span className="ml-auto rounded-full bg-rose-500/25 px-2 py-0.5 text-[10px]">
                              Added to Mistake Bank
                            </span>
                          )}
                        </div>
                        {feedback.evaluationNote && (
                          <div className="text-[11px] opacity-85">
                            {feedback.evaluationNote}
                          </div>
                        )}
                        {feedback.explanationMarkdown && (
                          <div className="pt-1 border-t border-white/10 text-[11px] leading-relaxed">
                            <span className="font-semibold">Solution: </span>
                            <MathText text={feedback.explanationMarkdown} />
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </ExamWorkspaceShell>
  );
}
