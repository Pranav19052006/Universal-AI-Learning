import { AIFeatureType } from '@prisma/client';
import type {
  AIProviderId,
  AIProviderTestResultDTO,
  AdminAIProviderSettingsCardDTO,
  AdminAISettingsOverviewDTO,
  AdminUpdateAISettingsPayload,
} from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { aiRepository } from '../../repositories/ai.repository';
import { engagementRepository } from '../../repositories/engagement.repository';
import { AppError } from '../../utils/AppError';
import {
  AI_PROVIDER_CATALOG,
  AI_PROVIDER_PRIORITY_ORDER,
  getEffectivePolicySettings,
  getProviderCatalog,
  getProviderDefaultModel,
  getProviderReasoningModel,
  isModelValidForProvider,
  isProviderAvailable,
  isProviderConfigured,
  isProviderEnabled,
  resolveSystemDefaultProvider,
  syncRuntimeAISettings,
} from './aiCatalog';
import {
  PROVIDERS_BY_ID,
  getActiveExecutionTarget,
  getProviderRuntimeHealth,
  probeOpenRouterKeyQuota,
  refreshSystemAiConfigFromDb,
  resetBudgetCacheForTests,
  runLoggedAI,
} from './aiProvider';

function buildQuotaSummary(params: {
  id: AIProviderId;
  configured: boolean;
  enabled: boolean;
  isQuotaExhausted: boolean;
  lastError: string | null;
  officialQuota: ReturnType<typeof getProviderRuntimeHealth>['officialRemainingQuota'];
}): AdminAIProviderSettingsCardDTO['quotaStatus'] {
  const { id, configured, enabled, isQuotaExhausted, lastError, officialQuota } = params;

  if (!configured) {
    return {
      summary: 'API key is not configured in backend environment.',
      isQuotaExhausted: false,
      remainingRequests: null,
      limitRequests: null,
      remainingTokens: null,
      remainingUsd: null,
      resetAt: null,
      source: 'NONE',
    };
  }

  if (!enabled) {
    return {
      summary: 'Provider disabled by administrator policy.',
      isQuotaExhausted: false,
      remainingRequests: officialQuota?.remainingRequests ?? null,
      limitRequests: officialQuota?.limitRequests ?? null,
      remainingTokens: officialQuota?.remainingTokens ?? null,
      remainingUsd: officialQuota?.remainingUsd ?? null,
      resetAt: officialQuota?.resetAt ?? null,
      source: officialQuota ? (id === 'openrouter' ? 'OPENROUTER_KEY_API' : 'PROVIDER_HEADERS') : 'NONE',
    };
  }

  if (id === 'openrouter' && officialQuota) {
    const parts: string[] = [];
    if (officialQuota.freeModelRemainingRequests !== null && officialQuota.freeModelRemainingRequests !== undefined) {
      parts.push(
        `${officialQuota.freeModelRemainingRequests}${officialQuota.limitRequests ? `/${officialQuota.limitRequests}` : ''} free-model daily requests remaining`,
      );
    }
    if (officialQuota.remainingUsd !== null && officialQuota.remainingUsd !== undefined) {
      parts.push(`$${officialQuota.remainingUsd.toFixed(4)} credit remaining`);
    } else if (officialQuota.limitUsd === null) {
      parts.push('Free-tier key (no paid USD credit loaded)');
    }
    return {
      summary: parts.join(' • ') || officialQuota.sourceNote,
      isQuotaExhausted:
        isQuotaExhausted || officialQuota.freeModelRemainingRequests === 0,
      remainingRequests: officialQuota.remainingRequests ?? null,
      limitRequests: officialQuota.limitRequests ?? null,
      remainingTokens: officialQuota.remainingTokens ?? null,
      remainingUsd: officialQuota.remainingUsd ?? null,
      resetAt: officialQuota.resetAt ?? null,
      source: 'OPENROUTER_KEY_API',
    };
  }

  if (officialQuota) {
    const reqPart =
      officialQuota.remainingRequests !== null
        ? `${officialQuota.remainingRequests}${officialQuota.limitRequests ? `/${officialQuota.limitRequests}` : ''} req remaining`
        : null;
    const tokPart =
      officialQuota.remainingTokens !== null
        ? `${officialQuota.remainingTokens.toLocaleString()} tok remaining`
        : null;
    return {
      summary: [reqPart, tokPart].filter(Boolean).join(' • ') || officialQuota.sourceNote,
      isQuotaExhausted:
        isQuotaExhausted || officialQuota.remainingRequests === 0,
      remainingRequests: officialQuota.remainingRequests ?? null,
      limitRequests: officialQuota.limitRequests ?? null,
      remainingTokens: officialQuota.remainingTokens ?? null,
      remainingUsd: officialQuota.remainingUsd ?? null,
      resetAt: officialQuota.resetAt ?? null,
      source: 'PROVIDER_HEADERS',
    };
  }

  if (isQuotaExhausted) {
    return {
      summary: lastError || 'Rate limit or free-tier quota exceeded on recent call.',
      isQuotaExhausted: true,
      remainingRequests: null,
      limitRequests: null,
      remainingTokens: null,
      remainingUsd: null,
      resetAt: null,
      source: 'NONE',
    };
  }

  return {
    summary:
      id === 'gemini'
        ? 'Gemini REST API does not expose remaining quota headers; monitored live per request.'
        : 'Live rate-limit headers populate after Test Connection or student requests.',
    isQuotaExhausted: false,
    remainingRequests: null,
    limitRequests: null,
    remainingTokens: null,
    remainingUsd: null,
    resetAt: null,
    source: 'NONE',
  };
}

