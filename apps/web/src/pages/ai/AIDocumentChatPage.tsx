import type { AIConversationDTO, LearningResourceDTO } from '@universal-ai-learning/shared';
import { AlertCircle, Loader2, MessageSquareText, Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi } from '../../lib/aiApi';
import { apiRequest } from '../../lib/apiClient';

export function AIDocumentChatPage() {
  usePageMeta(
    'Document Q&A (RAG)',
    'Ask grounded questions across one or multiple study resources with page-level citations.',
  );
  const [searchParams] = useSearchParams();
  const initialResourceId = searchParams.get('resourceId');

  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [selectedResourceIds, setSelectedResourceIds] = useState<string[]>(
    initialResourceId ? [initialResourceId] : [],
  );
  const [conversations, setConversations] = useState<AIConversationDTO[]>([]);
  const [activeConv, setActiveConv] = useState<AIConversationDTO | null>(null);
  const [question, setQuestion] = useState('');
  const [insufficientNotice, setInsufficientNotice] = useState(false);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadHistory() {
    try {
      const list = await aiApi.listConversations({ kind: 'DOCUMENT_CHAT' });
      setConversations(list);
    } catch {
      setConversations([]);
    }
  }

  useEffect(() => {
    void loadHistory();
    apiRequest<LearningResourceDTO[]>('/resources?limit=50')
      .then((list) => {
        setResources(list);
        if (list.length > 0 && selectedResourceIds.length === 0) {
          setSelectedResourceIds([list[0].id]);
        }
      })
      .catch(() => setResources([]));
  }, []);

  function toggleResource(id: string) {
    setSelectedResourceIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  }

  async function handleAsk(e: FormEvent) {
    e.preventDefault();
    if (!question.trim() || selectedResourceIds.length === 0) return;
    setSending(true);
    setError(null);
    setInsufficientNotice(false);
    try {
      const res = await aiApi.askDocumentChat({
        conversationId: activeConv?.id ?? null,
        resourceIds: selectedResourceIds,
        question: question.trim(),
      });
      setActiveConv(res.conversation);
      setInsufficientNotice(res.insufficientSource);
      setQuestion('');
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ask document assistant.');
    } finally {
      setSending(false);
    }
  }

  return (
    <AIWorkspaceShell
      title="Document Q&A & Citation Assistant (RAG)"
      subtitle="Select up to 5 uploaded documents or study notes. Every answer retrieves relevant sections and shows exact page citations."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-4 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white">
              Select Grounding Resources ({selectedResourceIds.length}/5)
            </h2>
            <p className="text-[11px] text-[#C5D7FF]">
              Only your processed resources are queried.
            </p>
            <div className="mt-2.5 space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
              {resources.length === 0 ? (
                <p className="text-xs text-[#C5D7FF]/75">
                  No uploaded resources found. Upload one in Resource Library first.
                </p>
              ) : (
                resources.map((r) => {
                  const checked = selectedResourceIds.includes(r.id);
                  return (
                    <label
                      key={r.id}
                      className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs cursor-pointer ${
                        checked
                          ? 'border-[#3B82F6] bg-[#071B45]'
                          : 'border-[#C5D7FF]/15 bg-[#071B45]/50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleResource(r.id)}
                        className="mt-0.5"
                      />
                      <div>
                        <div className="font-semibold text-white">{r.title}</div>
                        <div className="text-[11px] text-[#C5D7FF]">
                          {r.resourceType} • {r.processingStatus}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="border-t border-[#C5D7FF]/15 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#C5D7FF]">
                Recent Doc Chats
              </h3>
              <button
                type="button"
                onClick={() => setActiveConv(null)}
                className="text-xs text-[#3B82F6] hover:underline cursor-pointer"
              >
                New Chat
              </button>
            </div>
            {conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={async () => {
                  const full = await aiApi.getConversation(conv.id);
                  setActiveConv(full.conversation);
                }}
                className={`w-full text-left rounded-xl border p-2 text-xs cursor-pointer ${
                  activeConv?.id === conv.id
                    ? 'border-[#3B82F6] bg-[#071B45] text-white'
                    : 'border-[#C5D7FF]/15 bg-[#071B45]/50 text-[#C5D7FF]'
                }`}
              >
                {conv.title}
              </button>
            ))}
          </div>
        </aside>

        <section className="lg:col-span-8 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 flex flex-col space-y-4">
          {insufficientNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Selected sources did not fully cover this query. The assistant honestly reported the gap instead of guessing.
            </div>
          )}

          <div className="flex-1 min-h-[300px] max-h-[440px] overflow-y-auto space-y-3 pr-1">
            {!activeConv || (activeConv.messages ?? []).length === 0 ? (
              <div className="rounded-xl bg-[#071B45]/70 border border-[#C5D7FF]/15 p-8 text-center text-sm text-[#C5D7FF]">
                <MessageSquareText className="h-6 w-6 text-[#3B82F6] mx-auto mb-2" />
                Select one or more resources on the left and ask a document-specific question below.
              </div>
            ) : (
              (activeConv.messages ?? []).map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl p-4 border ${
                    msg.role === 'USER'
                      ? 'bg-[#071B45] border-[#3B82F6]/40 ml-6'
                      : 'bg-[#0B2354] border-[#C5D7FF]/20 mr-4'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#3B82F6] mb-1">
                    {msg.role === 'USER' ? 'Your Question' : 'Grounded Answer'}
                  </div>
                  <div className="text-sm text-white">
                    <MathText text={msg.content} />
                  </div>
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-[#C5D7FF]/15 pt-2.5">
                      <div className="text-[11px] font-semibold text-[#C5D7FF]">
                        Verified Source Citations:
                      </div>
                      {msg.citations.map((cit, idx) => (
                        <div
                          key={`${cit.resourceId}-${cit.pageNumber}-${idx}`}
                          className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 p-2 text-[11px] text-[#C5D7FF]"
                        >
                          <div className="font-semibold text-white">
                            {cit.resourceTitle} — Page {cit.pageNumber}
                          </div>
                          <div className="mt-0.5 text-[#C5D7FF]/85 italic">
                            &ldquo;<MathText text={cit.snippet} inline />&rdquo;
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleAsk} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question grounded in selected documents..."
              className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3.5 py-2.5 text-sm text-white placeholder:text-[#C5D7FF]/50"
            />
            <button
              type="submit"
              disabled={sending || selectedResourceIds.length === 0 || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Query Docs
            </button>
          </form>
        </section>
      </div>
    </AIWorkspaceShell>
  );
}
