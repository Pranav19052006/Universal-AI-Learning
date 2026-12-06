import type { AdminStudentSummaryDTO } from '@universal-ai-learning/shared';
import { Search, ShieldAlert, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

export function AdminStudentsPage() {
  const [students, setStudents] = useState<AdminStudentSummaryDTO[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pendingAction, setPendingAction] = useState<{
    student: AdminStudentSummaryDTO;
    nextStatus: 'ACTIVE' | 'SUSPENDED';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await engagementApi.listAdminStudents({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      });
      setStudents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load students.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  async function confirmStatusChange(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingAction) return;
    setError(null);
    try {
      await engagementApi.updateAdminStudentStatus(pendingAction.student.id, {
        status: pendingAction.nextStatus,
        reason,
        confirmAction: true,
      });
      setPendingAction(null);
      setReason('');
      await loadStudents();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Status update failed.');
    }
  }

  return (
    <EngagementShell
      section="admin"
      title="Student & Account Management"
      subtitle="Search accounts, review safe platform activity counts, and activate or suspend access with mandatory audit reasons."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="h-4 w-4 text-[#C5D7FF] absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by full name, email, or mobile..."
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 pl-9 pr-3 py-2 text-sm text-white"
            />
          </div>
          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING">Pending</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        {error && (
          <div className="rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {pendingAction && (
          <form
            onSubmit={confirmStatusChange}
            className="rounded-2xl bg-[#102C5C] border border-amber-400/60 p-5 space-y-3"
          >
            <div className="text-sm font-bold text-white">
              Confirm Account Status Change: {pendingAction.student.email} →{' '}
              {pendingAction.nextStatus}
            </div>
            <input
              type="text"
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Audit log reason (required)..."
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm &amp; Log Action
              </button>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="rounded-xl border border-[#C5D7FF]/25 px-4 py-2 text-xs text-[#C5D7FF] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="rounded-2xl bg-[#102C5C] p-6 text-sm text-[#C5D7FF]">
            Loading students...
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#C5D7FF]/15 text-[#C5D7FF]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role / Category</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C5D7FF]/10">
                {students.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">
                        {s.fullName ?? 'Unnamed Learner'}
                      </div>
                      <div className="text-[#C5D7FF]">{s.email ?? s.mobileNumber}</div>
                    </td>
                    <td className="px-4 py-3 text-[#C5D7FF]">
                      {s.role} · {s.learnerCategory ?? 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-[#C5D7FF]">
                      {s.activityCounts.resources} docs · {s.activityCounts.testAttempts}{' '}
                      mocks · {s.activityCounts.studySessions} sessions
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          s.status === 'ACTIVE'
                            ? 'bg-emerald-950 text-emerald-300'
                            : s.status === 'SUSPENDED'
                              ? 'bg-red-950 text-red-300'
                              : 'bg-amber-950 text-amber-300'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {s.status === 'SUSPENDED' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({ student: s, nextStatus: 'ACTIVE' })
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white cursor-pointer"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Activate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({ student: s, nextStatus: 'SUSPENDED' })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-red-400/40 bg-[#071B45] px-3 py-1.5 text-red-300 cursor-pointer"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Suspend
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </EngagementShell>
  );
}
