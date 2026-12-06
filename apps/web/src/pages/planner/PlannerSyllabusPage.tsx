import type { SyllabusProgressDTO, SyllabusTopicStatus } from '@universal-ai-learning/shared';
import { Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PlannerWorkspaceShell } from '../../components/PlannerWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { plannerApi } from '../../lib/plannerApi';

export function PlannerSyllabusPage() {
  usePageMeta(
    'Syllabus Tracker',
    'Track Not Started, In Progress, Completed, and Needs Revision status across subjects and chapters.',
  );

  const [items, setItems] = useState<SyllabusProgressDTO[]>([]);
  const [subjectName, setSubjectName] = useState('');
  const [chapterTitle, setChapterTitle] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [status, setStatus] = useState<SyllabusTopicStatus>('IN_PROGRESS');
  const [selfDifficulty, setSelfDifficulty] = useState(3);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const res = await plannerApi.listSyllabus();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load syllabus progress.');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleSaveTopic(e: FormEvent) {
    e.preventDefault();
    try {
      await plannerApi.updateSyllabus({
        subjectName: subjectName.trim(),
        chapterTitle: chapterTitle.trim(),
        topicTitle: topicTitle.trim(),
        status,
        selfDifficulty,
      });
      setTopicTitle('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update topic.');
    }
  }

  return (
    <PlannerWorkspaceShell
      title="Syllabus Completion Tracker"
      subtitle="Monitor subject, chapter & topic readiness transparently across Not Started, In Progress, Completed & Needs Revision."
    >
      <form
        onSubmit={handleSaveTopic}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs"
      >
        <label className="md:col-span-2 space-y-1">
          <span className="text-[#C5D7FF]">Subject</span>
          <input
            type="text"
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            required
            placeholder="Physics"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <label className="md:col-span-3 space-y-1">
          <span className="text-[#C5D7FF]">Chapter</span>
          <input
            type="text"
            value={chapterTitle}
            onChange={(e) => setChapterTitle(e.target.value)}
            required
            placeholder="Electromagnetism"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <label className="md:col-span-3 space-y-1">
          <span className="text-[#C5D7FF]">Topic</span>
          <input
            type="text"
            value={topicTitle}
            onChange={(e) => setTopicTitle(e.target.value)}
            required
            placeholder="Lenz Law"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <label className="md:col-span-2 space-y-1">
          <span className="text-[#C5D7FF]">Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as SyllabusTopicStatus)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
          >
            <option value="NOT_STARTED">Not Started</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="NEEDS_REVISION">Needs Revision</option>
          </select>
        </label>
        <label className="md:col-span-1 space-y-1">
          <span className="text-[#C5D7FF]">Diff</span>
          <input
            type="number"
            min={1}
            max={5}
            value={selfDifficulty}
            onChange={(e) => setSelfDifficulty(Number(e.target.value))}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2 py-2 text-white"
          />
        </label>
        <button
          type="submit"
          className="md:col-span-1 inline-flex items-center justify-center rounded-xl bg-[#3B82F6] py-2 text-white font-semibold cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      {error && (
        <div className="rounded-xl bg-red-500/20 px-4 py-2 text-xs text-red-200">{error}</div>
      )}

      <div className="space-y-2.5 text-xs">
        {items.length === 0 ? (
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
            No syllabus items tracked yet. Save a Study Goal or add topics above.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-bold text-white">{item.topicTitle}</div>
                <div className="text-[#C5D7FF]">
                  {item.subjectName} • {item.chapterTitle}
                  {item.selfDifficulty ? ` • Difficulty ${item.selfDifficulty}/5` : ''}
                </div>
              </div>
              <select
                value={item.status}
                onChange={async (e) => {
                  await plannerApi.updateSyllabus({
                    subjectName: item.subjectName,
                    chapterTitle: item.chapterTitle,
                    topicTitle: item.topicTitle,
                    status: e.target.value as SyllabusTopicStatus,
                  });
                  await loadAll();
                }}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-1.5 text-white"
              >
                <option value="NOT_STARTED">Not Started</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="NEEDS_REVISION">Needs Revision</option>
              </select>
            </div>
          ))
        )}
      </div>
    </PlannerWorkspaceShell>
  );
}
