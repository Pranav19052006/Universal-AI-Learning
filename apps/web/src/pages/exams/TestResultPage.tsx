import type { DocumentExportType, TestAttemptDTO } from '@universal-ai-learning/shared';
import { AlertTriangle, Bookmark, Download, FileCheck2, Loader2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DocumentExportModal } from '../../components/DocumentExportModal';
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';
import { studyTrackerApi } from '../../lib/studyTrackerApi';

export function TestResultPage() {
  usePageMeta(
    'Test Result & Solutions',
    'Detailed score report, percentage, chapter breakdown, weak-topic recommendations & explanations.',
  );
  const { id } = useParams<{ id: string }>();

  const [attempt, setAttempt] = useState<TestAttemptDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookmarkedSet, setBookmarkedSet] = useState<Set<string>>(new Set());
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportType, setExportType] = useState<DocumentExportType>('ANSWER_KEY_SOLUTIONS');

  useEffect(() => {
    if (!id) return;
    examApi
      .getAttempt(id)
      .then((res) => setAttempt(res.attempt))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Unable to load result.'),
      );
  }, [id]);

  // Sync evaluated exam report once into Study Tracker & Mistake Notebook
  useEffect(() => {
    if (!attempt || !attempt.resultReport) return;
    const syncKey = `ual_synced_attempt_${attempt.id}`;
    if (sessionStorage.getItem(syncKey)) return;
    sessionStorage.setItem(syncKey, '1');

    const report = attempt.resultReport;
    const topicsTested =
      report.chapterBreakdown?.map((c) => c.chapterTitle) ??
      report.topicBreakdown.map((t) => t.topicName);
    const weakTopics =
      report.weakTopics ??
      report.topicBreakdown
        .filter((t) => t.accuracyPercent < 70)
        .map((t) => t.topicName);

    const today = new Date().toISOString().slice(0, 10);
    void studyTrackerApi
      .recordActivity({
        minutes: Math.max(10, attempt.configSnapshot.durationMinutes || 15),
        topic: topicsTested[0] || attempt.title,
      })
      .catch(() => {});

    void studyTrackerApi
      .recordWeeklyTestResult({
        title: attempt.title,
        weekStartDate: today,
        topicsTested: topicsTested.length > 0 ? topicsTested : [attempt.examName],
        weakTopics,
        totalQuestions:
          report.correctCount + report.incorrectCount + report.unansweredCount,
        correctCount: report.correctCount,
        accuracyPercent: report.percentageScore ?? report.accuracyPercent,
      })
      .catch(() => {});
  }, [attempt]);

  async function bookmarkQuestion(questionId: string) {
    try {
      await examApi.bookmarkQuestion({ questionId });
      setBookmarkedSet((prev) => new Set(prev).add(questionId));
    } catch {
      // ignore error
    }
  }

  if (!attempt) {
    return (
      <ExamWorkspaceShell
        title="Test Result & Solutions"
        subtitle="Loading evaluated report..."
      >
        {error ? (
          <div className="rounded-xl bg-red-500/20 p-4 text-xs text-red-200">{error}</div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-[#C5D7FF]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading test results...
          </div>
        )}
      </ExamWorkspaceShell>
    );
  }

  const report = attempt.resultReport;
  const responseMap = new Map(attempt.responses.map((r) => [r.questionId, r]));
  const percentageScore =
    report?.percentageScore ??
    (report && report.maxScore > 0
      ? Number(Math.max(0, (report.totalScore / report.maxScore) * 100).toFixed(2))
      : 0);
  const chapterBreakdown =
    report?.chapterBreakdown ??
    report?.topicBreakdown.map((t) => ({
      chapterTitle: t.topicName,
      correct: t.correct,
      total: t.total,
      accuracyPercent: t.accuracyPercent,
    })) ??
    [];
  const weakTopics =
    report?.weakTopics ??
    chapterBreakdown
      .filter((c) => c.accuracyPercent < 70)
      .map((c) => c.chapterTitle);
  const recommendations =
    report?.recommendedActions ??
    (weakTopics.length > 0
      ? [
          `Revise ${weakTopics.slice(0, 3).join(', ')} in AI Revision Centre`,
          'Generate targeted Short Notes & Practice Quiz for weak chapters',
        ]
      : ['Great performance! Try a higher-difficulty Mock Exam next.']);

  return (
    <ExamWorkspaceShell
      title={`Result: ${attempt.title}`}
      subtitle={`${attempt.examName} • Status: ${attempt.status}`}
    >
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setExportType('MOCK_EXAM_PAPER');
            setExportModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5D7FF]/25 bg-[#102C5C] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#3B82F6] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
          Export Exam Paper
        </button>
        <button
          type="button"
          onClick={() => {
            setExportType('ANSWER_KEY_SOLUTIONS');
            setExportModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          Export Answer Key &amp; Solutions
        </button>
      </div>

      {report?.hasAiEstimatedSubjective && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          One or more descriptive/coding questions received an AI/rubric-estimated score rather than an official human grade.
        </div>
      )}

      {report && (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="text-xs text-[#C5D7FF]">Total Score</div>
            <div className="mt-1 text-xl font-bold text-white">
              {report.totalScore} / {report.maxScore}
            </div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#3B82F6]/40 p-4">
            <div className="text-xs text-[#93C5FD]">Percentage</div>
            <div className="mt-1 text-xl font-bold text-white">{percentageScore}%</div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="text-xs text-[#C5D7FF]">Accuracy</div>
            <div className="mt-1 text-xl font-bold text-white">
              {report.accuracyPercent}%
            </div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-emerald-400/30 p-4">
            <div className="text-xs text-emerald-200">Correct</div>
            <div className="mt-1 text-xl font-bold text-emerald-300">
              {report.correctCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-red-400/30 p-4">
            <div className="text-xs text-red-200">Incorrect</div>
            <div className="mt-1 text-xl font-bold text-red-300">
              {report.incorrectCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="text-xs text-[#C5D7FF]">Unanswered</div>
            <div className="mt-1 text-xl font-bold text-white">
              {report.unansweredCount}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {report && report.subjectBreakdown.length > 0 && (
          <div className="lg:col-span-6 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
            <h2 className="text-sm font-bold text-white mb-3">
              Subject Accuracy Breakdown
            </h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.subjectBreakdown}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(197,215,255,0.15)"
                  />
                  <XAxis dataKey="subjectName" stroke="#C5D7FF" fontSize={12} />
                  <YAxis stroke="#C5D7FF" fontSize={12} domain={[0, 100]} />
                  <Tooltip />
                  <Bar
                    dataKey="accuracyPercent"
                    fill="#3B82F6"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="lg:col-span-6 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              Chapter-Wise Performance &amp; Weak Topics
            </h2>
            <Sparkles className="h-4 w-4 text-orange-400" />
          </div>

          {chapterBreakdown.length > 0 ? (
            <div className="space-y-2">
              {chapterBreakdown.map((ch) => (
                <div
                  key={ch.chapterTitle}
                  className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 px-3 py-2 text-xs flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-white">{ch.chapterTitle}</span>
                  <span
                    className={`font-bold ${
                      ch.accuracyPercent >= 70 ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {ch.correct}/{ch.total} ({ch.accuracyPercent}%)
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#C5D7FF]">No chapter metadata on questions.</p>
          )}

          <div className="rounded-xl border border-amber-400/30 bg-[#071B45] p-3.5 space-y-2 text-xs">
            <div className="font-bold text-amber-300">
              {weakTopics.length > 0
                ? `Weak Topics Detected: ${weakTopics.join(', ')}`
                : 'Recommended Next Steps'}
            </div>
            <ul className="list-disc list-inside text-[#C5D7FF] space-y-1">
              {recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
            <div className="pt-1 flex flex-wrap gap-2">
              <Link
                to="/ai/revision"
                className="rounded-lg bg-[#3B82F6] px-3 py-1.5 font-semibold text-white hover:bg-blue-600"
              >
                Open Revision Centre →
              </Link>
              <Link
                to="/ai/quizzes"
                className="rounded-lg border border-[#C5D7FF]/25 bg-[#102C5C] px-3 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
              >
                Practice Weak Topics →
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-bold text-white">Detailed Question Solutions</h2>
        {(attempt.questions ?? []).map((q, idx) => {
          const resp = responseMap.get(q.id);
          return (
            <div
              key={q.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#3B82F6]">
                  Q{idx + 1} • {q.questionType} •{' '}
                  {resp?.isCorrect === true
                    ? `Correct (+${resp.marksAwarded})`
                    : resp?.isCorrect === false
                      ? `Incorrect (${resp.marksAwarded})`
                      : 'Unanswered (0)'}
                </span>
                <button
                  type="button"
                  onClick={() => void bookmarkQuestion(q.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C5D7FF]/25 px-2.5 py-1 text-[#C5D7FF] hover:text-white cursor-pointer"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {bookmarkedSet.has(q.id) ? 'Bookmarked' : 'Bookmark'}
                </button>
              </div>
              <div className="text-sm text-white">
                <MathText text={q.stemMarkdown} />
              </div>
              <div className="rounded-xl bg-[#071B45] p-3 text-xs space-y-1">
                <div className="text-[#C5D7FF]">
                  Your Answer:{' '}
                  <strong className="text-white">{resp?.selectedAnswer || '—'}</strong> •
                  Correct Key:{' '}
                  <strong className="text-emerald-300">{q.correctAnswerKey}</strong>
                </div>
                {resp?.evaluationNote && (
                  <div className="text-amber-200">
                    <MathText text={resp.evaluationNote} />
                  </div>
                )}
                {q.explanationMarkdown && (
                  <div className="text-[#C5D7FF]">
                    <MathText text={q.explanationMarkdown} />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <DocumentExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultExportType={exportType}
        sourceId={attempt.mockTestId ?? attempt.examId}
        defaultTitle={attempt.title}
        defaultSubjectName={attempt.examName}
      />
    </ExamWorkspaceShell>
  );
}
