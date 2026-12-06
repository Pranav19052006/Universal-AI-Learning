import type {
  AdminOverviewDTO,
  NotificationCategoryCode,
} from '@universal-ai-learning/shared';
import { Bell, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function AdminNotificationsPage() {
  const [overview, setOverview] = useState<AdminOverviewDTO | null>(null);
  const [category, setCategory] = useState<NotificationCategoryCode>('ANNOUNCEMENT');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sendPush, setSendPush] = useState(true);
  const [sendEmail, setSendEmail] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadStatus() {
    try {
      const res = await engagementApi.getAdminOverview();
      setOverview(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load delivery logs.',
      );
    }
  }

  useEffect(() => {
    void loadStatus();
  }, []);

  async function handleBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmed) {
      setError('Confirm broadcast authorization before dispatching notifications.');
      return;
    }
    setError(null);
    setResultMsg(null);
    try {
      const res = await engagementApi.broadcastNotification({
        category,
        title,
        body,
        sendPush,
        sendEmail,
        confirmAction: true,
      });
      setTitle('');
      setBody('');
      setConfirmed(false);
      setResultMsg(
        `Broadcast sent to ${res.recipientCount} users: ${res.createdNotifications} in-app notifications created, ${res.deliveryAttempts} delivery attempts logged.`,
      );
      await loadStatus();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Broadcast failed.');
    }
  }

  return (
    <EngagementShell
      section="admin"
      title="Notification Management & Delivery Ledger"
      subtitle="Dispatch permitted platform notifications respecting user opt-outs and inspect push/email failures."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleBroadcast}
          className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Bell className="h-4 w-4 text-[#3B82F6]" />
            Send Permitted Broadcast Notification
          </div>

          {resultMsg && (
            <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/40 p-3 text-xs text-emerald-200">
              {resultMsg}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as NotificationCategoryCode)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
          >
            <option value="ANNOUNCEMENT">Announcement</option>
            <option value="EXAM_COUNTDOWN">Examination Alert</option>
            <option value="SYSTEM">System Maintenance / Info</option>
            <option value="SECURITY_ALERT">Security Alert</option>
          </select>

          <input
            type="text"
            required
            minLength={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notification Title"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
          />

          <textarea
            required
            minLength={5}
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Message body..."
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
          />

          <div className="space-y-2 text-xs text-[#C5D7FF]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={sendPush}
                onChange={(e) => setSendPush(e.target.checked)}
              />
              Include Push Notification channel (if FCM configured &amp; user opted in)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
              />
              Include Email channel (if SMTP configured &amp; user opted in)
            </label>
            <label className="flex items-center gap-2 text-amber-200 font-semibold pt-1">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              Confirm dispatch to active eligible user accounts
            </label>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            <Send className="h-4 w-4" />
            Dispatch Broadcast
          </button>
        </form>

        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Delivery Failures &amp; Unconfigured Diagnostics
          </h2>
          {!overview || overview.recentFailedDeliveries.length === 0 ? (
            <div className="text-xs text-[#C5D7FF]">
              No failed or unconfigured delivery records logged.
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
              {overview.recentFailedDeliveries.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl bg-[#071B45] p-3 border border-[#C5D7FF]/15 space-y-1"
                >
                  <div className="flex justify-between font-semibold">
                    <span className="text-white">
                      {d.channel} · {d.status}
                    </span>
                    <span className="text-[#C5D7FF]">
                      Attempts: {d.attempts}/{d.maxAttempts}
                    </span>
                  </div>
                  {d.lastError && <div className="text-amber-200">{d.lastError}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </EngagementShell>
  );
}
