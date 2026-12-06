import {
  ArrowRight,
  Award,
  BookOpen,
  BookOpenCheck,
  Calendar,
  CalendarDays,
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
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

interface DashboardNotesPrepCardProps {
  savedNotesCount: number;
  savedMindMapsCount: number;
  exportsCount: number;
}

export function DashboardNotesPrepCard({
  savedNotesCount,
  savedMindMapsCount,
  exportsCount,
}: DashboardNotesPrepCardProps) {
  const { lang, t } = useLanguage();

  const tiles = [
    // Row 1: Content Sources & Uploads
    { label: 'Upload PDF', to: '/study-prep?action=upload&type=pdf', icon: FileText },
    { label: 'Upload PPT/PPTX', to: '/study-prep?action=upload&type=pptx', icon: FileSpreadsheet },
    { label: 'Upload DOCX', to: '/study-prep?action=upload&type=docx', icon: FileCode2 },
    { label: 'Upload Images', to: '/study-prep?action=upload&type=image', icon: ImageIcon },
    { label: 'Paste Content/URL', to: '/study-prep?action=paste', icon: Link2 },
    // Row 2: Notes & Formula Sheets
    { label: 'Detailed Notes', to: '/ai/notes?format=DETAILED', icon: FileText },
    { label: 'Short Notes', to: '/ai/notes?format=VERY_SHORT', icon: Sparkles },
    { label: 'Revision Notes', to: '/ai/notes?format=LAST_MINUTE_REVISION', icon: ListChecks },
    { label: 'Last-Minute Notes', to: '/ai/notes?format=LAST_MINUTE_REVISION&mode=quick', icon: Clock },
    { label: 'Formula Sheets', to: '/ai/notes?format=FORMULA_SHEET', icon: BookOpenCheck },
    // Row 3: Visual Revision & PYQs
    { label: 'Mind Maps', to: '/ai/mind-maps', icon: Network },
    { label: 'Flashcards', to: '/ai/flashcards', icon: Layers },
    { label: 'Weekly Recap', to: '/study-prep?tab=recap&range=weekly', icon: Calendar },
    { label: 'Monthly Recap', to: '/study-prep?tab=recap&range=monthly', icon: CalendarDays },
    { label: 'PYQs', to: '/exams/pyqs', icon: BookOpen },
    // Row 4: Assessments & Document Exports
    { label: 'DPPs', to: '/exams/dpp', icon: Flame },
    { label: 'Expected Questions', to: '/ai/quizzes', icon: Award },
    { label: 'Generate Tests', to: '/exams/mock-tests', icon: ClipboardCheck },
    { label: 'PDF Export', to: '/study-prep?tab=export&format=pdf', icon: Download },
    { label: 'PPT Export', to: '/study-prep?tab=export&format=pptx', icon: Download },
  ];

  return (
    <section
      aria-label="Notes and Exam Preparation Section"
      className="h-full rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-sm overflow-hidden flex flex-col justify-between transition hover:shadow-md"
    >
      <div>
        <div className="bg-[#082B63] px-5 py-4 text-[#FFFFFF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#22B573] text-white">
              <BookOpenCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                {t('sectionNotesPrep')}
              </h2>
              <p className="text-[11px] text-[#C7DCFF]">
                {savedNotesCount} {lang === 'hi' ? 'नोट्स' : 'notes'} • {savedMindMapsCount}{' '}
                {lang === 'hi' ? 'माइंड मैप' : 'mind maps'} • {exportsCount}{' '}
                {lang === 'hi' ? 'एक्सपोर्ट' : 'exports'}
              </p>
            </div>
          </div>

          <Link
            to="/study-prep"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#061D43] border border-white/20 px-3.5 py-2 text-xs font-bold text-white hover:bg-[#FF9418] hover:text-[#061D43] hover:border-[#FF9418] transition"
          >
            {t('openNotesPrepDashboard')}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="p-5 space-y-4">
          {/* Compact 4 rows x 5 tiles grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
            {tiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.label}
                  to={tile.to}
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#F3F6FB] px-2 py-3 text-center hover:border-[#FF9418] hover:bg-[#FFF7ED] hover:-translate-y-0.5 transition"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-slate-200/80 text-[#082B63] group-hover:border-[#FF9418]/40 group-hover:text-[#FF9418] transition">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-[11px] font-bold leading-tight text-[#082B63]">
                    {tile.label}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#22B573]/25 bg-[#22B573]/10 px-4 py-2.5 text-xs">
            <span className="font-semibold text-[#082B63]">
              {lang === 'hi'
                ? 'किसी भी नोट्स, माइंड मैप या टेस्ट को PDF व PPTX में एक्सपोर्ट करें।'
                : 'Convert uploads, URLs, notes & tests into downloadable PDF and PPTX study packs.'}
            </span>
            <Link
              to="/study-prep"
              className="inline-flex items-center gap-1 rounded-lg bg-[#22B573] px-3 py-1 font-bold text-white hover:opacity-95 transition shrink-0"
            >
              Open Studio
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
