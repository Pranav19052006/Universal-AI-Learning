import { BookOpen, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function AdminContentPage() {
  const [content, setContent] = useState<Awaited<
    ReturnType<typeof engagementApi.getAdminContentMonitoring>
  > | null>(null);
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [examCode, setExamCode] = useState('');
  const [examName, setExamName] = useState('');
  const [examCategory, setExamCategory] = useState('COMPETITIVE');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadContent() {
    setError(null);
    try {
      const res = await engagementApi.getAdminContentMonitoring();
      setContent(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load catalog.');
    }
  }

  useEffect(() => {
    void loadContent();
  }, []);

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await engagementApi.createAdminSubject({ code: subCode, name: subName });
      setSubCode('');
      setSubName('');
      setMessage('Subject added and audited.');
      await loadContent();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Subject creation failed.');
    }
  }

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await engagementApi.createAdminExam({
        code: examCode,
        name: examName,
        category: examCategory,
        durationMinutes: 180,
        totalMarks: 100,
      });
      setExamCode('');
      setExamName('');
      setMessage('Examination definition added and audited.');
      await loadContent();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Exam creation failed.');
    }
  }

  return (
    <EngagementShell
      section="admin"
      title="Content & Curriculum Management"
      subtitle="Manage subjects, configurable examinations, and uploaded resource processing status."
    >
      {message && (
        <div className="mb-4 rounded-xl bg-emerald-950/60 border border-emerald-400/40 p-3 text-sm text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateSubject}
          className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Plus className="h-4 w-4 text-[#3B82F6]" />
            Add Subject
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={subCode}
              onChange={(e) => setSubCode(e.target.value)}
              placeholder="Code (e.g. PHY-101)"
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              required
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Subject Name"
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Create Subject
          </button>
        </form>

        <form
          onSubmit={handleCreateExam}
          className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <BookOpen className="h-4 w-4 text-[#3B82F6]" />
            Add Examination Definition
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={examCode}
              onChange={(e) => setExamCode(e.target.value)}
              placeholder="Code (e.g. GATE-CS)"
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              required
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="Examination Name"
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            />
            <select
              value={examCategory}
              onChange={(e) => setExamCategory(e.target.value)}
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              <option value="SCHOOL">School</option>
              <option value="COLLEGE">College</option>
              <option value="COMPETITIVE">Competitive</option>
              <option value="PROFESSIONAL">Professional</option>
            </select>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Create Examination
          </button>
        </form>
      </div>

      {content && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Exams ({content.exams.length}) &amp; Subjects ({content.subjects.length})
            </h2>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {content.exams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl bg-[#071B45] p-2.5 flex justify-between"
                >
                  <span className="font-semibold text-white">{ex.name}</span>
                  <span className="text-[#3B82F6]">
                    {ex.code} · {ex.category}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Recent Uploaded Resources ({content.resources.length})
            </h2>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {content.resources.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl bg-[#071B45] p-2.5 flex justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-white">{r.title}</div>
                    <div className="text-[#C5D7FF]">
                      {r.resourceType} · {r.ownerEmail ?? 'User'}
                    </div>
                  </div>
                  <span className="text-[#3B82F6]">{r.processingStatus}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </EngagementShell>
  );
}
