import type { LearningResourceDTO, RevisionItemDTO } from '@universal-ai-learning/shared';
import { CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi } from '../../lib/aiApi';
import { apiRequest } from '../../lib/apiClient';

export function AIRevisionPage() {
  usePageMeta(
    'AI Revision Assistant',
    'Prioritized weak topics, key concepts, and formula revision schedule.',
  );
  const [searchParams] = useSearchParams();

  const [items, setItems] = useState<RevisionItemDTO[]>([]);
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [resourceId, setResourceId] = useState(() => searchParams.get('resourceId') ?? '');
  const [focusTopic, setFocusTopic] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadItems() {
    try {
      const res = await aiApi.listRevisionItems();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load revision queue.');
    }
  }

  useEffect(() => {
    void loadItems();
    apiRequest<LearningResourceDTO[]>('/resources?limit=30')
      .then(setResources)
      .catch(() => setResources([]));
  }, []);

  async function handleGeneratePlan(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      await aiApi.generateRevisionPlan({
        resourceId: resourceId || null,
        focusTopic: focusTopic.trim() || undefined,
      });
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate revision items.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleStatusChange(id: string, status: 'DUE' | 'REVIEWED' | 'MASTERED') {
    try {
      await aiApi.updateRevisionStatus(id, status);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update revision item.');
    }
  }

  return (
    <AIWorkspaceShell
      title="Personalized AI Revision Assistant"
      subtitle="Combines quiz mistakes, revision-flagged flashcards, and AI concept analysis into an actionable study queue."
    >
      <form
        onSubmit={handleGeneratePlan}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <label className="md:col-span-4 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Reference Resource (Optional)</span>
          <select
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            <option value="">Use recent weak signals</option>
            {resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <label className="md:col-span-5 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Focus Exam / Chapter / Weak Area</span>
          <input
            type="text"
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            placeholder="e.g., High-yield calculus formulas & integration tricks"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <button
          type="submit"
          disabled={generating}
          className="md:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate Revision Queue
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
            No revision items queued yet. Generate a revision plan above, or complete an AI quiz to auto-populate weak topics.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-md bg-[#071B45] border border-[#3B82F6]/35 px-2 py-0.5 text-[10px] font-bold uppercase text-[#C5D7FF]">
                    {item.itemType} • Priority {item.priorityScore}
                  </span>
                  <h2 className="mt-1.5 text-sm font-bold text-white">
                    <MathText text={item.title} inline />
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    item.status === 'MASTERED'
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : item.status === 'REVIEWED'
                        ? 'bg-blue-500/20 text-blue-200'
                        : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {item.status}
                </span>
              </div>
              <div className="text-xs text-[#C5D7FF] leading-relaxed">
                <MathText text={item.summary} />
              </div>
              {item.sourceReference && (
                <div className="text-[11px] text-[#3B82F6]">Ref: {item.sourceReference}</div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleStatusChange(item.id, 'REVIEWED')}
                  className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1 text-xs text-[#C5D7FF] hover:text-white cursor-pointer"
                >
                  Mark Reviewed
                </button>
                <button
                  type="button"
                  onClick={() => void handleStatusChange(item.id, 'MASTERED')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mastered
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </AIWorkspaceShell>
  );
}
