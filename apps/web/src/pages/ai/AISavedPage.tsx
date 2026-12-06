import type {
  AIConversationDTO,
  FlashcardDeckDTO,
  GeneratedNoteDTO,
  GeneratedQuizDTO,
  MindMapDTO,
} from '@universal-ai-learning/shared';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi } from '../../lib/aiApi';

export function AISavedPage() {
  usePageMeta(
    'Saved AI Learning Hub',
    'Search and reopen saved tutor doubts, notes, mind maps, flashcard decks, and AI quizzes.',
  );

  const [query, setQuery] = useState('');
  const [conversations, setConversations] = useState<AIConversationDTO[]>([]);
  const [notes, setNotes] = useState<GeneratedNoteDTO[]>([]);
  const [mindMaps, setMindMaps] = useState<MindMapDTO[]>([]);
  const [decks, setDecks] = useState<FlashcardDeckDTO[]>([]);
  const [quizzes, setQuizzes] = useState<GeneratedQuizDTO[]>([]);

  useEffect(() => {
    Promise.all([
      aiApi.listConversations({ savedOnly: true }).catch(() => []),
      aiApi.listNotes().catch(() => []),
      aiApi.listMindMaps().catch(() => []),
      aiApi.listFlashcardDecks().catch(() => []),
      aiApi.listQuizzes().catch(() => []),
    ]).then(([c, n, m, d, q]) => {
      setConversations(c);
      setNotes(n);
      setMindMaps(m);
      setDecks(d);
      setQuizzes(q);
    });
  }, []);

  const norm = query.trim().toLowerCase();
  const filterTitle = (t: string) => !norm || t.toLowerCase().includes(norm);

  return (
    <AIWorkspaceShell
      title="Saved AI Learning Library"
      subtitle="Unified archive across saved Tutor Q&As, generated Notes, Mind Maps, Flashcard Decks, and AI Practice Quizzes."
    >
      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-[#C5D7FF] absolute left-3.5 top-3" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter saved AI items by title..."
          className="w-full rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-[#C5D7FF]/50"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Saved Tutor Sessions</h2>
            <Link to="/ai/tutor" className="text-[#3B82F6] hover:underline">
              Open
            </Link>
          </div>
          {conversations.filter((c) => filterTitle(c.title)).map((c) => (
            <div key={c.id} className="rounded-lg bg-[#071B45] p-2.5 text-[#C5D7FF]">
              <div className="font-semibold text-white">{c.title}</div>
              <div>{c.explanationLevel} • {c.conversationKind}</div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">AI Study Notes</h2>
            <Link to="/ai/notes" className="text-[#3B82F6] hover:underline">
              Open
            </Link>
          </div>
          {notes.filter((n) => filterTitle(n.title)).map((n) => (
            <div key={n.id} className="rounded-lg bg-[#071B45] p-2.5 text-[#C5D7FF]">
              <div className="font-semibold text-white">{n.title}</div>
              <div>{n.noteFormat.replace(/_/g, ' ')}</div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Mind Maps, Decks & Quizzes</h2>
            <Link to="/ai/mind-maps" className="text-[#3B82F6] hover:underline">
              Explore
            </Link>
          </div>
          {mindMaps.filter((m) => filterTitle(m.title)).map((m) => (
            <div key={m.id} className="rounded-lg bg-[#071B45] p-2.5 text-[#C5D7FF]">
              <div className="font-semibold text-white">Mind Map: {m.title}</div>
            </div>
          ))}
          {decks.filter((d) => filterTitle(d.title)).map((d) => (
            <div key={d.id} className="rounded-lg bg-[#071B45] p-2.5 text-[#C5D7FF]">
              <div className="font-semibold text-white">
                Flashcards: {d.title} ({d.cardCount})
              </div>
            </div>
          ))}
          {quizzes.filter((q) => filterTitle(q.title)).map((q) => (
            <div key={q.id} className="rounded-lg bg-[#071B45] p-2.5 text-[#C5D7FF]">
              <div className="font-semibold text-white">
                Quiz: {q.title} ({q.questionCount} Qs)
              </div>
            </div>
          ))}
        </div>
      </div>
    </AIWorkspaceShell>
  );
}
