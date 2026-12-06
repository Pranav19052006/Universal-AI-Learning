import type {
  AdminAIProviderSettingsCardDTO,
  AdminAISettingsOverviewDTO,
  AIProviderId,
} from '@universal-ai-learning/shared';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Cpu,
  Database,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EngagementShell } from '../../components/EngagementShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi, emitAiProviderChanged } from '../../lib/aiApi';

function formatTokens(value: number): string {
  return value.toLocaleString('en-US');
}

function formatUsd(value: number): string {
  if (value === 0) return '$0.0000';
  if (value < 0.01) return `$${value.toFixed(6)}`;
  return `$${value.toFixed(4)}`;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function envVarHint(providerId: AIProviderId): string {
  if (providerId === 'gemini') return 'GEMINI_API_KEY';
  if (providerId === 'groq') return 'GROQ_API_KEY';
  return 'OPENROUTER_API_KEY';
}

function ProviderStatusBadge({
  status,
}: {
  status: AdminAIProviderSettingsCardDTO['status'];
}) {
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
      Unconfigured
    </span>
  );
}

export function AdminAISettingsPage() {
  usePageMeta(
    'Admin AI Provider Settings — VIDYA × VIGYAN',
    'Manage Google Gemini, Groq, and OpenRouter providers, free/paid model controls, budgets, and live health checks.',
  );

  const [overview, setOverview] = useState<AdminAISettingsOverviewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Editable global policy state
  const [defaultProvider, setDefaultProvider] = useState<AIProviderId>('gemini');
  const [allowPaidModels, setAllowPaidModels] = useState(false);
  const [dailyUserRequestLimit, setDailyUserRequestLimit] = useState('120');
  const [globalDailyRequestLimit, setGlobalDailyRequestLimit] = useState('500');
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState('0');
  const [monthlyBudgetUsd, setMonthlyBudgetUsd] = useState('0');
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [savingProvider, setSavingProvider] = useState<AIProviderId | null>(null);
  const [testingProvider, setTestingProvider] = useState<AIProviderId | null>(null);
  const [testNotes, setTestNotes] = useState<
    Partial<Record<AIProviderId, { ok: boolean; text: string }>>
  >({});

  const syncPolicyForm = useCallback((data: AdminAISettingsOverviewDTO) => {
    setDefaultProvider(data.defaultProvider);
    setAllowPaidModels(data.allowPaidModels);
    setDailyUserRequestLimit(String(data.dailyUserRequestLimit));
    setGlobalDailyRequestLimit(String(data.globalDailyRequestLimit));
    setDailyBudgetUsd(String(data.dailyBudgetUsd));
    setMonthlyBudgetUsd(String(data.monthlyBudgetUsd));
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      setError(null);
      const data = await aiApi.adminGetSettings();
      setOverview(data);
      syncPolicyForm(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin AI settings.');
    } finally {
      setLoading(false);
    }
  }, [syncPolicyForm]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const notifyStatusChanged = async () => {
    try {
      const status = await aiApi.getStatus();
      emitAiProviderChanged(status);
    } catch {
      // Non-critical broadcast refresh
    }
  };

  const handleSavePolicy = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setSavingPolicy(true);
      setError(null);
      setNotice(null);
      const updated = await aiApi.adminUpdateSettings({
        defaultProvider,
        allowPaidModels,
        dailyUserRequestLimit: Math.max(1, Number(dailyUserRequestLimit) || 120),
        globalDailyRequestLimit: Math.max(1, Number(globalDailyRequestLimit) || 500),
        dailyBudgetUsd: Math.max(0, Number(dailyBudgetUsd) || 0),
        monthlyBudgetUsd: Math.max(0, Number(monthlyBudgetUsd) || 0),
      });
      setOverview(updated);
      syncPolicyForm(updated);
      setNotice('Global AI provider policy and budget caps saved.');
      await notifyStatusChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save global AI policy.');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleUpdateProvider = async (
    providerId: AIProviderId,
    patch: { enabled?: boolean; defaultModel?: string; reasoningModel?: string },
    successLabel: string,
  ) => {
    try {
      setSavingProvider(providerId);
      setError(null);
      setNotice(null);
      const updated = await aiApi.adminUpdateSettings({
        providers: { [providerId]: patch },
      });
      setOverview(updated);
      syncPolicyForm(updated);
      setNotice(successLabel);
      await notifyStatusChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update provider settings.');
    } finally {
      setSavingProvider(null);
    }
  };

  const handleSetPrimaryProvider = async (providerId: AIProviderId) => {
    try {
      setSavingProvider(providerId);
      setError(null);
      setNotice(null);
      const updated = await aiApi.adminUpdateSettings({
        defaultProvider: providerId,
      });
      setOverview(updated);
      syncPolicyForm(updated);
      setNotice(`Primary AI provider set to ${providerId.toUpperCase()}.`);
      await notifyStatusChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set primary provider.');
    } finally {
      setSavingProvider(null);
    }
  };

  const handleTestProvider = async (providerId: AIProviderId, model?: string) => {
    try {
      setTestingProvider(providerId);
      setError(null);
      const { testResult, overview: updated } = await aiApi.adminTestProvider({
        provider: providerId,
        model,
      });
      setOverview(updated);
      syncPolicyForm(updated);
      setTestNotes((prev) => ({
        ...prev,
        [providerId]: {
          ok: true,
          text: `Live check OK (${testResult.modelUsed}, ${testResult.latencyMs}ms, ${
            testResult.inputTokens + testResult.outputTokens
          } tokens): "${testResult.replyPreview}"`,
        },
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Provider verification failed.';
      setTestNotes((prev) => ({
        ...prev,
        [providerId]: { ok: false, text: msg },
      }));
      await loadSettings();
    } finally {
      setTestingProvider(null);
    }
  };

  return (
    <EngagementShell
      section="admin"
      title="AI Provider Settings & Cost Controls"
      subtitle="Administer Google Gemini, Groq, and OpenRouter keys, model selections, free-tier safety locks, and daily/monthly spend caps."
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-400/40 bg-rose-950/60 px-4 py-3 text-xs text-rose-100"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-950/50 px-4 py-3 text-xs text-emerald-100 flex items-center justify-between gap-2"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-200 hover:text-white text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading && !overview ? (
        <div className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-6 text-sm text-[#C5D7FF]">
          Loading AI provider configuration and telemetry...
        </div>
      ) : !overview ? (
        <div className="rounded-2xl border border-rose-400/30 bg-[#102C5C] p-6 text-sm text-rose-200">
          Unable to display AI provider controls.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Global Telemetry KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-4">
              <div className="flex items-center justify-between text-xs text-[#C5D7FF]">
                <span>Global API Requests Today</span>
                <Activity className="h-4 w-4 text-[#93C5FD]" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-white tabular-nums">
                {formatTokens(overview.globalRequestsToday)}
              </div>
              <div className="mt-1 text-[11px] text-[#C5D7FF]/80">
                Daily cap: {formatTokens(overview.globalDailyRequestLimit)} req
              </div>
            </div>

            <div className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-4">
              <div className="flex items-center justify-between text-xs text-emerald-200">
                <span>Doubt Cache Hits Today</span>
                <Database className="h-4 w-4 text-emerald-300" />
              </div>
              <div className="mt-1.5 text-2xl font-bold text-emerald-300 tabular-nums">
                {formatTokens(overview.cacheHitsToday)}
              </div>
              <div className="mt-1 text-[11px] text-[#C5D7FF]/80">
                Zero API tokens spent
              </div>
            </div>

            <div className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-4">
              <div className="flex items-center justify-between text-xs text-[#C5D7FF]">
                <span>Estimated Spend Today</span>
                <Coins className="h-4 w-4 text-amber-300" />
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="text-2xl font-bold text-white tabular-nums">
                  {formatUsd(overview.globalSpendTodayUsd)}
                </span>
                {overview.isDailyBudgetExceeded && (
                  <span className="rounded-full bg-rose-500/20 border border-rose-400/40 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                    Exceeded
                  </span>
                )}
              </div>
              <div className="mt-1 text-[11px] text-[#C5D7FF]/80">
                Daily cap: {formatUsd(overview.dailyBudgetUsd)}
              </div>
            </div>

            <div className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-4">
              <div className="flex items-center justify-between text-xs text-[#C5D7FF]">
                <span>Estimated Spend This Month</span>
                <Coins className="h-4 w-4 text-[#F98F08]" />
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="text-2xl font-bold text-white tabular-nums">
                  {formatUsd(overview.globalSpendThisMonthUsd)}
                </span>
                {overview.isMonthlyBudgetExceeded && (
                  <span className="rounded-full bg-rose-500/20 border border-rose-400/40 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                    Exceeded
                  </span>
                )}
              </div>
              <div className="mt-1 text-[11px] text-[#C5D7FF]/80">
                Monthly cap: {formatUsd(overview.monthlyBudgetUsd)}
              </div>
            </div>
          </div>

          {/* Global Policy & Cost Safety Form */}
          <form
            onSubmit={handleSavePolicy}
            className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C5D7FF]/15 pb-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-[#F98F08]" />
                  Global Routing Policy, Request Limits &amp; Budget Caps
                </h2>
                <p className="text-xs text-[#C5D7FF]/80 mt-0.5">
                  Keys are read exclusively from backend environment variables and are never shown in UI responses.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadSettings()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-xs font-medium text-[#C5D7FF] hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <label className="space-y-1">
                <span className="block font-medium text-[#C5D7FF]">
                  Default Primary Provider
                </span>
                <select
                  aria-label="Default primary AI provider"
                  value={defaultProvider}
                  onChange={(e) => setDefaultProvider(e.target.value as AIProviderId)}
                  className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {overview.providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block font-medium text-[#C5D7FF]">
                  Per-User Daily Limit (req)
                </span>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={dailyUserRequestLimit}
                  onChange={(e) => setDailyUserRequestLimit(e.target.value)}
                  className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="block font-medium text-[#C5D7FF]">
                  Global Daily Limit (req)
                </span>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={globalDailyRequestLimit}
                  onChange={(e) => setGlobalDailyRequestLimit(e.target.value)}
                  className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="block font-medium text-[#C5D7FF]">
                  Daily Spend Cap (USD)
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={dailyBudgetUsd}
                  onChange={(e) => setDailyBudgetUsd(e.target.value)}
                  className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="block font-medium text-[#C5D7FF]">
                  Monthly Spend Cap (USD)
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={monthlyBudgetUsd}
                  onChange={(e) => setMonthlyBudgetUsd(e.target.value)}
                  className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPaidModels}
                  onChange={(e) => setAllowPaidModels(e.target.checked)}
                  className="mt-0.5 rounded border-[#C5D7FF]/30"
                />
                <div>
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    {allowPaidModels ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                    )}
                    Allow Paid / Billed Models
                    {allowPaidModels ? (
                      <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] text-amber-200">
                        Paid models permitted
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] text-emerald-200">
                        Free-only safety lock ON
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#C5D7FF]/80 mt-0.5">
                    When disabled, the central AI service strictly blocks paid models and never silently falls back to paid endpoints.
                  </div>
                </div>
              </label>

              <button
                type="submit"
                disabled={savingPolicy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F98F08] px-4 py-2 text-xs font-bold text-[#00205C] hover:bg-[#ff9f24] disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                {savingPolicy ? 'Saving...' : 'Save Global Policy'}
              </button>
            </div>
          </form>

          {/* Per-Provider Control Cards (Gemini, Groq, OpenRouter) */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            {overview.providers.map((card) => {
              const isBusy = savingProvider === card.id;
              const isTesting = testingProvider === card.id;
              const testNote = testNotes[card.id];

              return (
                <div
                  key={card.id}
                  data-testid={`admin-provider-card-${card.id}`}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                    card.selectedDefaultProvider
                      ? 'border-[#3B82F6] bg-[#102C5C] shadow-lg shadow-blue-950/40'
                      : 'border-[#C5D7FF]/20 bg-[#102C5C]/90'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-white">{card.name}</h3>
                          {card.selectedDefaultProvider && (
                            <span className="rounded-md bg-[#3B82F6]/25 border border-[#3B82F6]/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#93C5FD]">
                              Primary
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-[#C5D7FF]/80">
                          {card.configured
                            ? `API Key configured in .env (${envVarHint(card.id)})`
                            : `Key missing in .env (${envVarHint(card.id)})`}
                        </div>
                      </div>
                      <ProviderStatusBadge status={card.status} />
                    </div>

                    {/* Enable / Disable Provider Switch */}
                    <div className="flex items-center justify-between rounded-xl border border-[#C5D7FF]/15 bg-[#071B45] px-3 py-2 text-xs">
                      <span className="font-medium text-white">
                        Provider Enabled in Failover Chain
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={card.enabled}
                        disabled={isBusy}
                        onClick={() =>
                          void handleUpdateProvider(
                            card.id,
                            { enabled: !card.enabled },
                            `${card.shortName} ${!card.enabled ? 'enabled' : 'disabled'}.`,
                          )
                        }
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer disabled:opacity-60 ${
                          card.enabled
                            ? 'bg-emerald-500/25 border border-emerald-400/40 text-emerald-200'
                            : 'bg-slate-600/30 border border-slate-400/30 text-slate-300'
                        }`}
                      >
                        {card.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>

                    {/* Default & Reasoning Model Selectors */}
                    <div className="grid grid-cols-1 gap-2.5 text-xs">
                      <label className="space-y-1">
                        <span className="block text-[11px] font-medium text-[#C5D7FF]">
                          Default Fast Model
                        </span>
                        <select
                          aria-label={`${card.shortName} default model`}
                          disabled={isBusy}
                          value={card.selectedModel}
                          onChange={(e) =>
                            void handleUpdateProvider(
                              card.id,
                              { defaultModel: e.target.value },
                              `${card.shortName} default model updated.`,
                            )
                          }
                          className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none disabled:opacity-60"
                        >
                          {card.availableModels.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label} (
                              {m.isFreeTier
                                ? 'Free tier'
                                : `Paid $${m.inputCostPer1MUsd}/$${m.outputCostPer1MUsd} per 1M`}
                              )
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="block text-[11px] font-medium text-[#C5D7FF]">
                          Reasoning / Math Model
                        </span>
                        <select
                          aria-label={`${card.shortName} reasoning model`}
                          disabled={isBusy}
                          value={card.reasoningModel}
                          onChange={(e) =>
                            void handleUpdateProvider(
                              card.id,
                              { reasoningModel: e.target.value },
                              `${card.shortName} reasoning model updated.`,
                            )
                          }
                          className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none disabled:opacity-60"
                        >
                          {card.availableModels.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label} (
                              {m.isFreeTier
                                ? 'Free tier'
                                : `Paid $${m.inputCostPer1MUsd}/$${m.outputCostPer1MUsd} per 1M`}
                              )
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Usage Metrics */}
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-xl border border-[#C5D7FF]/10 bg-[#071B45]/80 p-2.5">
                        <div className="text-[#C5D7FF]/75">Requests (Today / Month)</div>
                        <div className="mt-0.5 font-bold text-white tabular-nums">
                          {formatTokens(card.requestsToday)} / {formatTokens(card.requestsThisMonth)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#C5D7FF]/10 bg-[#071B45]/80 p-2.5">
                        <div className="text-[#C5D7FF]/75">Est. Spend (Today / Month)</div>
                        <div className="mt-0.5 font-bold text-emerald-200 tabular-nums">
                          {formatUsd(card.estimatedSpendTodayUsd)} /{' '}
                          {formatUsd(card.estimatedSpendThisMonthUsd)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#C5D7FF]/10 bg-[#071B45]/80 p-2.5">
                        <div className="text-[#C5D7FF]/75">Input Tokens Today</div>
                        <div className="mt-0.5 font-bold text-white tabular-nums">
                          {formatTokens(card.inputTokensToday)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#C5D7FF]/10 bg-[#071B45]/80 p-2.5">
                        <div className="text-[#C5D7FF]/75">Output Tokens Today</div>
                        <div className="mt-0.5 font-bold text-white tabular-nums">
                          {formatTokens(card.outputTokensToday)}
                        </div>
                      </div>
                    </div>

                    {/* Timestamps + Quota + Error Status */}
                    <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#071B45]/80 p-3 text-[11px] space-y-1.5">
                      <div className="flex justify-between gap-2 text-[#C5D7FF]">
                        <span className="text-[#C5D7FF]/75">Last success:</span>
                        <span className="text-white font-medium text-right">
                          {formatTimestamp(card.lastSuccessfulAt)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 text-[#C5D7FF]">
                        <span className="text-[#C5D7FF]/75">Last checked:</span>
                        <span className="text-white font-medium text-right">
                          {formatTimestamp(card.lastCheckedAt)}
                        </span>
                      </div>
                      <div
                        className={`mt-1.5 rounded-lg border px-2.5 py-1.5 ${
                          card.quotaStatus.isQuotaExhausted
                            ? 'border-rose-400/35 bg-rose-500/15 text-rose-100'
                            : 'border-[#C5D7FF]/15 bg-[#102C5C]/70 text-[#C5D7FF]'
                        }`}
                      >
                        <div className="font-semibold text-white">Quota Status</div>
                        <div className="mt-0.5">{card.quotaStatus.summary}</div>
                      </div>
                      {card.errorMessage && (
                        <div className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-2.5 py-1.5 text-rose-100">
                          Last error: {card.errorMessage}
                        </div>
                      )}
                    </div>

                    {testNote && (
                      <div
                        className={`rounded-xl border px-3 py-2 text-[11px] ${
                          testNote.ok
                            ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
                            : 'border-rose-400/35 bg-rose-500/15 text-rose-100'
                        }`}
                      >
                        {testNote.text}
                      </div>
                    )}
                  </div>

                  {/* Card Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isTesting}
                      onClick={() => void handleTestProvider(card.id, card.selectedModel)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60 cursor-pointer"
                    >
                      <Zap className="h-3.5 w-3.5 text-amber-300" />
                      {isTesting ? 'Testing...' : 'Test Connection'}
                    </button>
                    {!card.selectedDefaultProvider && (
                      <button
                        type="button"
                        disabled={isBusy || !card.enabled}
                        onClick={() => void handleSetPrimaryProvider(card.id)}
                        className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white disabled:opacity-50 cursor-pointer"
                      >
                        Set Primary
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </EngagementShell>
  );
}
