import type { ConfigurableExamDTO, TestAttemptDTO } from '@universal-ai-learning/shared';
import {
  Archive,
  ArrowRight,
  BarChart3,
  Bookmark,
  ClipboardCheck,
  Database,
  Flame,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';

const EXAM_TILES = [
  {
    to: '/exams/generate',
    title: 'Generate Questions (AI)',
    desc: 'Generate exam-aligned MCQ, Assertion-Reason, Match, Numerical, Integer & Descriptive sets.',
    icon: Sparkles,
  },
  {
    to: '/exams/questions',
    title: 'Universal Question Bank',
    desc: 'Browse multi-exam, multi-format questions with verification tags and explanations.',
    icon: Database,
  },
  {
    to: '/exams/pyqs',
    title: 'PYQ Explorer',
    desc: 'Filter verified previous-year questions by exam, year, difficulty, and topic.',
    icon: Archive,
  },
  {
    to: '/exams/dpp',
    title: 'Daily Practice Papers',
    desc: 'Generate daily, chapter-wise, weak-topic, and AI-assisted practice sets.',
    icon: Flame,
  },
  {
    to: '/exams/mock-tests',
    title: 'Mock Test Engine',
    desc: 'Create or launch timed full-length, sectional, custom, or PYQ CBT papers.',
    icon: ClipboardCheck,
  },
  {
    to: '/exams/bookmarks',
    title: 'Saved Bookmarks',
    desc: 'Organise bookmarked questions into personal revision collections with notes.',
    icon: Bookmark,
  },
  {
    to: '/exams/incorrect',
    title: 'Mistake Bank',
    desc: 'Review wrong answers, add revision notes, mark mastered, or drill mistakes.',
    icon: XCircle,
  },
  {
    to: '/exams/analytics',
    title: 'Performance Analytics',
    desc: 'Track accuracy, subject & topic breakdown, score progression, and weak areas.',
    icon: BarChart3,
  },
];

export function ExamDashboardPage() {
  usePageMeta(
    'Examination Preparation Engine',
    'Configurable exams, question bank, PYQs, DPPs, CBT mock tests, automatic evaluation & analytics.',
  );

  const [configs, setConfigs] = useState<ConfigurableExamDTO[]>([]);
  const [attempts, setAttempts] = useState<TestAttemptDTO[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      examApi.listConfigs().then((r) => r.exams).catch(() => []),
      examApi.listAttempts().then((r) => r.attempts).catch(() => []),
    ])
      .then(([ex, at]) => {
        setConfigs(ex);
        setAttempts(at);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load exams.'));
  }, []);

  return (
    <ExamWorkspaceShell
      title="Examination Preparation Engine"
      subtitle="School boards, university semesters, JEE, NEET, UPSC, GATE, SSC, Banking, Coding & Professional Certifications with configurable marking rules."
    >
      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {EXAM_TILES.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.to}
              to={tile.to}
              className="group rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 hover:border-[#3B82F6] p-5 flex flex-col justify-between transition"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#071B45] border border-[#3B82F6]/30 text-[#3B82F6]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-3 text-base font-bold text-white">{tile.title}</h2>
                <p className="mt-1 text-xs text-[#C5D7FF] leading-relaxed">{tile.desc}</p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#3B82F6]">
                Open <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
          <h2 className="text-base font-bold text-white">
            Configurable Exam Marking Schemes ({configs.length})
          </h2>
          {configs.length === 0 ? (
            <p className="text-xs text-[#C5D7FF]">
              No examination profiles available yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {configs.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{c.name}</div>
                    <div className="text-[#C5D7FF]">
                      {c.category} • {c.durationMinutes}m • +{c.positiveMarks} / -{c.negativeMarks}
                    </div>
                  </div>
                  <span className="rounded-md bg-[#102C5C] px-2 py-0.5 text-[11px] text-[#C5D7FF]">
                    v{c.syllabusVersion}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
          <h2 className="text-base font-bold text-white">
            Recent Test Attempts ({attempts.length})
          </h2>
          {attempts.length === 0 ? (
            <p className="text-xs text-[#C5D7FF]">
              No test attempts recorded yet. Visit Mock Tests to launch a timed session.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {attempts.slice(0, 6).map((a) => (
                <Link
                  key={a.id}
                  to={
                    a.status === 'IN_PROGRESS'
                      ? `/exams/attempts/${a.id}`
                      : `/exams/attempts/${a.id}/result`
                  }
                  className="block rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 hover:border-[#3B82F6] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{a.title}</span>
                    <span className="text-[#3B82F6] font-semibold">{a.status}</span>
                  </div>
                  <div className="mt-1 text-[#C5D7FF]">
                    {a.totalScore !== null
                      ? `Score: ${a.totalScore}/${a.maxScore} (${a.accuracyPercent ?? 0}% accuracy)`
                      : `Ends at ${new Date(a.endsAt).toLocaleTimeString()}`}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </ExamWorkspaceShell>
  );
}
