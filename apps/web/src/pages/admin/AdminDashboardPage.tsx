import type { AdminOverviewDTO } from '@universal-ai-learning/shared';
import {
  Activity,
  AlertTriangle,
  Database,
  FileWarning,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function AdminDashboardPage() {
  const [overview, setOverview] = useState<AdminOverviewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    engagementApi
      .getAdminOverview()
      .then(setOverview)
      .catch((err) =>
        setError(
          err instanceof ApiError ? err.message : 'Unable to load admin overview.',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  const t = overview?.totals;

  return (
    <EngagementShell
      section="admin"
      title="Administration Platform Overview"
      subtitle="Role-restricted operational KPIs, delivery provider health, moderation queues, and system error tracking."
    >
      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading || !overview || !t ? (
        <div className="rounded-2xl bg-[#102C5C] p-8 text-sm text-[#C5D7FF]">
          Loading platform metrics...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <div className="flex items-center gap-2 text-xs text-[#C5D7FF]">
                <Users className="h-4 w-4 text-[#3B82F6]" />
                Registered Accounts
              </div>
              <div className="mt-2 text-2xl font-bold text-white">{t.totalUsers}</div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                {t.activeUsers} active · {t.suspendedUsers} suspended
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <div className="flex items-center gap-2 text-xs text-[#C5D7FF]">
                <Database className="h-4 w-4 text-[#3B82F6]" />
                Resources &amp; Storage
              </div>
              <div className="mt-2 text-2xl font-bold text-white">
                {t.totalResources}
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                {(t.storageUsedBytes / (1024 * 1024)).toFixed(2)} MB stored ·{' '}
                {t.failedProcessingJobs} failed jobs
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <div className="flex items-center gap-2 text-xs text-[#C5D7FF]">
                <Activity className="h-4 w-4 text-[#3B82F6]" />
                AI &amp; Question Moderation
              </div>
              <div className="mt-2 text-2xl font-bold text-white">
                {t.pendingQuestionReviews} Pending
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                {t.totalQuestions} questions · {t.aiRequestsCount} AI calls (
                {t.aiFailedCount} errors)
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5">
              <div className="flex items-center gap-2 text-xs text-[#C5D7FF]">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Support &amp; Security
              </div>
              <div className="mt-2 text-2xl font-bold text-white">
                {t.openSupportTickets} Open Tickets
              </div>
              <div className="mt-1 text-xs text-[#C5D7FF]">
                {t.unreadAuditFailures} failed audit events
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-[#3B82F6]" />
                External Delivery &amp; Scheduler Configuration
              </div>
              <div className="space-y-2 text-xs text-[#C5D7FF]">
                <div>
                  Firebase Cloud Messaging (FCM):{' '}
                  <strong className="text-white">
                    {overview.providerStatus.firebaseConfigured
                      ? 'Configured'
                      : 'Not Configured'}
                  </strong>
                </div>
                {!overview.providerStatus.firebaseConfigured && (
                  <div className="text-amber-200">
                    Missing keys: {overview.providerStatus.missingEnvKeys.join(', ')}
                  </div>
                )}
                <div>
                  SMTP Email Provider:{' '}
                  <strong className="text-white">
                    {overview.providerStatus.emailConfigured
                      ? 'Configured'
                      : 'Not Configured (dev console only)'}
                  </strong>
                </div>
                <div>
                  Reminder Scheduler:{' '}
                  <strong className="text-white">
                    {overview.providerStatus.schedulerActive ? 'Running' : 'Manual / Stopped'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FileWarning className="h-4 w-4 text-amber-400" />
                Recent Audit &amp; Delivery Failures
              </div>
              {overview.recentAuditErrors.length === 0 &&
              overview.recentFailedDeliveries.length === 0 ? (
                <div className="text-xs text-[#C5D7FF]">No recent errors recorded.</div>
              ) : (
                <div className="space-y-2 text-xs">
                  {overview.recentAuditErrors.slice(0, 4).map((e) => (
                    <div
                      key={e.id}
                      className="rounded-xl bg-[#071B45] p-2.5 flex justify-between"
                    >
                      <span className="text-white">
                        {e.action} ({e.resourceType})
                      </span>
                      <span className="text-red-300">{e.status}</span>
                    </div>
                  ))}
                  {overview.recentFailedDeliveries.slice(0, 4).map((d) => (
                    <div key={d.id} className="rounded-xl bg-[#071B45] p-2.5">
                      <div className="text-white font-semibold">
                        {d.channel} · {d.status}
                      </div>
                      {d.lastError && (
                        <div className="text-[#C5D7FF] truncate">{d.lastError}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </EngagementShell>
  );
}
