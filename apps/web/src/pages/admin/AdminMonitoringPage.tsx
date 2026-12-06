import type { AdminActivityLogDTO } from '@universal-ai-learning/shared';
import { Activity, AlertOctagon, History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function AdminMonitoringPage() {
  const [content, setContent] = useState<Awaited<
    ReturnType<typeof engagementApi.getAdminContentMonitoring>
  > | null>(null);
  const [auditLogs, setAuditLogs] = useState<AdminActivityLogDTO[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      engagementApi.getAdminContentMonitoring(),
      engagementApi.listAdminAuditLogs(),
    ])
      .then(([c, a]) => {
        setContent(c);
        setAuditLogs(a);
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Unable to load telemetry.'),
      );
  }, []);

  return (
    <EngagementShell
      section="admin"
      title="System Monitoring & Admin Audit Trail"
      subtitle="Inspect AI usage logs, failed document-processing jobs, and immutable administrative audit history."
    >
      {error && (
        <div className="mb-4 rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="h-4 w-4 text-[#3B82F6]" />
            Recent AI Usage Logs ({content?.aiLogs.length ?? 0})
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
            {content?.aiLogs.length ? (
              content.aiLogs.map((l) => (
                <div
                  key={l.id}
                  className="rounded-xl bg-[#071B45] p-3 flex justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {l.featureType} · {l.modelUsed ?? 'N/A'}
                    </div>
                    {l.errorMessage && (
                      <div className="text-red-300">{l.errorMessage}</div>
                    )}
                  </div>
                  <span className="text-[#3B82F6]">{l.status}</span>
                </div>
              ))
            ) : (
              <div className="text-[#C5D7FF]">No AI usage logs recorded yet.</div>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <AlertOctagon className="h-4 w-4 text-amber-400" />
            Failed Document Processing Jobs ({content?.failedJobs.length ?? 0})
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
            {content?.failedJobs.length ? (
              content.failedJobs.map((j) => (
                <div key={j.id} className="rounded-xl bg-[#071B45] p-3 space-y-1">
                  <div className="font-semibold text-white">{j.resourceTitle}</div>
                  <div className="text-red-300">{j.errorMessage ?? 'Processing error'}</div>
                </div>
              ))
            ) : (
              <div className="text-[#C5D7FF]">No failed processing jobs.</div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <History className="h-4 w-4 text-[#3B82F6]" />
          Administrative Activity Audit Log ({auditLogs.length})
        </div>
        <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl bg-[#071B45] p-3 flex flex-wrap justify-between gap-2"
            >
              <div>
                <div className="font-semibold text-white">
                  {log.action} · {log.summary}
                </div>
                <div className="text-[#C5D7FF]">
                  Actor: {log.adminEmail ?? log.adminId} · Target: {log.targetType}
                </div>
              </div>
              <span className="text-[#C5D7FF]">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </EngagementShell>
  );
}
