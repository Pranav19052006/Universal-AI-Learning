import { useSearchParams } from 'react-router-dom';
import type {
  DocumentExportType,
  GeneratedNoteDTO,
  LearningResourceDTO,
  NoteOutputFormat,
} from '@universal-ai-learning/shared';
import { Download, Loader2, RefreshCw, Save, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { DocumentExportModal } from '../../components/DocumentExportModal';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi } from '../../lib/aiApi';
import { apiRequest } from '../../lib/apiClient';
import { studyTrackerApi } from '../../lib/studyTrackerApi';

const NOTE_FORMATS: Array<{ value: NoteOutputFormat; label: string }> = [
  { value: 'DETAILED', label: 'Detailed Notes' },
  { value: 'VERY_SHORT', label: 'Very Short Summary' },
  { value: 'CHAPTER_WISE', label: 'Chapter-Wise Notes' },
  { value: 'TOPIC_WISE', label: 'Topic-Wise Notes' },
  { value: 'LAST_MINUTE_REVISION', label: 'Last-Minute Revision Sheet' },
  { value: 'IMPORTANT_DEFINITIONS', label: 'Important Definitions' },
  { value: 'FORMULA_SHEET', label: 'Formula Sheet' },
  { value: 'KEY_CONCEPTS', label: 'Key Concepts' },
  { value: 'IMPORTANT_DATES_FACTS', label: 'Important Dates & Facts' },
  { value: 'STEP_BY_STEP', label: 'Step-by-Step Explanations' },
];