export class AdminAiSettingsService {
  async getOverview(): Promise<AdminAISettingsOverviewDTO> {
    await refreshSystemAiConfigFromDb();

    const [usageSummary, openRouterQuota] = await Promise.all([
      aiRepository.getGlobalUsageSummary(),
      probeOpenRouterKeyQuota(),
    ]);

    const policy = getEffectivePolicySettings();
    const defaultProvider = resolveSystemDefaultProvider();
    const catalog = getProviderCatalog();

    const providers: AdminAIProviderSettingsCardDTO[] = AI_PROVIDER_PRIORITY_ORDER.map(
      (id) => {
        const spec = catalog[id];
        const configured = isProviderConfigured(id);
        const enabled = isProviderEnabled(id);
        const runtime = getProviderRuntimeHealth(id);
        const bucket = usageSummary.byProvider[id];

        const officialQuota =
          id === 'openrouter'
            ? (openRouterQuota ?? runtime.officialRemainingQuota)
            : runtime.officialRemainingQuota;

        const errorMessage = runtime.lastError ?? bucket.lastErrorMessage ?? null;
        const status: AdminAIProviderSettingsCardDTO['status'] = !configured
          ? 'UNCONFIGURED'
          : !enabled
            ? 'DISABLED'
            : runtime.lastError
              ? 'ERROR'
              : 'CONNECTED';

        return {
          id,
          name: spec.name,
          shortName: spec.shortName,
          enabled,
          configured,
          status,
          selectedDefaultProvider: id === defaultProvider,
          selectedModel: getProviderDefaultModel(id),
          reasoningModel: getProviderReasoningModel(id),
          availableModels: spec.models,
          requestsToday: bucket.requestsToday,
          requestsThisMonth: bucket.requestsThisMonth,
          inputTokensToday: bucket.inputTokensToday,
          outputTokensToday: bucket.outputTokensToday,
          estimatedSpendTodayUsd: bucket.estimatedSpendTodayUsd,
          estimatedSpendThisMonthUsd: bucket.estimatedSpendThisMonthUsd,
          lastSuccessfulAt: runtime.lastSuccessfulAt ?? bucket.lastSuccessfulAt,
          lastCheckedAt: runtime.lastCheckedAt,
          errorMessage,
          quotaStatus: buildQuotaSummary({
            id,
            configured,
            enabled,
            isQuotaExhausted: runtime.isQuotaExhausted,
            lastError: errorMessage,
            officialQuota,
          }),
        };
      },
    );

    const isDailyBudgetExceeded =
      policy.dailyBudgetUsd > 0 &&
      usageSummary.globalSpendTodayUsd >= policy.dailyBudgetUsd;
    const isMonthlyBudgetExceeded =
      policy.monthlyBudgetUsd > 0 &&
      usageSummary.globalSpendThisMonthUsd >= policy.monthlyBudgetUsd;

    return {
      defaultProvider,
      allowPaidModels: policy.allowPaidModels,
      dailyUserRequestLimit: policy.dailyUserRequestLimit,
      globalDailyRequestLimit: policy.globalDailyRequestLimit,
      dailyBudgetUsd: policy.dailyBudgetUsd,
      monthlyBudgetUsd: policy.monthlyBudgetUsd,
      globalRequestsToday: usageSummary.globalRequestsToday,
      globalSpendTodayUsd: usageSummary.globalSpendTodayUsd,
      globalSpendThisMonthUsd: usageSummary.globalSpendThisMonthUsd,
      isDailyBudgetExceeded,
      isMonthlyBudgetExceeded,
      cacheHitsToday: usageSummary.cacheHitsToday,
      providers,
    };
  }

