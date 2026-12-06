import type {
  ConfigurableExamDTO,
  DailyPracticeSetDTO,
  DppKind,
  ExamDifficulty,
} from '@universal-ai-learning/shared';
import { Loader2, Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';

export function DppDashboardPage() {
  usePageMeta(
    'Daily Practice Papers (DPP)',
    'Generate daily, chapter-wise, mixed, or weak-topic practice sets and grade instantly.',
  );

  const [dpps, setDpps] = useState<DailyPracticeSetDTO[]>([]);
  const [activeDpp, setActiveDpp] = useState<DailyPracticeSetDTO | null>(null);
  const [exams, setExams] = useState<ConfigurableExamDTO[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const [examId, setExamId] = useState('');
  const [dppKind, setDppKind] = useState<DppKind>('DAILY');
  const [difficulty, setDifficulty] = useState<ExamDifficulty>('MEDIUM');
  const [questionCount, setQuestionCount] = useState(5);
  const [dailyTarget, setDailyTarget] = useState(15);
  const [topicPrompt, setTopicPrompt] = useState('');
  const [useAi, setUseAi] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDpps() {
    try {
      const r = await examApi.listDpps();
      setDpps(r.dpps);
      if (r.dpps.length > 0 && !activeDpp) selectDpp(r.dpps[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load DPPs.');
    }
  }

  function selectDpp(d: DailyPracticeSetDTO) {
    setActiveDpp(d);
    const map: Record<string, string> = {};
    for (const item of d.items ?? []) {
      map[item.question.id] = item.userAnswer ?? '';
    }
    setAnswers(map);
  }

  useEffect(() => {
    void loadDpps();
    examApi
      .listConfigs()
      .then((r) => setExams(r.exams))
      .catch(() => setExams([]));
  }, []);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res = await examApi.generateDpp({
        examId: examId || null,
        dppKind,
        difficulty,
        questionCount,
        dailyTargetCount: dailyTarget,
        topicPrompt: topicPrompt.trim() || undefined,
        useAiGeneration: useAi,
      });
      selectDpp(res.dpp);
      await loadDpps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate DPP.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmitDpp(e: FormEvent) {
    e.preventDefault();
    if (!activeDpp) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = (activeDpp.items ?? []).map((item) => ({
        questionId: item.question.id,
        answer: answers[item.question.id] ?? '',
      }));
      const res = await examApi.submitDpp(activeDpp.id, payload);
      selectDpp(res.dpp);
      await loadDpps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit DPP.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ExamWorkspaceShell
      title="Daily Practice Papers (DPP) Dashboard"
      subtitle="Build daily consistency with targeted chapter drills, weak-topic sets, and configurable daily goals."
    >
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs"
      >
        <label className="md:col-span-2 space-y-1">
          <span className="text-[#C5D7FF]">Exam Track</span>
          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
          >
            <option value="">Any Exam</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
        </label>
        <label className="md:col-span-2 space-y-1">
          <span className="text-[#C5D7FF]">DPP Type</span>
          <select
            value={dppKind}
            onChange={(e) => setDppKind(e.target.value as DppKind)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
          >
            <option value="DAILY">Daily DPP</option>
            <option value="CHAPTER_WISE">Chapter-Wise DPP</option>
            <option value="MIXED_TOPIC">Mixed-Topic DPP</option>
            <option value="WEAK_TOPIC">Weak-Topic DPP</option>
            <option value="REVISION">Revision DPP</option>
          </select>
        </label>
        <label className="md:col-span-3 space-y-1">
          <span className="text-[#C5D7FF]">Topic / Target Focus</span>
          <input
            type="text"
            value={topicPrompt}
            onChange={(e) => setTopicPrompt(e.target.value)}
            placeholder="e.g., Rotational Motion"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <label className="md:col-span-1 space-y-1">
          <span className="text-[#C5D7FF]">Qs</span>
          <input
            type="number"
            min={1}
            max={30}
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-2 text-white"
          />
        </label>
        <label className="md:col-span-1 space-y-1">
          <span className="text-[#C5D7FF]">Target/d</span>
          <input
            type="number"
            min={1}
            max={100}
            value={dailyTarget}
            onChange={(e) => setDailyTarget(Number(e.target.value))}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-2 text-white"
          />
        </label>
        <label className="md:col-span-1 flex items-center gap-1.5 text-[#C5D7FF] pb-2 cursor-pointer">
          <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
          Use AI
        </label>
        <button
          type="submit"
          disabled={generating}
          className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate DPP
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-4 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-2">
          <h2 className="text-sm font-bold text-white">Your DPP Sets ({dpps.length})</h2>
          {dpps.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => selectDpp(d)}
              className={`w-full text-left rounded-xl border p-3 text-xs cursor-pointer ${
                activeDpp?.id === d.id
                  ? 'border-[#3B82F6] bg-[#071B45]'
                  : 'border-[#C5D7FF]/15 bg-[#071B45]/60'
              }`}
            >
              <div className="font-semibold text-white">{d.title}</div>
              <div className="mt-0.5 text-[#C5D7FF]">
                {d.dppKind} • {d.status}
                {d.accuracyPercent !== null ? ` • ${d.accuracyPercent}% accuracy` : ''}
              </div>
            </button>
          ))}
        </aside>

        <section className="lg:col-span-8 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
          {!activeDpp ? (
            <p className="text-sm text-[#C5D7FF]">Generate or pick a DPP set to practice.</p>
          ) : (
            <form onSubmit={handleSubmitDpp} className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#C5D7FF]/15 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-white">{activeDpp.title}</h2>
                  <p className="text-xs text-[#C5D7FF]">
                    Daily target: {activeDpp.dailyTargetCount} Qs • Time limit: {activeDpp.timeLimitMinutes} min
                  </p>
                </div>
                {activeDpp.score !== null && (
                  <div className="rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-1.5 text-xs font-bold text-white">
                    Score: {activeDpp.score}/{activeDpp.maxScore} ({activeDpp.accuracyPercent}%)
                  </div>
                )}
              </div>

              {(activeDpp.items ?? []).map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-4 space-y-2"
                >
                  <div className="text-xs font-semibold text-[#3B82F6]">
                    Q{idx + 1} • {item.question.questionType} •{' '}
                    {item.question.isAiGenerated ? 'AI Practice' : item.question.verificationStatus}
                  </div>
                  <div className="text-sm text-white">
                    <MathText text={item.question.stemMarkdown} />
                  </div>
                  {item.question.options.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {item.question.options.map((opt) => (
                        <label
                          key={opt.optionKey}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer select-none ${
                            answers[item.question.id] === opt.optionKey
                              ? 'border-[#3B82F6] bg-[#102C5C] text-white'
                              : 'border-[#C5D7FF]/20 text-[#C5D7FF]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={item.id}
                            value={opt.optionKey}
                            checked={answers[item.question.id] === opt.optionKey}
                            disabled={activeDpp.status === 'COMPLETED'}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                [item.question.id]: e.target.value,
                              }))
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
                    <input
                      type="text"
                      value={answers[item.question.id] ?? ''}
                      disabled={activeDpp.status === 'COMPLETED'}
                      onChange={(e) =>
                        setAnswers((p) => ({ ...p, [item.question.id]: e.target.value }))
                      }
                      placeholder="Enter answer..."
                      className="w-full rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-3 py-2 text-xs text-white"
                    />
                  )}

                  {activeDpp.status === 'COMPLETED' && (
                    <div className="rounded-lg bg-[#102C5C] p-3 text-xs space-y-1">
                      <div
                        className={`font-semibold ${
                          item.isCorrect ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {item.isCorrect ? 'Correct' : 'Incorrect'} ({item.marksAwarded} marks) •
                        Key: {item.question.correctAnswerKey}
                      </div>
                      {item.question.explanationMarkdown && (
                        <div className="text-[#C5D7FF]">
                          <MathText text={item.question.explanationMarkdown} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {activeDpp.status === 'IN_PROGRESS' && (
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit DPP & View Solutions'}
                </button>
              )}
            </form>
          )}
        </section>
      </div>
    </ExamWorkspaceShell>
  );
}
