import type {
  SupportTicketDTO,
  SupportTicketStatus,
} from '@universal-ai-learning/shared';
import { Send, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

const STATUSES: SupportTicketStatus[] = [
  'OPEN',
  'IN_PROGRESS',
  'WAITING_FOR_STUDENT',
  'RESOLVED',
  'CLOSED',
];

export function AdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicketDTO[]>([]);
  const [filterStatus, setFilterStatus] = useState<'' | SupportTicketStatus>('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [internalOnly, setInternalOnly] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setError(null);
    try {
      const list = await engagementApi.listAdminSupportTickets(
        filterStatus || undefined,
      );
      setTickets(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load support queue.');
    }
  }, [filterStatus]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function handleReply(ticketId: string) {
    const message = (replyText[ticketId] ?? '').trim();
    if (message.length < 2) return;
    try {
      await engagementApi.replyAdminSupportTicket(ticketId, {
        message,
        isInternalNote: Boolean(internalOnly[ticketId]),
      });
      setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
      await loadTickets();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Reply failed.');
    }
  }

  async function handleStatusChange(ticketId: string, status: SupportTicketStatus) {
    try {
      await engagementApi.updateAdminTicketStatus(ticketId, status);
      await loadTickets();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Status change failed.');
    }
  }

  return (
    <EngagementShell
      section="admin"
      title="Admin Support Ticket Management"
      subtitle="Respond to student support issues, add internal notes, and transition ticket resolution states."
    >
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
        <Ticket className="h-4 w-4 text-[#3B82F6]" />
        <select
          aria-label="Filter support tickets by status"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as '' | SupportTicketStatus)}
          className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
        >
          <option value="">All Ticket Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {tickets.map((t) => (
          <div
            key={t.id}
            className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#3B82F6]">
                  {t.ticketNumber} · {t.category} ·{' '}
                  {t.studentName ?? t.studentEmail ?? t.userId}
                </div>
                <div className="text-base font-semibold text-white">{t.subject}</div>
                <p className="mt-1 text-xs text-[#C5D7FF]">{t.description}</p>
              </div>

              <select
                aria-label={`Status for ticket ${t.ticketNumber}`}
                value={t.status}
                onChange={(e) =>
                  void handleStatusChange(t.id, e.target.value as SupportTicketStatus)
                }
                className="rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-1.5 text-xs font-semibold text-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            {t.responses.length > 0 && (
              <div className="space-y-2 border-t border-[#C5D7FF]/15 pt-3 text-xs">
                {t.responses.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-xl p-2.5 ${
                      r.isInternalNote
                        ? 'bg-amber-950/40 border border-amber-400/30'
                        : 'bg-[#071B45]'
                    }`}
                  >
                    <div className="font-semibold text-[#3B82F6]">
                      {r.authorName ?? r.authorRole} ({r.authorRole})
                      {r.isInternalNote ? ' · INTERNAL NOTE' : ''}
                    </div>
                    <div className="text-white mt-0.5">{r.message}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={replyText[t.id] ?? ''}
                onChange={(e) =>
                  setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))
                }
                placeholder="Write admin response or internal note..."
                className="flex-1 min-w-[200px] rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-[#C5D7FF]">
                <input
                  type="checkbox"
                  checked={Boolean(internalOnly[t.id])}
                  onChange={(e) =>
                    setInternalOnly((prev) => ({ ...prev, [t.id]: e.target.checked }))
                  }
                />
                Internal Note
              </label>
              <button
                type="button"
                onClick={() => void handleReply(t.id)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </div>
          </div>
        ))}
      </div>
    </EngagementShell>
  );
}
