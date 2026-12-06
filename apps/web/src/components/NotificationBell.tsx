import type { NotificationDTO } from '@universal-ai-learning/shared';
import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { engagementApi } from '../lib/engagementApi';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const res = await engagementApi.listNotifications({ limit: 6 });
      setUnreadCount(res.unreadCount);
      setItems(res.items);
    } catch {
      // Ignore silent header poll failure
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleMarkAll() {
    try {
      await engagementApi.markAllAsRead();
      setUnreadCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void refresh();
        }}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center rounded-xl border border-white/25 bg-[#061D43] p-2 text-[#C7DCFF] hover:text-white hover:border-[#FF9418] transition cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF9418] text-[10px] font-extrabold text-[#061D43] flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent Notifications"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-[#FFFFFF] text-[#082B63] shadow-2xl z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-[#F3F6FB]">
            <span className="text-sm font-bold text-[#082B63]">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#082B63] hover:text-[#FF9418] cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5 text-[#22B573]" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {loading && items.length === 0 ? (
              <div className="p-4 text-xs text-slate-600">Loading alerts...</div>
            ) : items.length === 0 ? (
              <div className="p-4 text-xs text-slate-600">
                You are all caught up. Reminders and alerts will appear here.
              </div>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  to={item.deepLink ?? '/notifications'}
                  onClick={() => setOpen(false)}
                  className={`block px-4 py-3 hover:bg-[#F3F6FB] transition ${
                    item.isRead ? 'opacity-75' : 'bg-[#FF9418]/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#082B63]">
                      {item.category.replace(/_/g, ' ')}
                    </span>
                    {!item.isRead && (
                      <span className="h-2 w-2 rounded-full bg-[#FF9418]" />
                    )}
                  </div>
                  <div className="text-xs font-semibold text-[#082B63] mt-0.5 line-clamp-1">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                    {item.body}
                  </div>
                </Link>
              ))
            )}
          </div>

          <div className="px-4 py-2.5 bg-[#F3F6FB] border-t border-slate-100 flex items-center justify-between text-xs">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-[#082B63] font-bold hover:text-[#FF9418]"
            >
              Open Notification Centre
            </Link>
            <Link
              to="/notifications/preferences"
              onClick={() => setOpen(false)}
              className="text-slate-600 hover:text-[#082B63]"
            >
              Preferences
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
