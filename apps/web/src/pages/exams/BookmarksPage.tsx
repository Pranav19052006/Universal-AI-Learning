import type {
  QuestionBookmarkDTO,
  QuestionCollectionDTO,
} from '@universal-ai-learning/shared';
import { FolderPlus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';

export function BookmarksPage() {
  usePageMeta('Bookmarked Questions', 'Manage personal question collections and revision notes.');

  const [bookmarks, setBookmarks] = useState<QuestionBookmarkDTO[]>([]);
  const [collections, setCollections] = useState<QuestionCollectionDTO[]>([]);
  const [activeCollection, setActiveCollection] = useState('');
  const [colName, setColName] = useState('');
  const [noteEdits, setNoteEdits] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [bRes, cRes] = await Promise.all([
        examApi.listBookmarks(),
        examApi.listCollections(),
      ]);
      setBookmarks(bRes.bookmarks);
      setCollections(cRes.collections);
      const map: Record<string, string> = {};
      for (const b of bRes.bookmarks) map[b.questionId] = b.personalNote ?? '';
      setNoteEdits(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookmarks.');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleCreateCollection(e: FormEvent) {
    e.preventDefault();
    if (!colName.trim()) return;
    try {
      await examApi.createCollection(colName.trim());
      setColName('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create collection.');
    }
  }

  async function handleSaveNote(questionId: string, collectionId: string | null) {
    await examApi.bookmarkQuestion({
      questionId,
      collectionId,
      personalNote: noteEdits[questionId] ?? '',
    });
    await loadAll();
  }

  async function handleRemove(questionId: string) {
    await examApi.deleteBookmark(questionId);
    await loadAll();
  }

  const filtered = activeCollection
    ? bookmarks.filter((b) => b.collectionId === activeCollection)
    : bookmarks;

  return (
    <ExamWorkspaceShell
      title="Bookmarked Questions & Personal Collections"
      subtitle="Save difficult questions into custom folders with personal revision notes."
    >
      <form onSubmit={handleCreateCollection} className="flex flex-wrap gap-2 text-xs">
        <input
          type="text"
          value={colName}
          onChange={(e) => setColName(e.target.value)}
          placeholder="New collection name (e.g., Tricky Electrostatics)"
          className="flex-1 min-w-[220px] rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-white"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 font-semibold text-white cursor-pointer"
        >
          <FolderPlus className="h-4 w-4" />
          Create Collection
        </button>
      </form>

      {error && (
        <div className="rounded-xl bg-red-500/20 px-4 py-2 text-xs text-red-200">{error}</div>
      )}

      <div className="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveCollection('')}
          className={`rounded-xl px-3 py-1.5 cursor-pointer ${
            activeCollection === '' ? 'bg-[#3B82F6] text-white' : 'bg-[#102C5C] text-[#C5D7FF]'
          }`}
        >
          All ({bookmarks.length})
        </button>
        {collections.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setActiveCollection(c.id)}
            className={`rounded-xl px-3 py-1.5 cursor-pointer ${
              activeCollection === c.id ? 'bg-[#3B82F6] text-white' : 'bg-[#102C5C] text-[#C5D7FF]'
            }`}
          >
            {c.name} ({c.itemCount})
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
            No bookmarked questions in this view.
          </div>
        ) : (
          filtered.map((bm) => (
            <div
              key={bm.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-medium text-white">
                  <MathText text={bm.question.stemMarkdown} />
                </div>
                <button
                  type="button"
                  onClick={() => void handleRemove(bm.questionId)}
                  className="text-red-300 hover:text-red-200 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <input
                  type="text"
                  value={noteEdits[bm.questionId] ?? ''}
                  onChange={(e) =>
                    setNoteEdits((p) => ({ ...p, [bm.questionId]: e.target.value }))
                  }
                  placeholder="Add personal revision note..."
                  className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-1.5 text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveNote(bm.questionId, bm.collectionId)}
                  className="rounded-xl bg-[#3B82F6] px-3 py-1.5 font-semibold text-white cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </ExamWorkspaceShell>
  );
}