  async updateSettings(params: {
    adminId: string;
    payload: AdminUpdateAISettingsPayload;
    ipAddress?: string;
  }): Promise<AdminAISettingsOverviewDTO> {
    await refreshSystemAiConfigFromDb();
    const { payload } = params;

    if (payload.providers) {
      for (const providerId of AI_PROVIDER_PRIORITY_ORDER) {
        const patch = payload.providers[providerId];
        if (!patch) continue;
        if (patch.defaultModel && !isModelValidForProvider(providerId, patch.defaultModel)) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            `Invalid default model "${patch.defaultModel}" for ${AI_PROVIDER_CATALOG[providerId].name}.`,
          );
        }
        if (
          patch.reasoningModel &&
          !isModelValidForProvider(providerId, patch.reasoningModel)
        ) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            `Invalid reasoning model "${patch.reasoningModel}" for ${AI_PROVIDER_CATALOG[providerId].name}.`,
          );
        }
      }
    }

    const existing = await aiRepository.getSystemAiConfig().catch(() => null);

    let nextDefaultProvider =
      payload.defaultProvider ??
      (existing?.defaultProvider as AIProviderId | undefined) ??
      resolveSystemDefaultProvider();

    const nextEnabled: Record<AIProviderId, boolean> = {
      gemini:
        payload.providers?.gemini?.enabled ??
        existing?.geminiEnabled ??
        isProviderEnabled('gemini'),
      groq:
        payload.providers?.groq?.enabled ??
        existing?.groqEnabled ??
        isProviderEnabled('groq'),
      openrouter:
        payload.providers?.openrouter?.enabled ??
        existing?.openrouterEnabled ??
        isProviderEnabled('openrouter'),
    };

    if (!nextEnabled[nextDefaultProvider] && !payload.defaultProvider) {
      const replacement = AI_PROVIDER_PRIORITY_ORDER.find(
        (id) => nextEnabled[id] && isProviderConfigured(id),
      );
      if (replacement) {
        nextDefaultProvider = replacement;
      }
    }

    const upsertData = {
      defaultProvider: nextDefaultProvider,
      allowPaidModels:
        payload.allowPaidModels ?? existing?.allowPaidModels ?? env.ai.allowPaidModels,
      dailyUserRequestLimit:
        payload.dailyUserRequestLimit ??
        existing?.dailyUserRequestLimit ??
        env.ai.dailyRequestLimit,
      globalDailyRequestLimit:
        payload.globalDailyRequestLimit ??
        existing?.globalDailyRequestLimit ??
        env.ai.globalDailyRequestLimit,
      dailyBudgetUsd:
        payload.dailyBudgetUsd ??
        (existing ? Number(existing.dailyBudgetUsd) : env.ai.dailyBudgetUsd),
      monthlyBudgetUsd:
        payload.monthlyBudgetUsd ??
        (existing ? Number(existing.monthlyBudgetUsd) : env.ai.monthlyBudgetUsd),
      geminiEnabled: nextEnabled.gemini,
      groqEnabled: nextEnabled.groq,
      openrouterEnabled: nextEnabled.openrouter,
      geminiDefaultModel:
        payload.providers?.gemini?.defaultModel ??
        existing?.geminiDefaultModel ??
        undefined,
      geminiReasoningModel:
        payload.providers?.gemini?.reasoningModel ??
        existing?.geminiReasoningModel ??
        undefined,
      groqDefaultModel:
        payload.providers?.groq?.defaultModel ??
        existing?.groqDefaultModel ??
        undefined,
      groqReasoningModel:
        payload.providers?.groq?.reasoningModel ??
        existing?.groqReasoningModel ??
        undefined,
      openrouterDefaultModel:
        payload.providers?.openrouter?.defaultModel ??
        existing?.openrouterDefaultModel ??
        undefined,
      openrouterReasoningModel:
        payload.providers?.openrouter?.reasoningModel ??
        existing?.openrouterReasoningModel ??
        undefined,
      updatedByUserId: params.adminId,
    };

    const saved = await aiRepository.upsertSystemAiConfig(upsertData);
    syncRuntimeAISettings({
      defaultProvider: saved.defaultProvider as AIProviderId,
      allowPaidModels: saved.allowPaidModels,
      dailyUserRequestLimit: saved.dailyUserRequestLimit,
      globalDailyRequestLimit: saved.globalDailyRequestLimit,
      dailyBudgetUsd: Number(saved.dailyBudgetUsd),
      monthlyBudgetUsd: Number(saved.monthlyBudgetUsd),
      geminiEnabled: saved.geminiEnabled,
      groqEnabled: saved.groqEnabled,
      openrouterEnabled: saved.openrouterEnabled,
      geminiDefaultModel: saved.geminiDefaultModel,
      geminiReasoningModel: saved.geminiReasoningModel,
      groqDefaultModel: saved.groqDefaultModel,
      groqReasoningModel: saved.groqReasoningModel,
      openrouterDefaultModel: saved.openrouterDefaultModel,
      openrouterReasoningModel: saved.openrouterReasoningModel,
    });
    resetBudgetCacheForTests();

    await engagementRepository
      .recordAdminActivity({
        adminId: params.adminId,
        action: 'AI_SETTINGS_UPDATED',
        targetType: 'AI_SYSTEM_CONFIG',
        targetId: 'global',
        summary: `Updated AI settings (default: ${saved.defaultProvider}, paidModels: ${saved.allowPaidModels ? 'allowed' : 'blocked'})`,
        detailsJson: {
          defaultProvider: saved.defaultProvider,
          allowPaidModels: saved.allowPaidModels,
          dailyUserRequestLimit: saved.dailyUserRequestLimit,
          globalDailyRequestLimit: saved.globalDailyRequestLimit,
          dailyBudgetUsd: Number(saved.dailyBudgetUsd),
          monthlyBudgetUsd: Number(saved.monthlyBudgetUsd),
          enabled: nextEnabled,
        },
        ipAddress: params.ipAddress,
      })
      .catch(() => {});

    return this.getOverview();
  }

  async testProvider(params: {
    adminId: string;
    provider?: AIProviderId;
    model?: string;
    ipAddress?: string;
  }): Promise<{
    testResult: AIProviderTestResultDTO;
    overview: AdminAISettingsOverviewDTO;
  }> {
    await refreshSystemAiConfigFromDb();
    const target = getActiveExecutionTarget(params.model, params.provider);

    if (params.model && !isModelValidForProvider(target.providerId, params.model)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Invalid model "${params.model}" for ${AI_PROVIDER_CATALOG[target.providerId].name}.`,
      );
    }

    if (!isProviderConfigured(target.providerId)) {
      const envName =
        target.providerId === 'gemini'
          ? 'GEMINI_API_KEY'
          : target.providerId === 'groq'
            ? 'GROQ_API_KEY'
            : 'OPENROUTER_API_KEY';
      throw new AppError(
        503,
        'AI_NOT_CONFIGURED',
        `${AI_PROVIDER_CATALOG[target.providerId].name} is not configured (${envName} is missing).`,
      );
    }

    const result = await runLoggedAI(
      {
        userId: params.adminId,
        feature: AIFeatureType.TUTOR,
        provider: target.providerId,
        modelUsed: target.model,
      },
      async () => {
        const res = await PROVIDERS_BY_ID[target.providerId].generateText({
          providerOverride: target.providerId,
          model: target.model,
          systemInstruction: 'Reply concisely with OK.',
          prompt: 'Administrator connection verification check. Reply with OK.',
          maxOutputTokens: 16,
          temperature: 0,
          bypassCache: true,
          disableFallback: true,
        });
        return {
          result: res,
          providerUsed: res.providerUsed,
          modelUsed: res.modelUsed,
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens,
          latencyMs: res.latencyMs,
        };
      },
    );

    const openRouterQuota =
      target.providerId === 'openrouter' ? await probeOpenRouterKeyQuota() : null;
    const runtime = getProviderRuntimeHealth(target.providerId);

    await engagementRepository
      .recordAdminActivity({
        adminId: params.adminId,
        action: 'AI_PROVIDER_TESTED',
        targetType: 'AI_PROVIDER',
        targetId: target.providerId,
        summary: `Verified live connection to ${target.providerId} (${result.modelUsed}) in ${result.latencyMs}ms`,
        ipAddress: params.ipAddress,
      })
      .catch(() => {});

    const overview = await this.getOverview();
    const isAvailableCheck = isProviderAvailable(target.providerId);

    return {
      testResult: {
        ok: true,
        provider: target.providerId,
        modelUsed: result.modelUsed,
        latencyMs: result.latencyMs,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        replyPreview:
          result.text.slice(0, 60) +
          (isAvailableCheck ? '' : ' (provider tested while disabled)'),
        officialRemainingQuota: openRouterQuota ?? runtime.officialRemainingQuota,
      },
      overview,
    };
  }
}

export const adminAiSettingsService = new AdminAiSettingsService();
