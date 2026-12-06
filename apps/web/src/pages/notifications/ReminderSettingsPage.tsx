import type { SmartReminderDTO } from '@universal-ai-learning/shared';
import { Clock, Play, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function ReminderSettingsPage() {
  const [reminders, setReminders] = useState<SmartReminderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [reminderType, setReminderType] = useState('CUSTOM');
  const [scheduledTime, setScheduledTime] = useState('08:00');
  const [frequency, setFrequency] = useState<'ONCE' | 'DAILY' | 'WEEKLY'>('DAILY');
  const [respectQuietHours, setRespectQuietHours] = useState(true);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadReminders() {
    setLoading(true);
    setError(null);
    try {
      const list = await engagementApi.listReminders();
      setReminders(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load reminders.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReminders();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusBanner(null);
    try {
      await engagementApi.createReminder({
        reminderType,
        title,
        message,
        scheduledTime,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
        frequency,
        respectQuietHours,
      });
      setTitle('');
      setMessage('');
      setStatusBanner('Smart reminder created.');
      await loadReminders();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create reminder.');
    }
  }

  async function handleToggle(r: SmartReminderDTO) {
    try {
      await engagementApi.updateReminder(r.id, { isEnabled: !r.isEnabled });
      await loadReminders();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed.');
    }
  }

  async function handleDelete(id: string) {
    try {
      await engagementApi.deleteReminder(id);
      await loadReminders();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Delete failed.');
    }
  }

  async function handleProcessNow() {
    setError(null);
    try {
      const res = await engagementApi.processRemindersNow();
      setStatusBanner(
        `Processed ${res.processedCount} due reminder(s): ${res.createdNotifications} delivered, ${res.skippedQuietHours} deferred for quiet hours, ${res.skippedDuplicates} duplicates prevented.`,
      );
      await loadReminders();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Reminder processing failed.');
    }
  }

  return (
    <EngagementShell
      section="notifications"
      title="Smart Reminder Settings"
      subtitle="Schedule duplicate-safe daily study, revision, countdown, and custom reminders honoring your quiet hours."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Plus className="h-4 w-4 text-[#3B82F6]" />
            Create Smart Reminder
          </div>

          <label className="block text-xs text-[#C5D7FF]">
            Reminder Category
            <select
              value={reminderType}
              onChange={(e) => setReminderType(e.target.value)}
              className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              <option value="DAILY_SCHEDULE">Daily Study Schedule</option>
              <option value="PENDING_TASK">Pending Study Tasks</option>
              <option value="MISSED_TASK">Missed Tasks Catch-up</option>
              <option value="REVISION_DUE">Revision Due Dates</option>
              <option value="OVERDUE_REVISION">Overdue Revisions</option>
              <option value="EXAM_COUNTDOWN">Examination Countdown</option>
              <option value="WEEKLY_PROGRESS">Weekly Progress Report</option>
              <option value="CUSTOM">Custom Student Reminder</option>
            </select>
          </label>

          <label className="block text-xs text-[#C5D7FF]">
            Title
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Morning Physics Revision"
              className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            />
          </label>

          <label className="block text-xs text-[#C5D7FF]">
            Message
            <textarea
              required
              minLength={3}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Review flashcards and solve 15 Electrostatics numericals."
              className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-[#C5D7FF]">
              Time
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="block text-xs text-[#C5D7FF]">
              Frequency
              <select
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as 'ONCE' | 'DAILY' | 'WEEKLY')
                }
                className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
              >
                <option value="ONCE">Once</option>
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#C5D7FF]">
            <input
              type="checkbox"
              checked={respectQuietHours}
              onChange={(e) => setRespectQuietHours(e.target.checked)}
            />
            Respect quiet hours (defer instead of interrupting)
          </label>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            Save Reminder
          </button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
            <div className="text-sm font-semibold text-white">
              Active &amp; Scheduled Reminders ({reminders.length})
            </div>
            <button
              type="button"
              onClick={() => void handleProcessNow()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#3B82F6]/60 bg-[#071B45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#15366E] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-[#3B82F6]" />
              Run Due Reminders Now
            </button>
          </div>

          {statusBanner && (
            <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/40 p-3 text-xs text-emerald-200">
              {statusBanner}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl bg-[#102C5C] p-6 text-sm text-[#C5D7FF]">
              Loading reminders...
            </div>
          ) : reminders.length === 0 ? (
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-8 text-center">
              <Clock className="h-8 w-8 text-[#3B82F6] mx-auto" />
              <div className="mt-2 text-sm font-semibold text-white">
                No Custom Reminders Yet
              </div>
              <p className="mt-1 text-xs text-[#C5D7FF]">
                Add a study or revision reminder using the form on the left.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reminders.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 flex-1 min-w-[200px]">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-[#3B82F6]">
                      <span>{r.reminderType.replace(/_/g, ' ')}</span>
                      <span>·</span>
                      <span>{r.frequency}</span>
                      <span>·</span>
                      <span>
                        {r.scheduledTime} ({r.timezone})
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white">{r.title}</div>
                    <div className="text-xs text-[#C5D7FF]">{r.message}</div>
                    {r.lastDeliveryStatus && (
                      <div className="text-[11px] text-[#C5D7FF]/80">
                        Last status: {r.lastDeliveryStatus}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggle(r)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        r.isEnabled
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#071B45] text-[#C5D7FF] border border-[#C5D7FF]/25'
                      }`}
                    >
                      {r.isEnabled ? 'Enabled' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(r.id)}
                      aria-label={`Delete reminder ${r.title}`}
                      className="rounded-xl border border-red-400/30 bg-[#071B45] p-2 text-red-300 hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </EngagementShell>
  );
}
