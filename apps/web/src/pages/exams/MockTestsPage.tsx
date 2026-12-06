import type {
  ConfigurableExamDTO,
  MockTestDTO,
  MockTestKind,
} from '@universal-ai-learning/shared';
import { Download, Loader2, Play, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { DocumentExportModal } from '../../components/DocumentExportModal';
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';

export function MockTestsPage() {
  usePageMeta(
    'Mock Test Library',
    'Launch configurable full-length, sectional, custom, PYQ, or AI-generated timed mock exams.',
  );

  const navigate = useNavigate();
  const [exams, setExams] = useState<ConfigurableExamDTO[]>([]);
  const [mockTests, setMockTests] = useState<MockTestDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [exportMock, setExportMock] = useState<MockTestDTO | null>(null);

  const [examId, setExamId] = useState('');
  const [title, setTitle] = useState('');
  const [testKind, setTestKind] = useState<MockTestKind>('FULL_LENGTH');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [questionCount, setQuestionCount] = useState(10);
  const [useAiMock, setUseAiMock] = useState(false);
  const [creating, setCreating] = useState(false);

  async function loadAll() {
    try {
      const [cfgRes, mtRes] = await Promise.all([
        examApi.listConfigs(),
        examApi.listMockTests(),
      ]);
      setExams(cfgRes.exams);
      if (cfgRes.exams.length > 0 && !examId) setExamId(cfgRes.exams[0].id);
      setMockTests(mtRes.mockTests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load mock test library.');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!examId) return;
    setCreating(true);
    setError(null);
    try {
      await examApi.createMockTest({
        examId,
        title: title.trim() || `${testKind} Mock Paper`,
        testKind,
        durationMinutes,
        questionCount,
        isPyqOnly: testKind === 'PYQ_PAPER',
        useAiMock: testKind === 'AI_MOCK' || useAiMock,
      });
      setTitle('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create mock test.');
    } finally {
      setCreating(false);
    }
  }

  async function handleStartAttempt(mockTestId: string) {
    setStartingId(mockTestId);
    setError(null);
    try {
      const res = await examApi.startAttempt({ mockTestId });
      navigate(`/exams/attempts/${res.attempt.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start timed test.');
    } finally {
      setStartingId(null);
    }
  }

  return (
    <ExamWorkspaceShell
      title="Mock Examination Engine"
      subtitle="Create or start full-length, sectional, chapter-wise, PYQ paper, or AI mock exams with server-enforced timers."
    >
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs"
      >
        <label className="md:col-span-3 space-y-1">
          <span className="text-[#C5D7FF]">Examination Config</span>
          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            required
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name} (+{ex.positiveMarks}/-{ex.negativeMarks})
              </option>
            ))}
          </select>
        </label>
        <label className="md:col-span-3 space-y-1">
          <span className="text-[#C5D7FF]">Test Title</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Physics Full Revision Paper 1"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <label className="md:col-span-2 space-y-1">
          <span className="text-[#C5D7FF]">Test Kind</span>
          <select
            value={testKind}
            onChange={(e) => setTestKind(e.target.value as MockTestKind)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
          >
            <option value="FULL_LENGTH">Full-Length</option>
            <option value="SUBJECT_WISE">Subject-Wise</option>
            <option value="CHAPTER_WISE">Chapter-Wise</option>
            <option value="SECTIONAL">Sectional</option>
            <option value="CUSTOM">Custom</option>
            <option value="PYQ_PAPER">PYQ Paper</option>
            <option value="AI_MOCK">AI-Generated Mock</option>
          </select>
        </label>
        <label className="md:col-span-1 space-y-1">
          <span className="text-[#C5D7FF]">Mins</span>
          <input
            type="number"
            min={5}
            max={360}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-2 text-white"
          />
        </label>
        <label className="md:col-span-1 space-y-1">
          <span className="text-[#C5D7FF]">Qs</span>
          <input
            type="number"
            min={1}
            max={180}
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-2 text-white"
          />
        </label>
        <button
          type="submit"
          disabled={creating || !examId}
          className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
        >
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Create Mock
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {mockTests.length === 0 ? (
          <div className="md:col-span-3 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
            No mock tests created yet. Use the builder above (with questions in your Question Bank or enable AI Mock) to launch a CBT session.
          </div>
        ) : (
          mockTests.map((mt) => (
            <div
              key={mt.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-1.5">
                <span className="rounded-md bg-[#071B45] border border-[#3B82F6]/40 px-2 py-0.5 text-[10px] font-bold uppercase text-[#C5D7FF]">
                  {mt.testKind.replace(/_/g, ' ')} {mt.isAiGenerated ? '• AI MOCK' : ''}
                </span>
                <h2 className="text-base font-bold text-white">{mt.title}</h2>
                <p className="text-xs text-[#C5D7FF]">{mt.examName}</p>
                <div className="text-xs text-[#C5D7FF]/90">
                  {mt.questionCount} Questions • {mt.durationMinutes} Minutes • {mt.totalMarks} Max Marks
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={startingId === mt.id}
                  onClick={() => void handleStartAttempt(mt.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer"
                >
                  {startingId === mt.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  Start Timed Test
                </button>
                <button
                  type="button"
                  onClick={() => setExportMock(mt)}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-xs text-white hover:border-[#3B82F6] cursor-pointer"
                  title="Export question paper to PDF/PPTX/DOCX"
                >
                  <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
                  Paper
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {exportMock && (
        <DocumentExportModal
          isOpen={Boolean(exportMock)}
          onClose={() => setExportMock(null)}
          defaultExportType="MOCK_EXAM_PAPER"
          sourceId={exportMock.id}
          defaultTitle={exportMock.title}
          defaultSubjectName={exportMock.examName}
          defaultChapterTitle={exportMock.testKind.replace(/_/g, ' ')}
        />
      )}
    </ExamWorkspaceShell>
  );
}
