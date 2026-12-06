import type {
  FlashcardDTO,
  FlashcardDeckDTO,
  FlashcardMasteryStatus,
  LearningResourceDTO,
} from '@universal-ai-learning/shared';
import {
  Check,
  Download,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { DocumentExportModal } from '../../components/DocumentExportModal';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi } from '../../lib/aiApi';
import { apiRequest } from '../../lib/apiClient';

export function AIFlashcardsPage() {
  usePageMeta(
    'AI Flashcard Generator',
    'Generate recall decks, flip cards, shuffle, and track SM-2 spaced repetition mastery.',
  );
  const [searchParams] = useSearchParams();

  const [decks, setDecks] = useState<FlashcardDeckDTO[]>([]);
  const [selectedDeck, setSelectedDeck] = useState<FlashcardDeckDTO | null>(null);
  const [cards, setCards] = useState<FlashcardDTO[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [resourceId, setResourceId] = useState(() => searchParams.get('resourceId') ?? '');
  const [topicPrompt, setTopicPrompt] = useState('');
  const [cardCount, setCardCount] = useState(8);
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');

  const [generating, setGenerating] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function selectDeck(deck: FlashcardDeckDTO) {
    setSelectedDeck(deck);
    setCards(deck.cards ?? []);
    setActiveIndex(0);
    setFlipped(false);
  }

  async function loadDecks() {
    try {
      const list = await aiApi.listFlashcardDecks();
      setDecks(list);
      if (list.length > 0 && !selectedDeck) selectDeck(list[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load flashcard decks.');
    }
  }

  useEffect(() => {
    void loadDecks();
    apiRequest<LearningResourceDTO[]>('/resources?limit=30')
      .then(setResources)
      .catch(() => setResources([]));
  }, []);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res = await aiApi.generateFlashcards({
        resourceId: resourceId || null,
        topicPrompt: topicPrompt.trim() || undefined,
        cardCount,
        difficulty,
      });
      selectDeck(res.deck);
      await loadDecks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  }

  async function markCard(status: FlashcardMasteryStatus) {
    const active = cards[activeIndex];
    if (!active) return;
    try {
      const res = await aiApi.updateFlashcardMastery(
        active.id,
        status,
        status === 'KNOWN' ? 5 : 2,
      );
      setCards((prev) => prev.map((c) => (c.id === res.card.id ? res.card : c)));
      setFlipped(false);
      if (activeIndex < cards.length - 1) {
        setActiveIndex((i) => i + 1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update mastery status.');
    }
  }

  function shuffleCards() {
    setCards((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    setActiveIndex(0);
    setFlipped(false);
  }

  async function handleDeleteDeck(id: string) {
    try {
      await aiApi.deleteFlashcardDeck(id);
      if (selectedDeck?.id === id) {
        setSelectedDeck(null);
        setCards([]);
      }
      await loadDecks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete deck.');
    }
  }

  const activeCard = cards[activeIndex];

  return (
    <AIWorkspaceShell
      title="AI Flashcards & Spaced Repetition"
      subtitle="Turn chapters and notes into interactive flashcards with SM-2 interval scheduling."
    >
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <label className="md:col-span-3 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Source Resource</span>
          <select
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            <option value="">Topic prompt only</option>
            {resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <label className="md:col-span-4 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Topic / Focus</span>
          <input
            type="text"
            value={topicPrompt}
            onChange={(e) => setTopicPrompt(e.target.value)}
            placeholder="e.g., Electrostatics formulas & Gauss law"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <label className="md:col-span-1 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Cards</span>
          <input
            type="number"
            min={3}
            max={25}
            value={cardCount}
            onChange={(e) => setCardCount(Number(e.target.value))}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-2.5 py-2 text-white"
          />
        </label>
        <label className="md:col-span-2 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Difficulty</span>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </label>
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
          <h2 className="text-sm font-bold text-white">Saved Decks ({decks.length})</h2>
          {decks.map((d) => (
            <div
              key={d.id}
              className={`rounded-xl border p-3 flex items-start justify-between gap-2 ${
                selectedDeck?.id === d.id
                  ? 'border-[#3B82F6] bg-[#071B45]'
                  : 'border-[#C5D7FF]/15 bg-[#071B45]/60'
              }`}
            >
              <button
                type="button"
                onClick={() => selectDeck(d)}
                className="text-left flex-1 cursor-pointer"
              >
                <div className="text-xs font-semibold text-white">{d.title}</div>
                <div className="mt-0.5 text-[11px] text-[#C5D7FF]">
                  {d.cardCount} cards • {d.difficulty}
                </div>
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteDeck(d.id)}
                className="text-[#C5D7FF]/70 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </aside>

        <section className="lg:col-span-8 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
          {!activeCard ? (
            <p className="text-sm text-[#C5D7FF]">Generate or pick a flashcard deck to practice.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">
                  Card {activeIndex + 1} of {cards.length} • Status: {activeCard.masteryStatus}
                  {activeCard.intervalDays > 0 ? ` (Next in ${activeCard.intervalDays}d)` : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#3B82F6]/45 bg-[#071B45] px-3 py-1.5 text-white hover:border-[#3B82F6] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Export PDF / PPTX
                  </button>
                  <button
                    type="button"
                    onClick={shuffleCards}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-[#C5D7FF] hover:text-white cursor-pointer"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Shuffle
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="w-full min-h-[240px] rounded-2xl bg-[#071B45] border-2 border-[#3B82F6]/40 hover:border-[#3B82F6] p-8 text-center flex flex-col items-center justify-center space-y-3 transition cursor-pointer"
              >
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#3B82F6]">
                  {flipped ? 'Answer & Explanation' : 'Front Question (Click to Flip)'}
                </span>
                <div className="text-lg font-semibold text-white max-w-xl">
                  <MathText
                    text={flipped ? activeCard.backAnswer : activeCard.frontQuestion}
                    inline
                  />
                </div>
                {flipped && activeCard.explanation && (
                  <div className="text-xs text-[#C5D7FF] max-w-lg leading-relaxed">
                    <MathText text={activeCard.explanation} inline />
                  </div>
                )}
                {activeCard.sourceReference && (
                  <span className="text-[11px] text-[#C5D7FF]/70">
                    Source: {activeCard.sourceReference}
                  </span>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => {
                      setActiveIndex((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                    className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3.5 py-2 text-xs text-white disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex >= cards.length - 1}
                    onClick={() => {
                      setActiveIndex((i) => Math.min(cards.length - 1, i + 1));
                      setFlipped(false);
                    }}
                    className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3.5 py-2 text-xs text-white disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void markCard('REVISION')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Need Revision
                  </button>
                  <button
                    type="button"
                    onClick={() => void markCard('KNOWN')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark Known
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {selectedDeck && (
        <DocumentExportModal
          isOpen={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          defaultExportType="FLASHCARDS"
          sourceId={selectedDeck.id}
          defaultTitle={selectedDeck.title}
          defaultChapterTitle={selectedDeck.title}
        />
      )}
    </AIWorkspaceShell>
  );
}
