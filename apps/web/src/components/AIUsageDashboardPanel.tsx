import type {
  AIProviderDescriptor,
  AIProviderId,
  AIUsageDashboardDTO,
  AIUsageSummaryStats,
} from '@universal-ai-learning/shared';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Cpu,
  Gauge,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AI_PROVIDER_CHANGED_EVENT, aiApi } from '../lib/aiApi';

function formatTokens(value: number): string {
  return value.toLocaleString('en-US');
}

function formatUsd(value: number): string {
  if (value === 0) return '$0.0000';
  if (value < 0.01) return `$${value.toFixed(6)}`;
  return `$${value.toFixed(4)}`;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'No successful requests yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function StatusBadge({ status }: { status: AIProviderDescriptor['connectionStatus'] }) {
  if (status === 'CONNECTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
        <CheckCircle2 className="h-3 w-3 text-emerald-300" />
        Connected
      </span>
    );
  }
  if (status === 'DISABLED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-400/35 bg-slate-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
        Disabled
      </span>
    );
  }
  if (status === 'ERROR') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
        <AlertTriangle className="h-3 w-3 text-rose-300" />
        Error
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
      <AlertTriangle className="h-3 w-3 text-amber-300" />
      Key Not Set
    </span>
  );
}

function UsageStatCard({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string;
  sublabel?: string;
}) {
  return (
    <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#071B45]/75 p-3.5">
      <div className="text-[11px] uppercase tracking-wider text-[#C5D7FF]/80">
        {label}
      </div>
      <div className="mt-1 text-lg sm:text-xl font-bold text-white tabular-nums">
        {value}
      </div>
      {sublabel && (
        <div className="mt-0.5 text-[11px] text-[#C5D7FF]/75">{sublabel}</div>
      )}
    </div>
  );
}

