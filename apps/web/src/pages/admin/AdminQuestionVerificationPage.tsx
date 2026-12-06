import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function AdminQuestionVerificationPage() {
  const [questions, setQuestions] = useState<
    Awaited<ReturnType<typeof engagementApi.listAdminQuestions>>
  >([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<
    'VERIFIED_PYQ' | 'UNVERIFIED_IMPORTED' | 'AI_GENERATED'
  >('UNVERIFIED_IMPORTED');
  const [reviewStatus, setReviewStatus] = useState<'DRAFT' | 'APPROVED' | 'ARCHIVED'>(
    'APPROVED',
  );
  const [sourceName, setSourceName] = useState('');
  const [examinationName, setExaminationName] = useState('');
  const [pyqYear, setPyqYear] = useState('');
  const [notes, setNotes] = useState('');
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadQuestions() {
    setError(null);
    try {
      const list = await engagementApi.listAdminQuestions();
      setQuestions(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load review queue.');
    }
  }

  useEffect(() => {
    void loadQuestions();
  }, []);

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId) return;
    setError(null);
    setBanner(null);
    try {
      await engagementApi.reviewAdminQuestion(activeId, {
        verificationStatus,
        reviewStatus,
        sourceName: sourceName.trim() || undefined,
        examinationName: examinationName.trim() || undefined,
        pyqYear: pyqYear ? Number(pyqYear) : null,
        verificationNotes: notes,
      });
      setActiveId(null);
      setBanner('Question verification status updated and logged.');
      await loadQuestions();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Review update failed.');
    }
  }

  return (
    <EngagementShell
      section="admin"
      title="Question Bank & PYQ Moderation"
      subtitle="Verify authentic PYQ sources and years, approve/archive submissions, and keep AI items strictly separated from official PYQs."
    >
      {banner && (
        <div className="mb-4 rounded-xl bg-emerald-950/60 border border-emerald-400/40 p-3 text-sm text-emerald-200">
          {banner}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {questions.map((q) => (
          <div
            key={q.id}
            className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="rounded-full bg-[#071B45] px-2.5 py-0.5 text-[#3B82F6]">
                  {q.verificationStatus}
                </span>
                <span className="rounded-full bg-[#071B45] px-2.5 py-0.5 text-white">
                  {q.reviewStatus}
                </span>
                {q.isAiGenerated && (
                  <span className="rounded-full bg-amber-950 px-2.5 py-0.5 text-amber-300">
                    AI GENERATED
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveId(q.id);
                  setVerificationStatus(
                    q.verificationStatus as
                      | 'VERIFIED_PYQ'
                      | 'UNVERIFIED_IMPORTED'
                      | 'AI_GENERATED',
                  );
                  setReviewStatus(
                    q.reviewStatus as 'DRAFT' | 'APPROVED' | 'ARCHIVED',
                  );
                  setSourceName(q.source?.sourceName ?? '');
                  setExaminationName(q.source?.examinationName ?? '');
                  setPyqYear(q.pyqYear ? String(q.pyqYear) : '');
                  setNotes(q.verificationNotes ?? '');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Review Question
              </button>
            </div>

            <p className="text-sm text-white">{q.stemMarkdown}</p>

            {activeId === q.id && (
              <form
                onSubmit={handleReview}
                className="mt-3 rounded-xl bg-[#071B45] p-4 border border-[#3B82F6]/40 space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={verificationStatus}
                    onChange={(e) =>
                      setVerificationStatus(
                        e.target.value as
                          | 'VERIFIED_PYQ'
                          | 'UNVERIFIED_IMPORTED'
                          | 'AI_GENERATED',
                      )
                    }
                    className="rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                  >
                    <option value="VERIFIED_PYQ">VERIFIED_PYQ (Requires source &amp; year)</option>
                    <option value="UNVERIFIED_IMPORTED">UNVERIFIED_IMPORTED</option>
                    <option value="AI_GENERATED">AI_GENERATED</option>
                  </select>

                  <select
                    value={reviewStatus}
                    onChange={(e) =>
                      setReviewStatus(
                        e.target.value as 'DRAFT' | 'APPROVED' | 'ARCHIVED',
                      )
                    }
                    className="rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                  >
                    <option value="APPROVED">APPROVED</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={sourceName}
                    onChange={(e) => setSourceName(e.target.value)}
                    placeholder="Official Source (if PYQ)"
                    className="rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={examinationName}
                    onChange={(e) => setExaminationName(e.target.value)}
                    placeholder="Examination Name"
                    className="rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    value={pyqYear}
                    onChange={(e) => setPyqYear(e.target.value)}
                    placeholder="Year (e.g. 2024)"
                    className="rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                  />
                </div>

                <input
                  type="text"
                  required
                  minLength={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Verification audit notes (required)"
                  className="w-full rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                />

                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Commit Review
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveId(null)}
                    className="rounded-xl border border-[#C5D7FF]/25 px-4 py-2 text-xs text-[#C5D7FF] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        ))}
      </div>
    </EngagementShell>
  );
}
