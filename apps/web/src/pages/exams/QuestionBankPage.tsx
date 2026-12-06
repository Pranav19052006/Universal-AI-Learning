import type {
  ConfigurableExamDTO,
  ExamDifficulty,
  ExamQuestionType,
  QuestionDTO,
  QuestionVerificationStatus,
} from '@universal-ai-learning/shared';
import { Bookmark, Loader2, Plus, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';

function VerificationBadge({ status }: { status: QuestionVerificationStatus }) {
  if (status === 'VERIFIED_PYQ') {
    return (
      <span className="rounded-md bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
        VERIFIED PYQ
      </span>
    );
  }
  if (status === 'AI_GENERATED') {
    return (
      <span className="rounded-md bg-blue-500/20 border border-[#3B82F6]/40 px-2 py-0.5 text-[10px] font-bold text-blue-200">
        AI-GENERATED PRACTICE
      </span>
    );
  }
  return (
    <span className="rounded-md bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-200">
      UNVERIFIED IMPORTED
    </span>
  );
}

export function QuestionBankPage({ pyqMode = false }: { pyqMode?: boolean }) {
  usePageMeta(
    pyqMode ? 'PYQ Explorer' : 'Universal Question Bank',
    'Search, filter, bookmark, and author clearly labelled verified PYQs, imported items, and practice questions.',
  );

  const [questions, setQuestions] = useState<QuestionDTO[]>([]);
  const [exams, setExams] = useState<ConfigurableExamDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [examId, setExamId] = useState('');
  const [difficulty, setDifficulty] = useState<ExamDifficulty | ''>('');
  const [verificationStatus, setVerificationStatus] = useState<QuestionVerificationStatus | ''>('');
  const [pyqYear, setPyqYear] = useState('');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Create form
  const [stemMarkdown, setStemMarkdown] = useState('');
  const [questionType, setQuestionType] = useState<ExamQuestionType>('MCQ_SINGLE');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctKey, setCorrectKey] = useState('A');
  const [explanation, setExplanation] = useState('');
  const [newYear, setNewYear] = useState('2024');
  const [newSourceName, setNewSourceName] = useState('Authorized Educator Contribution');
  const [creating, setCreating] = useState(false);

  async function loadQuestions() {
    setLoading(true);
    setError(null);
    try {
      const list = await examApi.listQuestions({
        examId: examId || undefined,
        difficulty: difficulty || undefined,
        isPyq: pyqMode ? true : undefined,
        pyqYear: pyqYear ? Number(pyqYear) : undefined,
        verificationStatus: verificationStatus || undefined,
        search: search.trim() || undefined,
      });
      setQuestions(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load questions.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    examApi
      .listConfigs()
      .then((r) => setExams(r.exams))
      .catch(() => setExams([]));
  }, []);

  useEffect(() => {
    void loadQuestions();
  }, [pyqMode, examId, difficulty, verificationStatus, pyqYear]);

  async function handleBookmark(q: QuestionDTO) {
    try {
      if (q.isBookmarked) {
        await examApi.deleteBookmark(q.id);
      } else {
        await examApi.bookmarkQuestion({ questionId: q.id });
      }
      await loadQuestions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bookmark update failed.');
    }
  }

  async function handleCreateQuestion(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const options =
        questionType === 'MCQ_SINGLE' || questionType === 'MCQ_MULTI'
          ? [
              { optionKey: 'A', optionText: optA, isCorrect: correctKey.includes('A') },
              { optionKey: 'B', optionText: optB, isCorrect: correctKey.includes('B') },
              { optionKey: 'C', optionText: optC, isCorrect: correctKey.includes('C') },
              { optionKey: 'D', optionText: optD, isCorrect: correctKey.includes('D') },
            ].filter((o) => o.optionText.trim())
          : [];

      await examApi.createQuestion({
        examId: examId || null,
        questionType,
        difficulty: difficulty || 'MEDIUM',
        stemMarkdown,
        options,
        correctAnswerKey: correctKey,
        explanationMarkdown: explanation || null,
        isPyq: pyqMode,
        pyqYear: pyqMode && newYear ? Number(newYear) : null,
        isAiGenerated: false,
        verificationStatus: pyqMode ? 'VERIFIED_PYQ' : 'UNVERIFIED_IMPORTED',
        source: pyqMode
          ? {
              sourceName: newSourceName,
              examinationName:
                exams.find((x) => x.id === examId)?.name ?? 'Authorized Archive',
              year: Number(newYear) || 2024,
              isLicensedOrAuthorized: true,
            }
          : null,
      });

      setStemMarkdown('');
      setExplanation('');
      setShowCreate(false);
      await loadQuestions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create question.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <ExamWorkspaceShell
      title={pyqMode ? 'Previous-Year Questions (PYQ) Explorer' : 'Universal Question Bank'}
      subtitle={
        pyqMode
          ? 'Filter verified exam questions by exam, year, subject, difficulty, and review official references.'
          : 'Unified repository distinguishing VERIFIED PYQs, UNVERIFIED IMPORTED items, and AI-GENERATED PRACTICE questions.'
      }
    >
      <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1">
            <Search className="h-4 w-4 text-[#C5D7FF] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void loadQuestions();
              }}
              placeholder="Search stems, topics, exams..."
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 pl-9 pr-3 py-2 text-xs text-white"
            />
          </div>

          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
          >
            <option value="">All Exams</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>

          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as ExamDifficulty | '')}
            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
          >
            <option value="">All Difficulties</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>

          {!pyqMode && (
            <select
              value={verificationStatus}
              onChange={(e) =>
                setVerificationStatus(e.target.value as QuestionVerificationStatus | '')
              }
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
            >
              <option value="">All Sources</option>
              <option value="VERIFIED_PYQ">Verified PYQs</option>
              <option value="UNVERIFIED_IMPORTED">Unverified Imported</option>
              <option value="AI_GENERATED">AI-Generated Practice</option>
            </select>
          )}

          {pyqMode && (
            <input
              type="number"
              value={pyqYear}
              onChange={(e) => setPyqYear(e.target.value)}
              placeholder="Year (e.g. 2024)"
              className="w-32 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
            />
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Authorized Question
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateQuestion}
          className="rounded-2xl bg-[#102C5C] border border-[#3B82F6]/40 p-5 space-y-3 text-xs"
        >
          <div className="font-bold text-sm text-white">
            Add {pyqMode ? 'Authorized PYQ Item' : 'Question Bank Item'}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value as ExamQuestionType)}
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            >
              <option value="MCQ_SINGLE">Single-Correct MCQ</option>
              <option value="MCQ_MULTI">Multiple-Correct MCQ</option>
              <option value="NUMERICAL">Numerical</option>
              <option value="TRUE_FALSE">True / False</option>
              <option value="FILL_BLANK">Fill in the Blank</option>
              <option value="DESCRIPTIVE">Descriptive</option>
              <option value="CODING">Coding</option>
            </select>
            <input
              type="text"
              value={correctKey}
              onChange={(e) => setCorrectKey(e.target.value)}
              placeholder="Correct Key (e.g. A or A,C or 42)"
              required
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            />
            {pyqMode && (
              <input
                type="text"
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                placeholder="PYQ Year"
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
            )}
          </div>
          <textarea
            rows={2}
            value={stemMarkdown}
            onChange={(e) => setStemMarkdown(e.target.value)}
            placeholder="Question stem..."
            required
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 p-3 text-white"
          />
          {(questionType === 'MCQ_SINGLE' || questionType === 'MCQ_MULTI') && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <input value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Option A" className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white" />
              <input value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="Option B" className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white" />
              <input value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="Option C" className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white" />
              <input value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="Option D" className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white" />
            </div>
          )}
          <input
            type="text"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Solution explanation..."
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
          {pyqMode && (
            <input
              type="text"
              value={newSourceName}
              onChange={(e) => setNewSourceName(e.target.value)}
              placeholder="Authorized source attribution..."
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            />
          )}
          <button
            type="submit"
            disabled={creating}
            className="rounded-xl bg-[#3B82F6] px-4 py-2 font-semibold text-white cursor-pointer"
          >
            {creating ? 'Saving...' : 'Save Question'}
          </button>
        </form>
      )}

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#C5D7FF]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading questions...
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
          No matching questions found. Adjust filters or add authorized study questions above.
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => (
            <div
              key={q.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationBadge status={q.verificationStatus} />
                  <span className="rounded-md bg-[#071B45] px-2 py-0.5 text-[11px] text-[#C5D7FF]">
                    {q.questionType} • {q.difficulty} • +{q.marks}/-{q.negativeMarks}
                  </span>
                  {q.isPyq && q.pyqYear && (
                    <span className="text-[11px] font-semibold text-emerald-300">
                      {q.source?.examinationName ?? q.examName} ({q.pyqYear})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleBookmark(q)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                    q.isBookmarked
                      ? 'border-[#3B82F6] bg-[#3B82F6]/20 text-white'
                      : 'border-[#C5D7FF]/25 text-[#C5D7FF]'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {q.isBookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>
              </div>

              <div className="text-sm font-medium text-white">
                <MathText text={q.stemMarkdown} />
              </div>

              {q.options.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {q.options.map((opt) => (
                    <div
                      key={opt.optionKey}
                      className={`rounded-lg border px-3 py-1.5 ${
                        opt.optionKey === q.correctAnswerKey || opt.isCorrect
                          ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-100'
                          : 'border-[#C5D7FF]/15 bg-[#071B45] text-[#C5D7FF]'
                      }`}
                    >
                      <strong>{opt.optionKey}.</strong>{' '}
                      <MathText text={opt.optionText} inline />
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-[#071B45] p-3 text-xs space-y-1">
                <div className="font-semibold text-emerald-300">
                  Answer Key: <MathText text={q.correctAnswerKey} inline />
                </div>
                {q.explanationMarkdown && (
                  <div className="text-[#C5D7FF]">
                    <MathText text={q.explanationMarkdown} />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </ExamWorkspaceShell>
  );
}