export function AIUsageDashboardPanel() {
  const [dashboard, setDashboard] = useState<AIUsageDashboardDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState<'daily' | 'monthly' | 'allTime'>('daily');
  const [switchingProvider, setSwitchingProvider] = useState<AIProviderId | null>(null);
  const [testingProvider, setTestingProvider] = useState<AIProviderId | null>(null);
  const [selectedModels, setSelectedModels] = useState<Record<AIProviderId, string>>({
    gemini: '',
    groq: '',
    openrouter: '',
  });
  const [testMessages, setTestMessages] = useState<
    Partial<Record<AIProviderId, { ok: boolean; text: string }>>
  >({});

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const data = await aiApi.getUsageDashboard();
      setDashboard(data);
      setSelectedModels((prev) => {
        const next = { ...prev };
        for (const p of data.providers) {
          if (p.id === data.activeProvider) {
            next[p.id] = data.activeModel;
          } else if (!next[p.id]) {
            next[p.id] = p.defaultModel;
          }
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load AI usage dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    const onProviderChanged = () => {
      void loadDashboard();
    };
    window.addEventListener(AI_PROVIDER_CHANGED_EVENT, onProviderChanged);
    return () => {
      window.removeEventListener(AI_PROVIDER_CHANGED_EVENT, onProviderChanged);
    };
  }, [loadDashboard]);

  const handleActivateProvider = async (providerId: AIProviderId, modelId?: string) => {
    try {
      setSwitchingProvider(providerId);
      setError(null);
      await aiApi.updatePreferences({
        provider: providerId,
        model: modelId || selectedModels[providerId] || undefined,
      });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update AI provider.');
    } finally {
      setSwitchingProvider(null);
    }
  };

  const handleTestConnection = async (providerId: AIProviderId) => {
    try {
      setTestingProvider(providerId);
      const model = selectedModels[providerId] || undefined;
      const result = await aiApi.testProvider({ provider: providerId, model });
      setTestMessages((prev) => ({
        ...prev,
        [providerId]: {
          ok: true,
          text: `Live check OK (${result.modelUsed}, ${result.latencyMs}ms, ${
            result.inputTokens + result.outputTokens
          } tokens): "${result.replyPreview}"`,
        },
      }));
      await loadDashboard();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Provider verification failed.';
      setTestMessages((prev) => ({
        ...prev,
        [providerId]: { ok: false, text: msg },
      }));
      await loadDashboard();
    } finally {
      setTestingProvider(null);
    }
  };

  if (loading && !dashboard) {
    return (
      <section className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-6 text-sm text-[#C5D7FF]">
        Loading Multi-AI provider status and usage telemetry...
      </section>
    );
  }

  if (!dashboard) {
    return (
      <section className="rounded-2xl border border-rose-400/30 bg-[#102C5C] p-6 text-sm text-rose-200">
        {error ?? 'Failed to load Multi-AI dashboard.'}
      </section>
    );
  }

  const activeStats: AIUsageSummaryStats = dashboard[timeframe];
  const timeframeLabel =
    timeframe === 'daily'
      ? 'Today (UTC)'
      : timeframe === 'monthly'
        ? 'This Month'
        : 'All-Time';

  return (
    <section
      aria-label="Multi-AI Provider Control and Usage Dashboard"
      className="space-y-6 rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#C5D7FF]/15 pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
            <Cpu className="h-4 w-4" />
            VIDYA × VIGYAN Multi-AI Routing & Usage Telemetry
          </div>
          <h2 className="mt-1 text-lg sm:text-xl font-bold text-white">
            AI Providers, Model Selection & Usage Dashboard
          </h2>
          <p className="mt-1 text-xs text-[#C5D7FF]">
            Choose Google Gemini, Groq, or OpenRouter for Tutor, Notes, Mind Maps,
            Flashcards, Quizzes, Mock Tests, Answer Evaluation &amp; Study Plans.
            Free-tier models run by default with automatic cross-provider failover.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-xs font-medium text-[#C5D7FF] hover:text-white transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Stats
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-100">
          {error}
        </div>
      )}

      {/* NEET Doubt Tutor Quota & Cache Telemetry */}
      <div
        data-testid="neet-quota-telemetry-strip"
        className="rounded-2xl border border-[#3B82F6]/30 bg-[#071B45] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
              NEET AI Doubt Tutor — Quota, Cache &amp; Fallback Telemetry
            </h3>
            <p className="text-[11px] text-[#C5D7FF]/75 mt-0.5">
              Repeated doubts reuse cache with zero tokens; automatic failover across Google Gemini, Groq, and OpenRouter protects against rate limits or quota exhaustion.
            </p>
          </div>
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
            Today: {formatTokens(dashboard.daily.requestsMade)} API calls
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#0B2354] p-2.5">
            <div className="text-[11px] text-[#C5D7FF]/75">Gemini Requests</div>
            <div className="mt-1 text-base font-bold text-white">
              {formatTokens(
                dashboard.neetTelemetry?.geminiRequests ??
                  dashboard.byProvider.gemini.requestsMade,
              )}
            </div>
          </div>
          <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#0B2354] p-2.5">
            <div className="text-[11px] text-[#C5D7FF]/75">Groq Requests</div>
            <div className="mt-1 text-base font-bold text-white">
              {formatTokens(
                dashboard.neetTelemetry?.groqRequests ??
                  dashboard.byProvider.groq.requestsMade,
              )}
            </div>
          </div>
          <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#0B2354] p-2.5">
            <div className="text-[11px] text-[#C5D7FF]/75">OpenRouter Requests</div>
            <div className="mt-1 text-base font-bold text-white">
              {formatTokens(
                dashboard.neetTelemetry?.openrouterRequests ??
                  dashboard.byProvider.openrouter.requestsMade,
              )}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-400/25 bg-[#0B2354] p-2.5">
            <div className="text-[11px] text-emerald-200">Cache Hits</div>
            <div className="mt-1 text-base font-bold text-emerald-300">
              {formatTokens(dashboard.neetTelemetry?.cacheHits ?? 0)}
            </div>
          </div>
          <div className="rounded-xl border border-rose-400/25 bg-[#0B2354] p-2.5">
            <div className="text-[11px] text-rose-200">API Errors / 429</div>
            <div className="mt-1 text-base font-bold text-rose-300">
              {formatTokens(
                dashboard.neetTelemetry?.totalApiErrors ??
                  dashboard.allTime.failedRequests,
              )}
              {(dashboard.neetTelemetry?.quotaExhaustedCount ?? 0) > 0
                ? ` (${dashboard.neetTelemetry?.quotaExhaustedCount} quota)`
                : ''}
            </div>
          </div>
          <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#0B2354] p-2.5">
            <div className="text-[11px] text-[#C5D7FF]/75">Daily Tokens</div>
            <div className="mt-1 text-base font-bold text-white">
              {formatTokens(dashboard.daily.totalTokens)}
            </div>
          </div>
        </div>
      </div>

      {/* Provider Selector & Connection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {dashboard.providers.map((provider) => {
          const isActive = dashboard.activeProvider === provider.id;
          const providerStats = dashboard.byProvider[provider.id];
          const chosenModel = selectedModels[provider.id] || provider.defaultModel;
          const quota = provider.officialRemainingQuota;
          const hasOfficialQuota =
            quota !== null &&
            (quota.remainingRequests != null ||
              quota.remainingTokens != null ||
              quota.freeModelRemainingRequests != null ||
              quota.remainingUsd != null);
          const testNote = testMessages[provider.id];

          return (
            <div
              key={provider.id}
              data-testid={`provider-card-${provider.id}`}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                isActive
                  ? 'border-[#3B82F6] bg-[#071B45] shadow-lg shadow-blue-950/50'
                  : 'border-[#C5D7FF]/15 bg-[#071B45]/60'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-white">{provider.name}</h3>
                      {isActive && (
                        <span className="rounded-md bg-[#3B82F6]/25 border border-[#3B82F6]/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#93C5FD]">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-[#C5D7FF]/75">
                      Requests recorded: {formatTokens(providerStats.requestsMade)} • Cost:{' '}
                      {formatUsd(providerStats.estimatedCostUsd)}
                    </div>
                  </div>
                  <StatusBadge status={provider.connectionStatus} />
                </div>

                <div>
                  <label
                    htmlFor={`model-select-${provider.id}`}
                    className="block text-[11px] font-medium text-[#C5D7FF]"
                  >
                    Model
                  </label>
                  <select
                    id={`model-select-${provider.id}`}
                    value={chosenModel}
                    onChange={(e) => {
                      const nextModel = e.target.value;
                      setSelectedModels((prev) => ({
                        ...prev,
                        [provider.id]: nextModel,
                      }));
                      if (isActive) {
                        void handleActivateProvider(provider.id, nextModel);
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-[#C5D7FF]/25 bg-[#102C5C] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {provider.models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} (
                        {m.isFreeTier
                          ? 'Free tier'
                          : `$${m.inputCostPer1MUsd}/$${m.outputCostPer1MUsd} per 1M`}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-xl border border-[#C5D7FF]/10 bg-[#102C5C]/50 p-2.5 text-[11px] space-y-1 text-[#C5D7FF]">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#C5D7FF]/75">Last success:</span>
                    <span className="text-right text-white font-medium">
                      {formatTimestamp(provider.lastSuccessfulAt)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#C5D7FF]/75">Remaining quota:</span>
                    <span className="text-right text-white font-medium">
                      {hasOfficialQuota
                        ? [
                            quota?.remainingRequests != null
                              ? `${formatTokens(quota.remainingRequests)}${
                                  quota.limitRequests != null
                                    ? `/${formatTokens(quota.limitRequests)}`
                                    : ''
                                } req`
                              : null,
                            quota?.remainingTokens != null
                              ? `${formatTokens(quota.remainingTokens)} tok`
                              : null,
                            quota?.freeModelRemainingRequests != null
                              ? `${formatTokens(quota.freeModelRemainingRequests)} free/day`
                              : null,
                            quota?.remainingUsd != null
                              ? `$${quota.remainingUsd.toFixed(2)} bal`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' • ')
                        : 'Not exposed by provider API'}
                    </span>
                  </div>
                  {provider.lastError && (
                    <div className="mt-1 rounded-lg bg-rose-500/15 px-2 py-1 text-[11px] text-rose-200">
                      Last error: {provider.lastError}
                    </div>
                  )}
                </div>

                {testNote && (
                  <div
                    className={`rounded-xl px-2.5 py-2 text-[11px] border ${
                      testNote.ok
                        ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
                        : 'border-rose-400/30 bg-rose-500/10 text-rose-100'
                    }`}
                  >
                    {testNote.text}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={!provider.enabled || switchingProvider === provider.id}
                  onClick={() => void handleActivateProvider(provider.id, chosenModel)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    isActive
                      ? 'border border-[#3B82F6]/50 bg-[#3B82F6]/20 text-[#93C5FD]'
                      : 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                  } disabled:opacity-60`}
                >
                  {switchingProvider === provider.id
                    ? 'Saving...'
                    : !provider.enabled
                      ? 'Disabled'
                      : isActive
                        ? 'Selected Active'
                        : `Use ${provider.shortName ?? provider.name.split(' ')[0]}`}
                </button>
                <button
                  type="button"
                  disabled={testingProvider === provider.id}
                  onClick={() => void handleTestConnection(provider.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#C5D7FF]/25 bg-[#102C5C] px-3 py-2 text-xs font-medium text-[#C5D7FF] hover:text-white disabled:opacity-60"
                >
                  <Zap className="h-3.5 w-3.5 text-amber-300" />
                  {testingProvider === provider.id ? 'Testing...' : 'Test'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Timeframe Toggle & Summary Metrics */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
            <Activity className="h-4 w-4 text-[#3B82F6]" />
            Usage Overview — {timeframeLabel}
          </div>
          <div className="inline-flex rounded-xl border border-[#C5D7FF]/20 bg-[#071B45] p-1 text-xs">
            {(
              [
                { id: 'daily', label: 'Daily Usage' },
                { id: 'monthly', label: 'Monthly Usage' },
                { id: 'allTime', label: 'All-Time' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTimeframe(tab.id)}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  timeframe === tab.id
                    ? 'bg-[#3B82F6] text-white'
                    : 'text-[#C5D7FF] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <UsageStatCard
            label="Requests Made"
            value={formatTokens(activeStats.requestsMade)}
            sublabel={`${activeStats.successfulRequests} OK • ${activeStats.failedRequests} failed`}
          />
          <UsageStatCard
            label="Input Tokens"
            value={formatTokens(activeStats.inputTokens)}
          />
          <UsageStatCard
            label="Output Tokens"
            value={formatTokens(activeStats.outputTokens)}
          />
          <UsageStatCard
            label="Total Tokens"
            value={formatTokens(activeStats.totalTokens)}
          />
          <UsageStatCard
            label="Estimated API Cost"
            value={formatUsd(activeStats.estimatedCostUsd)}
            sublabel="Based on configured token rates"
          />
        </div>
      </div>

      {/* Per-Provider Breakdown Table */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
          <Gauge className="h-4 w-4 text-[#93C5FD]" />
          Provider Usage Breakdown (All-Time Recorded)
        </div>
        <div className="overflow-x-auto rounded-xl border border-[#C5D7FF]/15 bg-[#071B45]/75">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#C5D7FF]/15 text-[11px] uppercase tracking-wider text-[#C5D7FF]/80">
              <tr>
                <th className="px-4 py-2.5">Provider</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Requests</th>
                <th className="px-4 py-2.5 text-right">Input Tokens</th>
                <th className="px-4 py-2.5 text-right">Output Tokens</th>
                <th className="px-4 py-2.5 text-right">Total Tokens</th>
                <th className="px-4 py-2.5 text-right">Est. Cost</th>
                <th className="px-4 py-2.5">Last Success</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C5D7FF]/10 text-[#E5EDFF]">
              {dashboard.providers.map((p) => {
                const stats = dashboard.byProvider[p.id];
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-semibold text-white">{p.name}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={p.connectionStatus} />
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatTokens(stats.requestsMade)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatTokens(stats.inputTokens)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatTokens(stats.outputTokens)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                      {formatTokens(stats.totalTokens)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-emerald-200">
                      {formatUsd(stats.estimatedCostUsd)}
                    </td>
                    <td className="px-4 py-2.5 text-[#C5D7FF]">
                      {formatTimestamp(p.lastSuccessfulAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Requests Telemetry */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
          <Coins className="h-4 w-4 text-amber-300" />
          Recent AI Requests ({dashboard.recentLogs.length})
        </div>
        {dashboard.recentLogs.length === 0 ? (
          <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#071B45]/60 p-4 text-xs text-[#C5D7FF]">
            No AI requests recorded yet for this workspace. Start a Tutor chat, Notes, Quiz,
            or Test Connection to populate live metrics.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#C5D7FF]/15 bg-[#071B45]/75">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#C5D7FF]/15 text-[11px] uppercase tracking-wider text-[#C5D7FF]/80">
                <tr>
                  <th className="px-3 py-2">Provider</th>
                  <th className="px-3 py-2">Feature</th>
                  <th className="px-3 py-2">Model</th>
                  <th className="px-3 py-2 text-right">Tokens (In / Out)</th>
                  <th className="px-3 py-2 text-right">Est. Cost</th>
                  <th className="px-3 py-2 text-right">Latency</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C5D7FF]/10 text-[#E5EDFF]">
                {dashboard.recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-3 py-2 uppercase font-semibold text-[#93C5FD]">
                      {log.provider}
                    </td>
                    <td className="px-3 py-2">{log.feature}</td>
                    <td className="px-3 py-2 font-mono text-[11px]">{log.modelUsed}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatTokens(log.inputTokens)} / {formatTokens(log.outputTokens)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatUsd(log.estimatedCostUsd)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{log.latencyMs}ms</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          log.status === 'SUCCESS'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-rose-500/20 text-rose-200'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