export function AINotesPage() {
  usePageMeta('AI Notes Generator', 'Generate, edit, regenerate sections, and export structured AI notes.');
  const [searchParams] = useSearchParams();

  const [notes, setNotes] = useState<GeneratedNoteDTO[]>([]);
  const [selectedNote, setSelectedNote] = useState<GeneratedNoteDTO | null>(null);
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);

  const [resourceId, setResourceId] = useState(() => searchParams.get('resourceId') ?? '');
  const [topicPrompt, setTopicPrompt] = useState('');
  const [noteFormat, setNoteFormat] = useState<NoteOutputFormat>(
    () => (searchParams.get('format') as NoteOutputFormat) || 'DETAILED',
  );
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [forceRegenerate, setForceRegenerate] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editMarkdown, setEditMarkdown] = useState('');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [regeneratingSectionId, setRegeneratingSectionId] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resolveExportType(fmt: NoteOutputFormat): DocumentExportType {
    if (fmt === 'VERY_SHORT') return 'SHORT_NOTES';
    if (fmt === 'LAST_MINUTE_REVISION') return 'REVISION_NOTES';
    if (fmt === 'FORMULA_SHEET') return 'FORMULA_SHEET';
    return 'FULL_CHAPTER_NOTES';
  }

  async function loadNotes() {
    try {
      const list = await aiApi.listNotes();
      setNotes(list);
      if (list.length > 0 && !selectedNote) {
        selectNote(list[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI notes.');
    }
  }

  function selectNote(note: GeneratedNoteDTO) {
    setSelectedNote(note);
    setEditTitle(note.title);
    setEditMarkdown(note.contentMarkdown);
  }

  useEffect(() => {
    void loadNotes();
    apiRequest<LearningResourceDTO[]>('/resources?limit=30')
      .then(setResources)
      .catch(() => setResources([]));
  }, []);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res = await aiApi.generateNote({
        resourceId: resourceId || null,
        topicPrompt: topicPrompt.trim() || undefined,
        noteFormat,
        preferredLanguage,
        forceRegenerate,
      });
      selectNote(res.note);
      await studyTrackerApi.recordActivity({ minutes: 10, topic: res.note.title }).catch(() => {});
      await loadNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate notes.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveEdit() {
    if (!selectedNote) return;
    setSaving(true);
    setError(null);
    try {
      const res = await aiApi.updateNote(selectedNote.id, {
        title: editTitle,
        contentMarkdown: editMarkdown,
      });
      selectNote(res.note);
      await studyTrackerApi.recordActivity({ minutes: 10, topic: res.note.title }).catch(() => {});
      await loadNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerateSection(sectionId: string) {
    if (!selectedNote) return;
    setRegeneratingSectionId(sectionId);
    setError(null);
    try {
      const res = await aiApi.regenerateNoteSection(selectedNote.id, sectionId);
      selectNote(res.note);
      await studyTrackerApi.recordActivity({ minutes: 10, topic: res.note.title }).catch(() => {});
      await loadNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate section.');
    } finally {
      setRegeneratingSectionId(null);
    }
  }

  function exportAsMarkdown() {
    if (!selectedNote) return;
    const blob = new Blob([editMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedNote.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDelete(id: string) {
    try {
      await aiApi.deleteNote(id);
      if (selectedNote?.id === id) setSelectedNote(null);
      await loadNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete note.');
    }
  }

  return (
    <AIWorkspaceShell
      title="AI Notes Generator"
      subtitle="Generate 10 structured study formats from your resources or topics, refine individual sections, and export to PDF or Markdown."
    >
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <label className="md:col-span-3 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Source Resource (Optional)</span>
          <select
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            <option value="">Generate from topic prompt</option>
            {resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <label className="md:col-span-4 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Topic / Focus Prompt</span>
          <input
            type="text"
            value={topicPrompt}
            onChange={(e) => setTopicPrompt(e.target.value)}
            placeholder="e.g., Thermodynamic laws & Carnot efficiency"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white placeholder:text-[#C5D7FF]/50"
          />
        </label>
        <label className="md:col-span-2 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Note Format</span>
          <select
            value={noteFormat}
            onChange={(e) => setNoteFormat(e.target.value as NoteOutputFormat)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            {NOTE_FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <label className="md:col-span-2 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Language</span>
          <select
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
          >
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
          </select>
        </label>
        <div className="md:col-span-1 flex items-center gap-1.5 text-[11px] text-[#C5D7FF] pb-2">
          <input
            id="notes-force-regen"
            type="checkbox"
            checked={forceRegenerate}
            onChange={(e) => setForceRegenerate(e.target.checked)}
          />
          <label htmlFor="notes-force-regen" className="cursor-pointer">
            Bypass Cache
          </label>
        </div>
        <button
          type="submit"
          disabled={generating || (!resourceId && !topicPrompt.trim())}
          className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-4 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-white">Generated Notes ({notes.length})</h2>
          {notes.length === 0 ? (
            <p className="text-xs text-[#C5D7FF]/80">No generated notes saved yet.</p>
          ) : (
            notes.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-3 flex items-start justify-between gap-2 ${
                  selectedNote?.id === n.id
                    ? 'border-[#3B82F6] bg-[#071B45]'
                    : 'border-[#C5D7FF]/15 bg-[#071B45]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectNote(n)}
                  className="text-left flex-1 cursor-pointer"
                >
                  <div className="text-xs font-semibold text-white line-clamp-1">{n.title}</div>
                  <div className="mt-0.5 text-[11px] text-[#C5D7FF]">
                    {n.noteFormat.replace(/_/g, ' ')} • {n.sections.length} sections
                  </div>
                </button>
                <button
                  type="button"
                  aria-label="Delete note"
                  onClick={() => void handleDelete(n.id)}
                  className="text-[#C5D7FF]/70 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </aside>

        <section className="lg:col-span-8 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
          {!selectedNote ? (
            <p className="text-sm text-[#C5D7FF]">
              Generate a note above or pick an existing note to edit and export.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="flex-1 min-w-[220px] rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-base font-bold text-white"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveEdit()}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-xs text-white hover:border-[#3B82F6] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Export PDF / PPTX / DOCX
                  </button>
                  <button
                    type="button"
                    onClick={exportAsMarkdown}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-xs text-[#C5D7FF] hover:text-white cursor-pointer"
                  >
                    .MD
                  </button>
                </div>
              </div>

              {selectedNote.sections.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#C5D7FF]">
                    Structured Sections (Regenerate Individual Sections)
                  </div>
                  {selectedNote.sections.map((sec) => {
                    const isCaution = sec.id === 'transcription-cautions';
                    return (
                      <div
                        key={sec.id}
                        className={`rounded-xl p-3.5 space-y-1.5 border ${
                          isCaution
                            ? 'bg-amber-950/35 border-amber-400/45'
                            : 'bg-[#071B45] border-[#C5D7FF]/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`text-sm font-semibold ${
                              isCaution ? 'text-amber-200' : 'text-white'
                            }`}
                          >
                            <MathText text={sec.heading} inline />
                          </div>
                          {!isCaution && (
                            <button
                              type="button"
                              disabled={regeneratingSectionId === sec.id}
                              onClick={() => void handleRegenerateSection(sec.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#3B82F6]/40 px-2.5 py-1 text-[11px] text-[#C5D7FF] hover:bg-[#3B82F6] hover:text-white cursor-pointer"
                            >
                              {regeneratingSectionId === sec.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3 w-3" />
                              )}
                              Regenerate Section
                            </button>
                          )}
                        </div>
                        <div className="text-xs text-[#C5D7FF] leading-relaxed">
                          <MathText text={sec.body} />
                        </div>
                        {sec.pageRefs.length > 0 && (
                          <div className="text-[11px] text-[#3B82F6]">
                            Source chunks: {sec.pageRefs.join(', ')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <details className="rounded-xl border border-[#C5D7FF]/20 bg-[#071B45]/60 p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-[#C5D7FF] select-none hover:text-white">
                  Edit Note Text (Advanced Markdown Editor)
                </summary>
                <div className="mt-3 space-y-1">
                  <textarea
                    rows={10}
                    value={editMarkdown}
                    onChange={(e) => setEditMarkdown(e.target.value)}
                    className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 p-3 text-xs font-mono text-white"
                  />
                </div>
              </details>
            </>
          )}
        </section>
      </div>

      {selectedNote && (
        <DocumentExportModal
          isOpen={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          defaultExportType={resolveExportType(selectedNote.noteFormat)}
          sourceId={selectedNote.id}
          defaultTitle={editTitle || selectedNote.title}
          defaultChapterTitle={topicPrompt.trim() || selectedNote.title}
          allowTypeSelection
        />
      )}
    </AIWorkspaceShell>
  );
}
