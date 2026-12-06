import type {
  ComprehensiveAnalyticsDTO,
  DocumentExportHistoryDTO,
} from '@universal-ai-learning/shared';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  ClipboardCheck,
  Clock,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Flame,
  Image as ImageIcon,
  Layers,
  Link2,
  ListChecks,
  Network,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ImportLearningMaterialPanel } from '../components/ImportLearningMaterialPanel';
import { useLanguage } from '../context/LanguageContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { exportApi } from '../lib/exportApi';
import { loadStudyTracker } from '../lib/localStudyTracker';
import { plannerApi } from '../lib/plannerApi';

export function StudyPrepDashboardPage() {
  usePageMeta(
    'Notes & Exam Preparation Dashboard — VIDYA × VIGYAN',
    'Unified hub for PDF/PPTX/DOCX/Image uploads, URLs, AI Detailed/Short/Revision/Formula notes, Mind Maps, Flashcards, Recaps, PYQs, DPPs, Mock Tests & Exports.',
  );

  const [searchParams] = useSearchParams();
  const { lang } = useLanguage();
  const [activeGroup, setActiveGroup] = useState<'ALL' | 'UPLOAD' | 'NOTES' | 'EXAMS'>('ALL');
  const [analytics, setAnalytics] = useState<ComprehensiveAnalyticsDTO | null>(null);
  const [exportHistory, setExportHistory] = useState<DocumentExportHistoryDTO[]>([]);
  const [tracker, setTracker] = useState(() => loadStudyTracker());

  const initialTab = searchParams.get('tab');
  const recapRange = searchParams.get('range') === 'monthly' ? 'monthly' : 'weekly';

  const loadData = useCallback(async () => {
    setTracker(loadStudyTracker());
    await Promise.all([
      plannerApi
        .getAnalytics()
        .then((res) => setAnalytics(res.analytics))
        .catch(() => setAnalytics(null)),
      exportApi
        .listHistory()
        .then((res) => setExportHistory(res.history ?? []))
        .catch(() => setExportHistory([])),
    ]);
  }, []);

  useEffect(() => {
    if (initialTab === 'export' || initialTab === 'recap') {
      setActiveGroup('EXAMS');
    } else if (searchParams.get('action')) {
      setActiveGroup('UPLOAD');
    }
    void loadData();
  }, [initialTab, searchParams, loadData]);

  const uploadCards = [
    {
      title: 'Upload PDF',
      desc: 'Extract text, chapters, formulas & citations from PDFs.',
      to: '/resources?upload=pdf',
      icon: FileText,
    },
    {
      title: 'Upload PPT / PPTX',
      desc: 'Import lecture slide decks directly into notes & flashcards.',
      to: '/resources?upload=pptx',
      icon: FileSpreadsheet,
    },
    {
      title: 'Upload DOCX',
      desc: 'Convert Word documents into mind maps, summaries & quizzes.',
      to: '/resources?upload=docx',
      icon: FileCode2,
    },
    {
      title: 'Upload Images (OCR)',
      desc: 'Scan handwritten notes or question photos using OCR.',
      to: '/resources?upload=image',
      icon: ImageIcon,
    },
    {
      title: 'Paste Content / URL',
      desc: 'Import YouTube videos, web articles, transcripts & batch links.',
      to: '#quick-import',
      icon: Link2,
    },
  ];

  const aiNotesCards = [
    { title: 'AI Detailed Notes', to: '/ai/notes?format=DETAILED', icon: FileText },
    { title: 'Short Notes', to: '/ai/notes?format=VERY_SHORT', icon: Sparkles },
    {
      title: 'Revision Notes',
      to: '/ai/notes?format=LAST_MINUTE_REVISION',
      icon: ListChecks,
    },
    {
      title: 'Last-Minute Notes',
      to: '/ai/notes?format=LAST_MINUTE_REVISION',
      icon: Clock,
    },
    {
      title: 'Formula Sheets',
      to: '/ai/notes?format=FORMULA_SHEET',
      icon: BookOpenCheck,
    },
    { title: 'Mind Maps', to: '/ai/mind-maps', icon: Network },
    { title: 'Flashcards', to: '/ai/flashcards', icon: Layers },
  ];

  const examExportCards = [
    { title: 'Verified PYQs', to: '/exams/pyqs', icon: BookOpen },
    { title: 'Daily Practice (DPPs)', to: '/exams/dpp', icon: Flame },
    { title: 'Expected Questions (AI)', to: '/ai/quizzes', icon: Sparkles },
    { title: 'Generate Mock Tests', to: '/exams/mock-tests', icon: ClipboardCheck },
    { title: 'PDF Export (Notes / Tests)', to: '/ai/notes', icon: Download },
    { title: 'PPT Export (Decks / Recaps)', to: '/ai/notes', icon: Download },
  ];

  return (
    <AppShell
      surface="light"
      title={
        lang === 'hi'
          ? 'नोट्स एवं परीक्षा तैयारी डैशबोर्ड'
          : 'Notes & Exam Preparation Dashboard'
      }
      subtitle={
        lang === 'hi'
          ? 'PDF/PPT/DOCX/छवि अपलोड, AI नोट्स, माइंड मैप्स, फ्लैशकार्ड, PYQ, DPP, मॉक टेस्ट और PDF/PPT एक्सपोर्ट।'
          : 'Organised hub for uploads, AI notes, mind maps, flashcards, real weekly/monthly recaps, PYQs, DPPs, tests & document exports.'
      }
      headerSlot={
        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              { id: 'ALL', label: 'All Groups' },
              { id: 'UPLOAD', label: '1. Uploads & URLs' },
              { id: 'NOTES', label: '2. Notes & Mind Maps' },
              { id: 'EXAMS', label: '3. PYQs, Recaps & Exports' },
            ] as const
          ).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGroup(g.id)}
              className={`rounded-xl px-3 py-1.5 font-bold transition cursor-pointer ${
                activeGroup === g.id
                  ? 'bg-[#00205C] text-white'
                  : 'bg-[#F4F7FC] text-[#00205C] hover:bg-slate-200'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      }
    >
      {/* Group 1: Upload Materials & Paste Content / URL */}
      {(activeGroup === 'ALL' || activeGroup === 'UPLOAD') && (
        <section className="rounded-3xl border border-slate-200 bg-[#FDFDFD] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-[#00205C]">
              1. Upload Materials &amp; Content Import
            </h2>
            <Link to="/resources" className="text-xs font-bold text-[#1A6290] hover:underline">
              Open Full Library →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {uploadCards.map((c) => {
              const Icon = c.icon;
              return c.to.startsWith('#') ? (
                <a
                  key={c.title}
                  href={c.to}
                  className="rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 hover:border-[#F98F08] transition flex flex-col justify-between gap-2"
                >
                  <div>
                    <Icon className="h-5 w-5 text-[#1A6290]" />
                    <div className="mt-2 font-extrabold text-sm text-[#00205C]">
                      {c.title}
                    </div>
                    <p className="mt-1 text-xs text-[#1A6290]">{c.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#F98F08]">
                    Import Now <ArrowRight className="h-3 w-3" />
                  </span>
                </a>
              ) : (
                <Link
                  key={c.title}
                  to={c.to}
                  className="rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 hover:border-[#F98F08] transition flex flex-col justify-between gap-2"
                >
                  <div>
                    <Icon className="h-5 w-5 text-[#1A6290]" />
                    <div className="mt-2 font-extrabold text-sm text-[#00205C]">
                      {c.title}
                    </div>
                    <p className="mt-1 text-xs text-[#1A6290]">{c.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1A6290]">
                    Open Uploader <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              );
            })}
          </div>
          <div id="quick-import">
            <ImportLearningMaterialPanel compact onImported={() => void loadData()} />
          </div>
        </section>
      )}

      {/* Group 2: AI Notes, Formulas, Mind Maps & Flashcards */}
      {(activeGroup === 'ALL' || activeGroup === 'NOTES') && (
        <section className="rounded-3xl border border-slate-200 bg-[#FDFDFD] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-[#00205C]">
              2. AI Notes, Mind Maps &amp; Flashcards
            </h2>
            <Link to="/ai/notes" className="text-xs font-bold text-[#1A6290] hover:underline">
              Open Notes Studio →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {aiNotesCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.title}
                  to={card.to}
                  className="rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 hover:border-[#F98F08] hover:bg-[#FFF6E8] transition flex flex-col justify-between gap-3"
                >
                  <Icon className="h-5 w-5 text-[#1A6290]" />
                  <div className="text-xs font-extrabold text-[#00205C]">{card.title}</div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Group 3: Weekly/Monthly Recaps, PYQs, DPPs, Tests & Exports */}
      {(activeGroup === 'ALL' || activeGroup === 'EXAMS') && (
        <section className="space-y-6">
          {/* Weekly & Monthly Real Activity Recap Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div
              className={`rounded-3xl border p-5 space-y-2 ${
                recapRange === 'weekly'
                  ? 'border-[#F98F08] bg-[#FFF8EE]'
                  : 'border-slate-200 bg-[#FDFDFD]'
              }`}
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-[#F98F08]">
                <BarChart3 className="h-4 w-4" />
                Weekly Recap (Real Student Activity)
              </div>
              <div className="text-2xl font-extrabold text-[#00205C]">
                {((analytics?.study.weeklyMinutes ?? 0) / 60).toFixed(1)} hours studied
              </div>
              <p className="text-xs text-[#461D02]">
                {analytics?.study.completedTasks ?? 0} tasks completed •{' '}
                {tracker.weeklyTestResults.length} weekly assessments recorded •{' '}
                {tracker.currentStreak}d active streak
              </p>
              <Link
                to="/weekly-test"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1A6290] hover:underline"
              >
                Open 7-Day Weekly Test →
              </Link>
            </div>

            <div
              className={`rounded-3xl border p-5 space-y-2 ${
                recapRange === 'monthly'
                  ? 'border-[#287747] bg-[#F2FBF5]'
                  : 'border-slate-200 bg-[#FDFDFD]'
              }`}
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-[#287747]">
                <BarChart3 className="h-4 w-4" />
                Monthly Recap (Real Progress &amp; Syllabus)
              </div>
              <div className="text-2xl font-extrabold text-[#00205C]">
                {tracker.syllabusCompletion.filter((s) => s.completed).length} chapters completed
              </div>
              <p className="text-xs text-[#1A6290]">
                {tracker.syllabusCompletion.filter((s) => !s.completed).length} chapters remaining •{' '}
                {analytics?.practice.accuracyPercent ?? 0}% practice accuracy •{' '}
                {analytics?.revision.overdueRevisions ?? 0} revisions overdue
              </p>
              <Link
                to="/progress"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#287747] hover:underline"
              >
                Open Full Monthly Analytics →
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-[#FDFDFD] p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-[#00205C]">
              3. PYQs, DPPs, Expected Questions, Tests &amp; Exports
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {examExportCards.map((c) => {
                const Icon = c.icon;
                return (
                  <Link
                    key={c.title}
                    to={c.to}
                    className="rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 hover:border-[#1A6290] transition flex flex-col justify-between gap-2"
                  >
                    <Icon className="h-5 w-5 text-[#1A6290]" />
                    <div className="text-xs font-extrabold text-[#00205C]">{c.title}</div>
                  </Link>
                );
              })}
            </div>

            {exportHistory.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 space-y-2">
                <div className="text-xs font-bold text-[#00205C]">
                  Recent PDF / PPTX / DOCX Exports ({exportHistory.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {exportHistory.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#00205C] truncate">
                        {item.title} ({item.format})
                      </span>
                      <button
                        type="button"
                        onClick={() => void exportApi.redownload(item)}
                        className="shrink-0 font-bold text-[#1A6290] hover:underline cursor-pointer"
                      >
                        Download
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </AppShell>
  );
}
