import type {
  ApiErrorResponse,
  ApiResponse,
  ExamDomainGroup,
  PublicExamCatalogItem,
} from '@universal-ai-learning/shared';
import { Clock, Database, Loader2, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE_URL } from '../../lib/apiClient';

const EXAM_CATEGORIES: Array<{
  key: ExamDomainGroup | 'ALL';
  label: string;
  examples: string;
}> = [
  { key: 'ALL', label: 'All Categories', examples: 'Complete configurable catalogue' },
  { key: 'MEDICAL', label: 'Medical', examples: 'NEET UG, INI-CET, FMGE' },
  { key: 'ENGINEERING', label: 'Engineering', examples: 'JEE Main, JEE Adv, GATE, ESE' },
  { key: 'GOVERNMENT', label: 'Government Recruitment', examples: 'UPSC CSE, SSC CGL, Banking, Railway' },
  { key: 'DEFENCE', label: 'Defence', examples: 'NDA, CDS, AFCAT' },
  { key: 'MANAGEMENT', label: 'Management', examples: 'CAT, XAT, CMAT' },
  { key: 'LAW', label: 'Law', examples: 'CLAT, AILET' },
  { key: 'UNIVERSITY', label: 'University Examinations', examples: 'CUET, UG & PG Semesters' },
  { key: 'SCHOOL', label: 'School Examinations', examples: 'CBSE, ICSE, State Boards, Olympiads' },
];

export function ExaminationCentreSection() {
  const [selectedDomain, setSelectedDomain] = useState<ExamDomainGroup | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [exams, setExams] = useState<PublicExamCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('search', searchQuery.trim());
        if (selectedDomain !== 'ALL') params.set('domainGroup', selectedDomain);

        const response = await fetch(
          `${API_BASE_URL}/catalog/exams?${params.toString()}`,
          { signal: controller.signal },
        );
        const body = (await response.json()) as
          | ApiResponse<PublicExamCatalogItem[]>
          | ApiErrorResponse;

        if (!response.ok || !body.success) {
          const err = body as ApiErrorResponse;
          setExams([]);
          setErrorMessage(
            err.error?.message ?? 'Live examination catalogue is currently unavailable.',
          );
          return;
        }
        setExams(body.data);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setExams([]);
          setErrorMessage(
            'Unable to load the examination catalogue right now. Please try again shortly.',
          );
        }
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchQuery, selectedDomain]);

  return (
    <section id="examinations" className="bg-[#F4F8FF] text-[#071B45] py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3B82F6]">
              Configurable Examination Centre
            </p>
            <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
              Discover &amp; Filter Examinations
            </h2>
            <p className="mt-3 text-base text-[#102C5C]">
              Syllabuses, durations, and marking schemes stay automatically updated so
              new boards and competitive exams are always ready.
            </p>
          </div>

          <div className="w-full lg:w-80">
            <label htmlFor="exam-search" className="sr-only">
              Search examinations
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-[#102C5C] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="exam-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search exam name, code, or board..."
                className="w-full rounded-xl border border-[#C5D7FF] bg-white pl-10 pr-4 py-2.5 text-sm text-[#071B45] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
            </div>
          </div>
        </div>

        {/* 8 Required Exam Categories + All Filter */}
        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Exam categories">
          {EXAM_CATEGORIES.map((cat) => {
            const active = selectedDomain === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDomain(cat.key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#071B45] text-white shadow-md'
                    : 'bg-white text-[#102C5C] border border-[#C5D7FF] hover:border-[#3B82F6]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Category Overview Strip */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {EXAM_CATEGORIES.slice(1).map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedDomain(cat.key)}
              className="text-left rounded-xl bg-white border border-[#C5D7FF] p-3.5 hover:border-[#3B82F6] transition cursor-pointer"
            >
              <div className="text-xs font-bold text-[#071B45]">{cat.label}</div>
              <div className="mt-1 text-[11px] text-[#102C5C]/80">{cat.examples}</div>
            </button>
          ))}
        </div>

        {/* Live Configurable Results from GET /api/v1/catalog/exams */}
        <div className="mt-8">
          {loading ? (
            <div className="rounded-2xl border border-[#C5D7FF] bg-white p-8 flex items-center justify-center gap-3 text-sm text-[#102C5C]">
              <Loader2 className="h-5 w-5 animate-spin text-[#3B82F6]" />
              <span>Loading configurable examination catalogue...</span>
            </div>
          ) : errorMessage ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-amber-950">
              <div className="flex items-start gap-3">
                <Database className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Live Catalogue Status</p>
                  <p className="mt-1 text-xs text-amber-900">{errorMessage}</p>
                </div>
              </div>
              <Link
                to="/exams"
                className="rounded-xl bg-[#071B45] px-4 py-2 text-xs font-semibold text-white shrink-0 self-start sm:self-center"
              >
                Open Exam Practice
              </Link>
            </div>
          ) : exams.length === 0 ? (
            <div className="rounded-2xl border border-[#C5D7FF] bg-white p-8 text-center text-sm text-[#102C5C]">
              No active examinations matched your current search or category filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {exams.map((exam) => (
                <article
                  key={exam.id}
                  className="rounded-2xl border border-[#C5D7FF] bg-white p-5 shadow-sm hover:border-[#3B82F6] transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#EBF2FF] px-2.5 py-0.5 text-[11px] font-bold text-[#071B45]">
                        {exam.domainGroup}
                      </span>
                      <span className="text-[11px] font-mono text-[#102C5C]">
                        {exam.code}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#071B45]">
                      {exam.name}
                    </h3>
                    {exam.conductingBody && (
                      <p className="mt-1 text-xs text-[#102C5C]/80">
                        Body: {exam.conductingBody}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#C5D7FF]/60 flex items-center justify-between text-xs text-[#102C5C]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-[#3B82F6]" />
                      {exam.durationMinutes} mins • {exam.totalMarks} marks
                    </span>
                    <span className="font-semibold">
                      +{exam.positiveMarks} / -{exam.negativeMarks}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
