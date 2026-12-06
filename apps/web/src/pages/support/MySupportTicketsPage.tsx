import type { SupportTicketDTO } from '@universal-ai-learning/shared';
import { MessageSquare, Send, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function MySupportTicketsPage() {
  const [tickets, setTickets] = useState<SupportTicketDTO[]>([]);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadTickets() {
    setLoading(true);
    setError(null);
    try {
      const list = await engagementApi.listMySupportTickets();
      setTickets(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your tickets.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTickets();
  }, []);

  async function handleReply(ticketId: string) {
    const msg = (replyText[ticketId] ?? '').trim();
    if (msg.length < 2) return;
    setError(null);
    try {
      await engagementApi.addMyTicketReply(ticketId, msg);
      setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
      await loadTickets();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send reply.');
    }
  }

  return (
    <EngagementShell
      section="support"
      title="My Support Tickets"
      subtitle="Track resolutions, view administrator responses, and add follow-up information on your own tickets."
    >
      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl bg-[#102C5C] p-8 text-sm text-[#C5D7FF]">
          Loading ticket history...
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-8 text-center space-y-3">
          <Ticket className="h-8 w-8 text-[#3B82F6] mx-auto" />
          <div className="text-base font-semibold text-white">No Tickets Submitted Yet</div>
          <Link
            to="/support"
            className="inline-block rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white"
          >
            Submit Support Request
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#3B82F6] font-semibold">
                    <span>{t.ticketNumber}</span>
                    <span>·</span>
                    <span>{t.category.replace(/_/g, ' ')}</span>
                    <span>·</span>
                    <span className="text-[#C5D7FF]">
                      {new Date(t.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-white">{t.subject}</h2>
                  <p className="mt-1 text-xs text-[#C5D7FF] whitespace-pre-wrap">
                    {t.description}
                  </p>
                </div>
                <span className="rounded-full bg-[#071B45] px-3 py-1 text-xs font-bold text-white border border-[#3B82F6]/40">
                  {t.status.replace(/_/g, ' ')}
                </span>
              </div>

              {t.responses.length > 0 && (
                <div className="space-y-2 border-t border-[#C5D7FF]/15 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C5D7FF]">
                    <MessageSquare className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Conversation History ({t.responses.length})
                  </div>
                  {t.responses.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl bg-[#071B45] p-3 text-xs space-y-1 border border-[#C5D7FF]/10"
                    >
                      <div className="flex justify-between text-[#3B82F6] font-semibold">
                        <span>
                          {r.authorName ?? r.authorRole} ({r.authorRole})
                        </span>
                        <span className="text-[#C5D7FF]">
                          {new Date(r.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-white">{r.message}</p>
                    </div>
                  ))}
                </div>
              )}

              {t.status !== 'CLOSED' && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyText[t.id] ?? ''}
                    onChange={(e) =>
                      setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                    placeholder="Write a follow-up response..."
                    className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => void handleReply(t.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Reply
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </EngagementShell>
  );
}
