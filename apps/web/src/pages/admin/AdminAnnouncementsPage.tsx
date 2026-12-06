import type { AnnouncementDTO } from '@universal-ai-learning/shared';
import { Megaphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function AdminAnnouncementsPage() {
  const [items, setItems] = useState<AnnouncementDTO[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetAudience, setTargetAudience] = useState<'ALL' | 'STUDENTS' | 'EDUCATORS'>('ALL');
  const [priority, setPriority] = useState<'NORMAL' | 'IMPORTANT' | 'URGENT'>('NORMAL');
  const [publishNow, setPublishNow] = useState(true);
  const [sendPush, setSendPush] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAnnouncements() {
    setError(null);
    try {
      const list = await engagementApi.listAdminAnnouncements();
      setItems(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load announcements.');
    }
  }

  useEffect(() => {
    void loadAnnouncements();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setError(null);
    try {
      const res = await engagementApi.createAdminAnnouncement({
        title,
        body,
        targetAudience,
        priority,
        publishNow,
        sendPush,
        sendEmail,
      });
      setTitle('');
      setBody('');
      setBanner(
        publishNow
          ? `Announcement published and delivered to ${res.dispatchedCount} user notification inbox(es).`
          : 'Announcement saved as draft.',
      );
      await loadAnnouncements();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create announcement.');
    }
  }

  return (
    <EngagementShell
      section="admin"
      title="Announcement Management"
      subtitle="Publish official platform announcements and deliver them across permitted student notification channels."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Megaphone className="h-4 w-4 text-[#3B82F6]" />
            Create Announcement
          </div>

          <input
            type="text"
            required
            minLength={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement Headline"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
          />

          <textarea
            required
            minLength={5}
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Announcement details..."
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
          />

          <div className="grid grid-cols-2 gap-3">
            <select
              value={targetAudience}
              onChange={(e) =>
                setTargetAudience(e.target.value as 'ALL' | 'STUDENTS' | 'EDUCATORS')
              }
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
            >
              <option value="ALL">All Active Users</option>
              <option value="STUDENTS">Students Only</option>
              <option value="EDUCATORS">Educators Only</option>
            </select>
            <select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as 'NORMAL' | 'IMPORTANT' | 'URGENT')
              }
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
            >
              <option value="NORMAL">Normal</option>
              <option value="IMPORTANT">Important</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          <div className="space-y-2 text-xs text-[#C5D7FF]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
              />
              Publish immediately
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={sendPush}
                onChange={(e) => setSendPush(e.target.checked)}
              />
              Attempt FCM push if configured
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
              />
              Attempt SMTP email if configured
            </label>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            {publishNow ? 'Publish Announcement' : 'Save Draft'}
          </button>
        </form>

        <div className="lg:col-span-2 space-y-3">
          {banner && (
            <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/40 p-3 text-sm text-emerald-200">
              {banner}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
              {error}
            </div>
          )}

          {items.map((a) => (
            <div
              key={a.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#3B82F6]">
                  {a.priority} · {a.targetAudience}
                </span>
                <span className="text-[#C5D7FF]">
                  {a.isPublished ? 'Published' : 'Draft'} ·{' '}
                  {new Date(a.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="text-base font-semibold text-white">{a.title}</div>
              <p className="text-xs text-[#C5D7FF]">{a.body}</p>
            </div>
          ))}
        </div>
      </div>
    </EngagementShell>
  );
}
