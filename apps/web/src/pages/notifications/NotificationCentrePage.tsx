import type {
  AnnouncementDTO,
  NotificationCategoryCode,
  NotificationDTO,
} from '@universal-ai-learning/shared';
import { Bell, Check, CheckCheck, Megaphone, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EngagementShell } from '../../components/EngagementShell';
import { MathText } from '../../components/MathText';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

const FILTER_CATEGORIES: Array<{ value: '' | NotificationCategoryCode; label: string }> = [
  { value: '', label: 'All Categories' },
  { value: 'STUDY_REMINDER', label: 'Study Reminders' },
  { value: 'REVISION_REMINDER', label: 'Revisions' },
  { value: 'MISSED_TASK', label: 'Missed Tasks' },
  { value: 'EXAM_COUNTDOWN', label: 'Exam Countdown' },
  { value: 'MOCK_RESULT', label: 'Mock Results' },
  { value: 'WEAK_TOPIC', label: 'Weak Topics' },
  { value: 'MILESTONE', label: 'Milestones' },
  { value: 'ANNOUNCEMENT', label: 'Announcements' },
  { value: 'SECURITY_ALERT', label: 'Security Alerts' },
  { value: 'SYSTEM', label: 'System' },
];

export function NotificationCentrePage() {
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState<'' | NotificationCategoryCode>('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [notifRes, annRes] = await Promise.all([
        engagementApi.listNotifications({
          category: category || undefined,
          unreadOnly,
        }),
        engagementApi.listPublishedAnnouncements(),
      ]);
      setItems(notifRes.items);
      setUnreadCount(notifRes.unreadCount);
      setAnnouncements(annRes.slice(0, 3));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load notifications.',
      );
    } finally {
      setLoading(false);
    }
  }, [category, unreadOnly]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleMarkRead(id: string) {
    try {
      await engagementApi.markAsRead(id);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed.');
    }
  }

  async function handleMarkAllRead() {
    try {
      await engagementApi.markAllAsRead();
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed.');
    }
  }

  async function handleDelete(id: string) {
    try {
      await engagementApi.deleteNotification(id);
      setConfirmDeleteId(null);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Delete failed.');
    }
  }

  return (
    <EngagementShell
      section="notifications"
      title="Notification Centre"
      subtitle="Unified alerts across study reminders, spaced revisions, exams, achievements, security, and announcements."
    >
      <div className="space-y-6">
        {announcements.length > 0 && (
          <div className="rounded-2xl border border-[#3B82F6]/40 bg-[#102C5C] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
              <Megaphone className="h-4 w-4" />
              Latest Official Announcements
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl bg-[#071B45] p-4 border border-[#C5D7FF]/15"
                >
                  <div className="text-[11px] font-bold text-[#3B82F6]">
                    {a.priority} · {a.targetAudience}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-white">
                    <MathText text={a.title} inline />
                  </div>
                  <div className="mt-1 text-xs text-[#C5D7FF] line-clamp-3">
                    <MathText text={a.body} inline />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter notifications by category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as '' | NotificationCategoryCode)
              }
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              {FILTER_CATEGORIES.map((c) => (
                <option key={c.value || 'ALL'} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-sm text-[#C5D7FF] cursor-pointer">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="rounded"
              />
              Unread only ({unreadCount})
            </label>
          </div>

          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs sm:text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-400/40 bg-red-950/40 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-8 text-center text-sm text-[#C5D7FF]">
            Loading notifications...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-8 text-center space-y-2">
            <Bell className="h-8 w-8 text-[#3B82F6] mx-auto" />
            <div className="text-base font-semibold text-white">No Notifications Match</div>
            <p className="text-sm text-[#C5D7FF]">
              Configure your smart reminders or study goals to receive timely alerts.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 sm:p-5 transition ${
                  item.isRead
                    ? 'bg-[#102C5C]/70 border-[#C5D7FF]/15'
                    : 'bg-[#102C5C] border-[#3B82F6]/60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 flex-1 min-w-[220px]">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#071B45] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#3B82F6] border border-[#3B82F6]/30">
                        {item.category.replace(/_/g, ' ')}
                      </span>
                      {!item.isRead && (
                        <span className="rounded-full bg-[#3B82F6] px-2 py-0.5 text-[10px] font-semibold text-white">
                          NEW
                        </span>
                      )}
                      <span className="text-xs text-[#C5D7FF]">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-white">
                      <MathText text={item.title} inline />
                    </h2>
                    <div className="text-sm text-[#C5D7FF]">
                      <MathText text={item.body} />
                    </div>
                    {item.deepLink && (
                      <Link
                        to={item.deepLink}
                        className="inline-block pt-1 text-xs font-semibold text-[#3B82F6] hover:underline"
                      >
                        Open related page →
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(item.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-xs font-medium text-white hover:border-[#3B82F6] cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5 text-[#3B82F6]" />
                        Mark Read
                      </button>
                    )}
                    {confirmDeleteId === item.id ? (
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Delete notification ${item.title}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-400/30 bg-[#071B45] px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </EngagementShell>
  );
}
