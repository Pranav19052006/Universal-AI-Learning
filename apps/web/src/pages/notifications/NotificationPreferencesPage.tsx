import type {
  NotificationCategoryCode,
  NotificationDeviceDTO,
  NotificationPreferenceDTO,
  PushConfigurationStatusDTO,
} from '@universal-ai-learning/shared';
import { BellRing, Save, Smartphone, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

const CATEGORY_OPTIONS: Array<{ code: NotificationCategoryCode; label: string }> = [
  { code: 'STUDY_REMINDER', label: 'Study Reminders' },
  { code: 'DAILY_TARGET', label: 'Daily Study Targets' },
  { code: 'MISSED_TASK', label: 'Missed Study Tasks' },
  { code: 'REVISION_REMINDER', label: 'Revision Due Reminders' },
  { code: 'EXAM_COUNTDOWN', label: 'Examination Countdown' },
  { code: 'UPCOMING_DEADLINE', label: 'Upcoming Deadlines' },
  { code: 'MOCK_RESULT', label: 'Mock-Test Results' },
  { code: 'WEAK_TOPIC', label: 'Weak-Topic Recommendations' },
  { code: 'MILESTONE', label: 'Learning Milestones' },
  { code: 'CAREER_RECOMMENDATION', label: 'Career Recommendations' },
  { code: 'ANNOUNCEMENT', label: 'Platform Announcements' },
];

export function NotificationPreferencesPage() {
  const [pref, setPref] = useState<NotificationPreferenceDTO | null>(null);
  const [pushStatus, setPushStatus] = useState<PushConfigurationStatusDTO | null>(null);
  const [devices, setDevices] = useState<NotificationDeviceDTO[]>([]);
  const [webPermission, setWebPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const [tokenInput, setTokenInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [p, status, devs] = await Promise.all([
        engagementApi.getPreferences(),
        engagementApi.getPushStatus(),
        engagementApi.listDevices(),
      ]);
      setPref(p);
      setPushStatus(status);
      setDevices(devs);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load notification preferences.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function toggleCategory(code: NotificationCategoryCode) {
    if (!pref) return;
    const exists = pref.enabledCategories.includes(code);
    const next = exists
      ? pref.enabledCategories.filter((c) => c !== code)
      : [...pref.enabledCategories, code];
    setPref({ ...pref, enabledCategories: next });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!pref) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const updated = await engagementApi.updatePreferences({
        preferredReminderTime: pref.preferredReminderTime,
        timezone: pref.timezone,
        quietHoursStart: pref.quietHoursStart || null,
        quietHoursEnd: pref.quietHoursEnd || null,
        emailEnabled: pref.emailEnabled,
        pushEnabled: pref.pushEnabled,
        inAppEnabled: pref.inAppEnabled,
        weeklyReportEnabled: pref.weeklyReportEnabled,
        reminderFrequency: pref.reminderFrequency,
        enabledCategories: pref.enabledCategories,
      });
      setPref(updated);
      setMessage('Notification preferences saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestBrowserPermission() {
    if (typeof Notification === 'undefined') {
      setWebPermission('unsupported');
      return;
    }
    if (Notification.permission === 'denied') {
      setError(
        'Browser notification permission was denied earlier. Enable it in browser site settings if needed.',
      );
      return;
    }
    const result = await Notification.requestPermission();
    setWebPermission(result);
  }

  async function handleRegisterDevice(e: React.FormEvent) {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setError(null);
    try {
      await engagementApi.registerDevice({
        platform: 'WEB',
        deviceToken: tokenInput.trim(),
        deviceName: navigator.userAgent.slice(0, 60),
      });
      setTokenInput('');
      setMessage('Push device token registered.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to register device.');
    }
  }

  async function handleRemoveDevice(id: string) {
    try {
      await engagementApi.removeDevice(id);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove device.');
    }
  }

  return (
    <EngagementShell
      section="notifications"
      title="Notification Preferences & Push Setup"
      subtitle="Configure quiet hours, timezone, channel delivery, and Firebase Cloud Messaging device registration."
    >
      {loading || !pref ? (
        <div className="rounded-2xl bg-[#102C5C] p-8 text-sm text-[#C5D7FF]">
          Loading preferences...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSave}
            className="lg:col-span-2 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 space-y-5"
          >
            {message && (
              <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/40 p-3 text-sm text-emerald-200">
                {message}
              </div>
            )}
            {error && (
              <div className="rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[#C5D7FF]">Preferred Reminder Time</span>
                <input
                  type="time"
                  value={pref.preferredReminderTime}
                  onChange={(e) =>
                    setPref({ ...pref, preferredReminderTime: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
                />
              </label>

              <label className="block text-sm">
                <span className="text-[#C5D7FF]">Timezone (IANA)</span>
                <input
                  type="text"
                  value={pref.timezone}
                  onChange={(e) => setPref({ ...pref, timezone: e.target.value })}
                  placeholder="Asia/Kolkata"
                  className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
                />
              </label>

              <label className="block text-sm">
                <span className="text-[#C5D7FF]">Quiet Hours Start</span>
                <input
                  type="time"
                  value={pref.quietHoursStart ?? ''}
                  onChange={(e) =>
                    setPref({ ...pref, quietHoursStart: e.target.value || null })
                  }
                  className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
                />
              </label>

              <label className="block text-sm">
                <span className="text-[#C5D7FF]">Quiet Hours End</span>
                <input
                  type="time"
                  value={pref.quietHoursEnd ?? ''}
                  onChange={(e) =>
                    setPref({ ...pref, quietHoursEnd: e.target.value || null })
                  }
                  className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-[#C5D7FF]/15">
              <label className="flex items-center justify-between rounded-xl bg-[#071B45] p-3 text-sm">
                <span>In-App Notifications</span>
                <input
                  type="checkbox"
                  checked={pref.inAppEnabled}
                  onChange={(e) =>
                    setPref({ ...pref, inAppEnabled: e.target.checked })
                  }
                />
              </label>
              <label className="flex items-center justify-between rounded-xl bg-[#071B45] p-3 text-sm">
                <span>Push Notifications (FCM)</span>
                <input
                  type="checkbox"
                  checked={pref.pushEnabled}
                  onChange={(e) =>
                    setPref({ ...pref, pushEnabled: e.target.checked })
                  }
                />
              </label>
              <label className="flex items-center justify-between rounded-xl bg-[#071B45] p-3 text-sm">
                <span>Email Notifications</span>
                <input
                  type="checkbox"
                  checked={pref.emailEnabled}
                  onChange={(e) =>
                    setPref({ ...pref, emailEnabled: e.target.checked })
                  }
                />
              </label>
              <label className="flex items-center justify-between rounded-xl bg-[#071B45] p-3 text-sm">
                <span>Weekly Progress Reports</span>
                <input
                  type="checkbox"
                  checked={pref.weeklyReportEnabled}
                  onChange={(e) =>
                    setPref({ ...pref, weeklyReportEnabled: e.target.checked })
                  }
                />
              </label>
            </div>

            <div>
              <div className="text-sm font-semibold text-white mb-2">
                Subscribed Notification Categories
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {CATEGORY_OPTIONS.map((c) => (
                  <label
                    key={c.code}
                    className="flex items-center gap-2 rounded-xl bg-[#071B45] px-3 py-2 text-xs text-[#C5D7FF] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={pref.enabledCategories.includes(c.code)}
                      onChange={() => toggleCategory(c.code)}
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>

          <div className="space-y-4">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <BellRing className="h-4 w-4 text-[#3B82F6]" />
                External Provider Status
              </div>
              <div className="text-xs text-[#C5D7FF] space-y-1.5">
                <div>
                  Firebase FCM Push:{' '}
                  <strong className="text-white">
                    {pushStatus?.firebaseConfigured ? 'Configured (FCM v1)' : 'Not Configured'}
                  </strong>
                </div>
                {!pushStatus?.firebaseConfigured && pushStatus?.missingEnvKeys && (
                  <div className="text-[11px] text-amber-200">
                    Missing server env: {pushStatus.missingEnvKeys.join(', ')}
                  </div>
                )}
                <div>
                  SMTP Email Delivery:{' '}
                  <strong className="text-white">
                    {pushStatus?.emailConfigured ? 'Configured (SMTP)' : 'Not Configured'}
                  </strong>
                </div>
                <div>
                  Browser Push Permission:{' '}
                  <strong className="text-white">{webPermission}</strong>
                </div>
              </div>
              {webPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => void handleRequestBrowserPermission()}
                  className="w-full rounded-xl border border-[#3B82F6]/60 bg-[#071B45] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Request Browser Notification Permission
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Smartphone className="h-4 w-4 text-[#3B82F6]" />
                Registered Push Devices ({devices.length})
              </div>
              <form onSubmit={handleRegisterDevice} className="space-y-2">
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Paste Web/FCM device registration token"
                  className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#3B82F6] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Register Web Push Token
                </button>
              </form>
              <div className="space-y-2">
                {devices.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl bg-[#071B45] p-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {d.platform} · {d.isActive ? 'Active' : 'Inactive'}
                      </div>
                      <div className="text-[#C5D7FF]">{d.deviceTokenMasked}</div>
                    </div>
                    {d.isActive && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveDevice(d.id)}
                        className="text-red-300 hover:text-red-200 cursor-pointer"
                        aria-label="Invalidate device token"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </EngagementShell>
  );
}
